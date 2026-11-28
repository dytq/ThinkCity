<template>
  <div v-if="isNarrow" class="mobile-notice" role="alert">
    <p>CréaStreet est optimisé pour ordinateur. Ouvrez ce lien sur PC/Mac pour dessiner votre rue.</p>
  </div>
</template>

<script setup lang="ts">
import { useIsNarrowScreen } from '../composables/useIsNarrowScreen.ts'

const isNarrow = useIsNarrowScreen()
</script>
