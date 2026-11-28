<template>
  <header class="topbar">
    <SearchBar @select="emit('select-place', $event)" />
    <div class="topbar-actions">
      <button class="cs-btn" :disabled="!canUndo" title="Annuler (Ctrl+Z)" @click="emit('undo')">↩️ Annuler</button>
      <button class="cs-btn" :disabled="!canRedo" title="Rétablir (Ctrl+Y)" @click="emit('redo')">↪️ Rétablir</button>
      <span class="topbar-sep"></span>
      <button class="cs-btn" @click="emit('new-project')">🆕 Nouveau projet</button>
      <button class="cs-btn" @click="emit('export')">⬇️ Exporter GeoJSON</button>
      <button class="cs-btn" @click="emit('share')">🔗 Copier le lien</button>
      <a class="cs-btn" :href="FEEDBACK_URL" target="_blank" rel="noopener">💬 Donner mon avis</a>
    </div>
  </header>
</template>

<script setup lang="ts">
import SearchBar from './SearchBar.vue'
import { FEEDBACK_URL } from '../config/constants.ts'

defineProps<{ canUndo: boolean; canRedo: boolean }>()
const emit = defineEmits<{
  'select-place': [place: { lat: number; lng: number }]
  undo: []; redo: []; 'new-project': []; export: []; share: []
}>()
</script>
