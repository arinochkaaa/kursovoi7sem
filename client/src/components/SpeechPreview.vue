<template>
  <section class="speech-preview voice-panel" aria-label="Пример озвучки">
    <button type="button" class="student-audio" aria-label="Озвучить пример" title="Озвучить пример"
      @click="play">
      <img src="/resources/free-icon-font-volume.png" alt="" />
    </button>
    <div>
      <h3>Пример озвучки</h3>
      <p lang="en">{{ text }}</p>
    </div>
    <p v-if="error" class="speech-preview-error" role="status">{{ error }}</p>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useBearSpeech } from '../utils/bearSpeech.js'

const props = defineProps({ text: { type: String, required: true } })
const error = ref('')
const { speak } = useBearSpeech({ onError: message => { error.value = message } })

function play() {
  error.value = ''
  void speak({ text: props.text, language: 'en-US' })
}
</script>

<style scoped>
.speech-preview {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 16px;
  max-width: 540px;
  margin-top: 16px;
}
.speech-preview h3 { margin: 0 0 4px; font-size: 15px; }
.speech-preview p { margin: 0; }
.speech-preview-error { flex-basis: 100%; color: var(--muted-text); font-size: 14px; }
</style>
