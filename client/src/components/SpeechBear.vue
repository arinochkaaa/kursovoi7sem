<template>
  <Teleport to="body">
    <Transition name="peek">
      <div v-if="bearSpeaking" class="speech-bear" aria-hidden="true">
        <BearFace talking />
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import BearFace from './BearFace.vue'
import { bearSpeaking } from '../utils/bearSpeech.js'
</script>

<style scoped>
.speech-bear {
  position: fixed;
  right: 0;
  bottom: max(24px, env(safe-area-inset-bottom));
  z-index: 35;
  width: 84px;
  height: 94px;
  overflow: hidden;
  pointer-events: none;
  filter: drop-shadow(0 3px 7px #3b251c2c);
}
.speech-bear > :first-child { margin: 4px 0 0 3px; rotate: -14deg; }
.peek-enter-active, .peek-leave-active { transition: transform .24s ease-out; }
.peek-enter-from, .peek-leave-to { transform: translateX(100%); }
@media (prefers-reduced-motion: reduce) {
  .peek-enter-active, .peek-leave-active { transition: none; }
}
</style>
