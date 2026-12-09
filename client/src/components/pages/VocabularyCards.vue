<template>
  <LexiconExercise title="Карточки" progress-label="Просмотрено карточек" :value="ratings.size" :total="deck.length">
    <template v-if="current">
      <div class="deck-swipe-area" @pointerdown="startDrag" @pointermove="dragCard" @pointerup="releaseCard"
        @pointercancel="cancelDrag" @lostpointercapture="cancelDrag" @wheel="swipeWithTrackpad">
        <button type="button" class="deck-face deck-flip" :aria-pressed="flipped" :data-swipe="swipeDirection"
          :class="{ 'is-dragging': pointer !== null, 'is-leaving': leaving !== 0 }"
          :style="{ '--drag': dragX + 'px', '--tilt': dragX / 30 + 'deg' }"
          @click="flip"
          @keydown.left.prevent="classify(-1)" @keydown.right.prevent="classify(1)">
          <span>{{ flipped ? 'Перевод' : 'Английский' }}</span>
          <strong>{{ flipped ? current.russianSpelling : current.englishSpelling }}</strong>
          <span>{{ swipeLabel || 'Нажмите для перевода или смахните карточку' }}</span>
        </button>
      </div>

      <div class="deck-audio">
        <button type="button" class="student-audio" aria-label="Озвучить английское слово" @click="emit('speak', current.englishSpelling)">
          <img class="ui-icon" src="/resources/free-icon-font-volume.png" alt="" />
        </button>
        <span v-if="current.transcription">{{ current.transcription }}</span>
      </div>

        <div class="deck-ratings">
          <button type="button" class="btn-outline" :disabled="leaving !== 0" @click="classify(-1)">← Повторить</button>
          <button type="button" class="btn-save" :disabled="leaving !== 0" @click="classify(1)">Выучено →</button>
        </div>
        <div class="deck-footer">
          <button type="button" class="btn-outline" :disabled="index === 0 || leaving !== 0" @click="move(-1)">← Назад</button>
          <button type="button" class="btn-outline" :disabled="leaving !== 0" @click="start(deck, true)">Перемешать</button>
        </div>
    </template>

    <div v-else class="deck-summary">
      <p role="status">Отмечено как выученное <strong class="kit-number">{{ learnedCount }}</strong> · На повтор <strong class="kit-number">{{ repeatWords.length }}</strong></p>
      <div class="deck-ratings">
        <button type="button" class="btn-outline" @click="start()">Весь словарь заново</button>
        <button v-if="repeatWords.length" type="button" class="btn-save" @click="start(repeatWords)">Повторить невыученные</button>
      </div>
    </div>
  </LexiconExercise>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import LexiconExercise from '../LexiconExercise.vue'

const props = defineProps({ words: { type: Array, required: true } })
const emit = defineEmits(['speak', 'correct'])
const deck = ref([])
const index = ref(0)
const flipped = ref(false)
const current = computed(() => deck.value[index.value])

const ratings = ref(new Map())
const recorded = new Set()
const repeatWords = computed(() => deck.value.filter(word => ratings.value.get(word.id) === -1))
const learnedCount = computed(() => deck.value.filter(word => ratings.value.get(word.id) === 1).length)
const pointer = ref(null)
const dragX = ref(0)
const leaving = ref(0)
const swipeThreshold = 24
const swipeDirection = computed(() => leaving.value || (dragX.value >= swipeThreshold ? 1 : dragX.value <= -swipeThreshold ? -1 : 0))
const swipeLabel = computed(() => ({ '-1': 'Повторить', 1: 'Выучено' })[swipeDirection.value])
let suppressClick = false
let leaveTimer
let wheelTimer
let wheelDistance = 0
let wheelCommitted = false

function resetWheelGesture() {
  clearTimeout(wheelTimer)
  wheelDistance = 0
  wheelCommitted = false
  if (!pointer.value && !leaving.value) dragX.value = 0
}

function swipeWithTrackpad(event) {
  if (event.ctrlKey || event.metaKey || pointer.value) return
  const x = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX
  const y = event.shiftKey && !event.deltaX ? 0 : event.deltaY
  if (!x || (!wheelDistance && Math.abs(x) <= Math.abs(y))) return
  if (event.cancelable) event.preventDefault()

  clearTimeout(wheelTimer)
  wheelTimer = setTimeout(resetWheelGesture, 200)
  if (wheelCommitted || leaving.value) return

  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? event.currentTarget.clientWidth : 1
  wheelDistance -= x * unit
  dragX.value = wheelDistance
  if (Math.abs(wheelDistance) >= swipeThreshold) {
    wheelCommitted = true
    classify(Math.sign(wheelDistance))
  }
}

