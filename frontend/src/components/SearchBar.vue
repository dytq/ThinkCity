<template>
  <div class="search" role="combobox" aria-haspopup="listbox" :aria-expanded="results.length > 0">
    <input
      v-model="query" class="search-input" type="search" autocomplete="off"
      placeholder="Rechercher une adresse ou une commune"
      aria-label="Rechercher une adresse ou une commune"
      @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="chooseHighlighted" @keydown.esc="clearResults" />
    <p v-if="error" class="search-hint">Recherche indisponible. Réessayez dans un instant.</p>
    <p v-else-if="loading" class="search-hint">Recherche…</p>
    <ul v-if="results.length" class="search-list" role="listbox">
      <li v-for="(r, i) in results" :key="r.id" role="option" :aria-selected="i === highlighted"
          :class="{ active: i === highlighted }" @mousedown.prevent="choose(r)">
        {{ r.label }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useGeocoder, type GeocodeResult } from '../composables/useGeocoder.ts'

const emit = defineEmits<{ select: [place: { lat: number; lng: number }] }>()

const { query, results, loading, error, clearResults } = useGeocoder()
const highlighted = ref(0)
watch(results, () => { highlighted.value = 0 })

function move(step: number): void {
  if (!results.value.length) return
  highlighted.value = (highlighted.value + step + results.value.length) % results.value.length
}

function choose(place: GeocodeResult): void {
  emit('select', { lat: place.lat, lng: place.lng })
  clearResults()
}

function chooseHighlighted(): void {
  const place = results.value[highlighted.value]
  if (place) choose(place)
}
</script>
