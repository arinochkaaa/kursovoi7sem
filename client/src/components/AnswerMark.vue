<template>
  <span :class="['answer-mark', { correct, burst: celebrate && correct }]" role="img"
    :aria-label="label || (correct ? 'Правильно' : 'Ошибка')">
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path v-if="correct" d="M5 17 Q10 20 13 25 Q18 15 27 7" />
      <path v-else d="M8 7 Q15 13 24 24 M24 8 Q15 16 8 25" />
    </svg>
    <i v-for="direction in celebrate && correct ? 6 : 0" :key="direction"
      :style="{ '--angle': direction * 60 + 'deg' }" aria-hidden="true"></i>
  </span>
</template>

<script setup>
defineProps({ correct: Boolean, label: String, celebrate: Boolean })
</script>

<style scoped>
.answer-mark { position: relative; display: inline-flex; width: 1.65rem; height: 1.65rem; color: #b31b68; vertical-align: middle; flex-shrink: 0; }
.answer-mark.correct { color: #387530; }
.answer-mark svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }
.answer-mark i { position: absolute; top: 50%; left: 50%; width: 4px; height: 4px; border-radius: 2px; background: var(--active); opacity: 0; }
.answer-mark i:nth-of-type(even) { background: #78a732; }
.burst svg { animation: mark-pop 420ms ease-out both; }
.burst i { animation: mark-confetti 680ms ease-out both; }
@keyframes mark-pop { 0% { transform: scale(.55); } 55% { transform: scale(1.23); } }
@keyframes mark-confetti {
  0% { opacity: 0; transform: rotate(var(--angle)) translateX(6px); }
  27% { opacity: 1; }
  100% { opacity: 0; transform: rotate(var(--angle)) translateX(25px); }
}
@media (prefers-reduced-motion: reduce) { .burst svg, .burst i { animation: none; } }
</style>
