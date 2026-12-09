<template>
  <section class="lex-exercise" :aria-label="title">
    <BearPeek class="lex-exercise-bear" />
    <header class="lex-exercise-header">
      <div>
        <h3>{{ title }}</h3>
        <p v-if="instruction">{{ instruction }}</p>
      </div>
      <div class="lex-exercise-progress">
        <strong class="kit-number">{{ value }} из {{ total }}</strong>
        <progress :value="value" :max="total || 1" :aria-label="progressLabel"></progress>
      </div>
    </header>
    <slot />
  </section>
</template>

<script setup>
import BearPeek from './BearPeek.vue'

defineProps({
  title: { type: String, required: true },
  instruction: String,
  progressLabel: { type: String, required: true },
  value: { type: Number, required: true },
  total: { type: Number, required: true },
})
</script>

<style scoped>
.lex-exercise { position: relative; margin-top: 64px; border-radius: 26px; background: var(--panel-beige); padding: clamp(20px, 3vw, 40px); }
.lex-exercise-bear { position: absolute; right: clamp(16px, 3vw, 34px); top: 0; transform: translateY(-100%) scale(.82); transform-origin: bottom right; pointer-events: none; }
.lex-exercise-header { display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between; gap: 12px 24px; }
.lex-exercise-header h3 { margin: 0; font: 800 clamp(26px, 3vw, 38px)/1.1 var(--kit-display); letter-spacing: -.05em; }
.lex-exercise-header p { margin: 6px 0 0; color: var(--muted-text); }
.lex-exercise-progress { display: flex; align-items: center; gap: 14px; flex: 0 1 415px; }
.lex-exercise-progress strong { font-size: clamp(18px, 2vw, 27px); color: var(--active); white-space: nowrap; }
.lex-exercise-progress progress { flex: 1; min-width: 70px; }
</style>
