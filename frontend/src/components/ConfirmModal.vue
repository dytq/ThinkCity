<template>
  <div v-if="open" class="modal-backdrop" @click.self="emit('cancel')" @keydown.esc="emit('cancel')">
    <div class="modal" role="dialog" aria-modal="true" :aria-label="title">
      <h2>{{ title }}</h2>
      <p>{{ message }}</p>
      <div class="modal-actions">
        <button class="cs-btn" @click="emit('cancel')">Annuler</button>
        <button class="cs-btn danger" autofocus @click="emit('confirm')">{{ confirmLabel }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ open: boolean; title: string; message: string; confirmLabel: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>
