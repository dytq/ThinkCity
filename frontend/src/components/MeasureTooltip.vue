<template>
  <div v-if="label" class="measure-tooltip" :style="{ transform: `translate(${x + 16}px, ${y + 16}px)` }">
    {{ label }}
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string; x: number; y: number }>()
</script>
