<template>
  <div v-if="text" class="status" role="status">
    <strong>{{ text }}</strong>
    <span v-if="detail" style="display: block">{{ detail }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ToolMode } from '../types/creastreet.ts'

const props = defineProps<{ mode: ToolMode | null; detail?: string }>()

const HELP_BY_MODE: Record<ToolMode, string> = {
  line: 'Cliquez pour placer des points • Double-clic ou Entrée pour terminer • Échap pour annuler',
  polygon: 'Cliquez pour placer des points • Double-clic ou Entrée pour terminer • Échap pour annuler',
  branch: 'Cliquez sur un nœud existant, puis placez les points • Entrée pour terminer • Échap pour annuler',
  twopoint: 'Cliquez le point de départ, puis le point d’arrivée • Échap pour annuler',
  point: 'Cliquez sur la carte pour placer l’élément • Échap pour quitter',
  edit: 'Cliquez sur un élément pour le modifier • Suppr ou clic droit pour supprimer • Ctrl+Z pour annuler',
}

const text = computed(() => (props.mode ? HELP_BY_MODE[props.mode] : ''))
</script>