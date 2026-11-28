<template>
  <aside class="indicators" aria-label="Impact de votre aménagement">
    <div class="gauge">
      <span class="gauge-label">Fraîcheur</span>
      <span class="gauge-value">{{ Math.round(indicators.freshness) }}/100</span>
      <div class="gauge-track" role="meter" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(indicators.freshness)">
        <div class="gauge-fill" :style="{ width: indicators.freshness + '%' }"></div>
      </div>
    </div>
    <dl class="figures">
      <div><dt>Mobilité douce</dt><dd>{{ fmt(indicators.softMobilityMeters) }} m</dd></div>
      <div><dt>Arbres plantés</dt><dd>{{ indicators.treeCount }}</dd></div>
      <div><dt>Budget estimé</dt><dd>{{ fmt(indicators.budgetEuros) }} €</dd></div>
    </dl>
  </aside>
</template>

<script setup lang="ts">
import type { Indicators } from '../types/creastreet.ts'

defineProps<{ indicators: Indicators }>()
const fmt = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(n)
</script>
