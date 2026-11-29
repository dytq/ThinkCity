import type { Map as LeafletMap } from 'leaflet'
import type { DrawnElement } from '../types/creastreet.ts'
import { buildOverlayShapes } from '../utils/overlayShapes.ts'
import { isJunction } from '../utils/junction.ts'
import type { ProfileShape, ProfileShapes } from '../utils/roadProfile.ts'

/* Le dessin principal (render.ts) est un canvas à z-index 450.
   On s'intercale de part et d'autre : 449 = sous lui, 451 = au-dessus. */
const UNDER_Z_INDEX = 449
const OVER_Z_INDEX = 451

interface CanvasLayer {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
}

function createLayer(container: HTMLElement, zIndex: number): CanvasLayer {
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { position: 'absolute', top: '0', left: '0', pointerEvents: 'none', zIndex: String(zIndex) })
  container.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Impossible de créer le contexte 2D du profil de route')
  return { canvas, ctx }
}

/** Ajuste la taille (écrans haute densité inclus) et efface. */
function resetLayer({ canvas, ctx }: CanvasLayer, width: number, height: number): void {
  const ratio = window.devicePixelRatio || 1
  const w = Math.round(width * ratio)
  const h = Math.round(height * ratio)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
}

/**
 * Dessine les bandes de profil des routes (terre-plein, piste cyclable, stationnement, trottoir).
 * Les formes sont calculées une fois par modification (`rebuild`), puis seulement
 * reprojetées à chaque déplacement de la carte (`draw`).
 */
export function useRoadProfileLayers(
  getElements: () => readonly DrawnElement[],
  isVisible: () => boolean,
  getSelected: () => DrawnElement | null = () => null,
) {
  let map: LeafletMap | null = null
  let under: CanvasLayer | null = null
  let over: CanvasLayer | null = null
  let shapes: ProfileShapes[] = []
  let rebuildFrame = 0

  function paint(layer: CanvasLayer, list: ProfileShape[]): void {
    if (!map) return
    const { ctx } = layer
    ctx.lineJoin = 'round'
    for (const shape of list) {
      ctx.beginPath()
      shape.points.forEach((c, i) => {
        const p = map!.latLngToContainerPoint([c.lat, c.lng])
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      if (shape.kind === 'polygon') {
        ctx.closePath()
        if (shape.fill) { ctx.fillStyle = shape.fill; ctx.fill() }
      }
      if (shape.stroke) {
        ctx.strokeStyle = shape.stroke
        ctx.lineWidth = shape.strokeWidthPx ?? 1
        ctx.setLineDash(shape.dashPx ?? [])
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
  }

  /** Poignée jaune au centre d'un carrefour sélectionné (déplaçable en mode Éditer). */
  function paintHandle({ ctx }: CanvasLayer, el: DrawnElement): void {
    const center = el.coords[0]
    if (!map || !center) return
    const p = map.latLngToContainerPoint([center.lat, center.lng])
    ctx.beginPath()
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
    ctx.fillStyle = '#ffcc00'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#1b1c1a'
    ctx.stroke()
  }

  function draw(): void {
    if (!map || !under || !over) return
    const size = map.getSize()
    resetLayer(under, size.x, size.y)
    resetLayer(over, size.x, size.y)
    if (!isVisible()) return
    for (const s of shapes) {
      paint(under, s.under)
      paint(over, s.over)
    }
    const selected = getSelected()
    if (selected && isJunction(selected)) paintHandle(over, selected)
  }

  /** Recalcule les formes (au plus une fois par image affichée). */
  function rebuild(): void {
    if (rebuildFrame) return
    rebuildFrame = requestAnimationFrame(() => {
      rebuildFrame = 0
      shapes = getElements().map(buildOverlayShapes)
      draw()
    })
  }

  const setOpacity = (value: string) => () => {
    if (under) under.canvas.style.opacity = value
    if (over) over.canvas.style.opacity = value
  }
  const hideForZoom = setOpacity('0')
  const showAfterZoom = (): void => { setOpacity('1')(); draw() }

  function attach(leafletMap: LeafletMap): void {
    map = leafletMap
    const container = leafletMap.getContainer()
    under = createLayer(container, UNDER_Z_INDEX)
    over = createLayer(container, OVER_Z_INDEX)
    leafletMap.on('move', draw)
    leafletMap.on('moveend', draw)
    leafletMap.on('resize', draw)
    leafletMap.on('zoomstart', hideForZoom)
    leafletMap.on('zoomend', showAfterZoom)
    rebuild()
  }

  function detach(): void {
    if (map) {
      map.off('move', draw)
      map.off('moveend', draw)
      map.off('resize', draw)
      map.off('zoomstart', hideForZoom)
      map.off('zoomend', showAfterZoom)
    }
    cancelAnimationFrame(rebuildFrame)
    rebuildFrame = 0
    under?.canvas.remove()
    over?.canvas.remove()
    under = over = map = null
  }

  return { attach, detach, rebuild, redraw: draw }
}
