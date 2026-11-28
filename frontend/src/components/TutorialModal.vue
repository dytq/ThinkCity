<template>
  <div v-if="open" class="modal-backdrop">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Bienvenue sur CréaStreet">
      <h2>{{ steps[step]!.title }}</h2>
      <p>{{ steps[step]!.text }}</p>
      <div class="modal-actions">
        <button class="cs-btn" @click="close">Passer</button>
        <button class="cs-btn primary" @click="next">{{ isLast ? 'C’est parti' : 'Suivant' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { TUTORIAL_SEEN_KEY } from '../config/constants.ts'
import { safeStorage } from '../utils/safeStorage.ts'

const steps = [
  { title: 'Cherchez votre rue', text: 'Tapez votre adresse en haut de l’écran : la carte se centre sur votre quartier.' },
  { title: 'Dessinez vos aménagements', text: 'Choisissez un outil dans la barre du bas, puis cliquez sur la carte. Ctrl+Z annule une erreur.' },
  { title: 'Observez l’impact et partagez', text: 'Les jauges se mettent à jour à chaque ajout. Exportez votre projet ou copiez le lien pour le partager.' },
]

const open = ref(!safeStorage.get(TUTORIAL_SEEN_KEY)) // première visite uniquement
const step = ref(0)
const isLast = computed(() => step.value === steps.length - 1)

function close(): void {
  safeStorage.set(TUTORIAL_SEEN_KEY, '1')
  open.value = false
}
function next(): void {
  if (isLast.value) close()
  else step.value++
}
</script>