function startDrag(event) {
  if (leaving.value || pointer.value || !event.isPrimary || event.button !== 0) return
  resetWheelGesture()
  suppressClick = false
  pointer.value = { id: event.pointerId, x: event.clientX, y: event.clientY }
  const target = event.target.closest('.deck-flip') || event.currentTarget
  if (target.setPointerCapture) target.setPointerCapture(event.pointerId)
}

function dragCard(event) {
  if (pointer.value?.id !== event.pointerId) return
  const x = event.clientX - pointer.value.x
  const y = event.clientY - pointer.value.y
  dragX.value = Math.abs(x) > Math.abs(y) ? x : 0
}

function cancelDrag(event) {
  if (pointer.value?.id !== event.pointerId) return
  pointer.value = null
  dragX.value = 0
}

function releaseCard(event) {
  if (pointer.value?.id !== event.pointerId) return
  const distance = event.clientX - pointer.value.x
  const vertical = event.clientY - pointer.value.y
  pointer.value = null
  suppressClick = Math.max(Math.abs(distance), Math.abs(vertical)) >= 8
  if (Math.abs(distance) >= swipeThreshold && Math.abs(distance) > Math.abs(vertical)) classify(Math.sign(distance))
  else dragX.value = 0
}

function flip(event) {
  if (leaving.value || (suppressClick && event.detail > 0)) return
  flipped.value = !flipped.value
}

function classify(direction) {
  if (leaving.value || !current.value) return
  const wordId = current.value.id
  ratings.value.set(wordId, direction)
  if (direction === 1 && !recorded.has(wordId)) {
    recorded.add(wordId)
    emit('correct', wordId)
  }
  pointer.value = null
  leaving.value = direction
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  leaveTimer = setTimeout(() => {
    leaving.value = 0
    dragX.value = 0
    move(1)
  }, reducedMotion ? 0 : 210)
}

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function start(words = props.words, shuffled = false) {
  clearTimeout(leaveTimer)
  resetWheelGesture()
  leaving.value = 0
  pointer.value = null
  dragX.value = 0
  suppressClick = false
  ratings.value = new Map()
  recorded.clear()
  deck.value = shuffled ? shuffle(words) : words
  index.value = 0
  flipped.value = false
}

function move(direction) {
  index.value += direction
  flipped.value = false
}

onBeforeUnmount(() => {
  clearTimeout(leaveTimer)
  clearTimeout(wheelTimer)
})
watch(() => props.words, () => start(), { immediate: true })
</script>

<style scoped>
.deck-footer, .deck-audio {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.deck-face {
  width: 100%;
  min-height: clamp(170px, 28vw, 290px);
  display: grid;
  align-content: center;
  gap: 12px;
  padding: 20px;
  background: var(--accent-disabled);
  border: 1px solid var(--accent);
  border-radius: 20px;
  text-align: center;
  color: var(--text);
  overflow-wrap: anywhere;
}
.deck-face strong { font-size: clamp(1.7rem, 5vw, 3rem); }
.deck-face span { font-size: .95rem; }
.deck-swipe-area { overflow: hidden; padding: 8px; touch-action: pan-y; overscroll-behavior-x: contain; }
.deck-flip {
  cursor: grab;
  font: inherit;
  touch-action: pan-y;
  user-select: none;
  transform: translateX(var(--drag)) rotate(var(--tilt));
  transition: transform 200ms ease-out, opacity 200ms ease-out, background 150ms ease-out;
}
.deck-flip.is-dragging { cursor: grabbing; transition-duration: 0ms; }
.deck-flip.is-leaving { opacity: 0; }
.deck-flip.is-leaving[data-swipe="-1"] { transform: translateX(-105%) rotate(-9deg); }
.deck-flip.is-leaving[data-swipe="1"] { transform: translateX(105%) rotate(9deg); }
.deck-flip[data-swipe="-1"] { background: #fce3f0; border-color: var(--field-border); }
.deck-flip[data-swipe="1"] { background: var(--accent); }
.deck-ratings { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
@media (prefers-reduced-motion: reduce) { .deck-flip { transition: none; } }
.deck-flip[aria-pressed="true"][data-swipe="0"] { background: #fce3f0; border-color: var(--field-border); }
.deck-audio { justify-content: center; margin: 12px 0; }
.deck-footer { justify-content: flex-end; margin-top: 16px; }
.deck-summary { text-align: center; padding: 36px 0; }
</style>
