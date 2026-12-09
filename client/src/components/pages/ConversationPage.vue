<template>
  <section class="conversation">
    <BearPeek class="chat-peek" />
    <header class="intro">
      <div class="chat-avatar"><BearFace :listening="recording" /></div>
      <div>
        <h1>Мишка</h1>
      </div>
      <label v-if="canSpeak" class="voice-settings">
        Скорость речи
        <select v-model.number="speechRate" @change="saveSpeechRate">
          <option :value="1">Обычная</option>
          <option :value="1.1">Чуть быстрее</option>
          <option :value="1.25">Быстрая</option>
        </select>
      </label>
    </header>

    <div ref="log" class="chat-log" role="log" aria-label="Разговор с мишкой">
      <article class="bubble bear-bubble">
        <p>{{ greeting }}</p>
        <button v-if="canSpeak" type="button" class="student-audio listen" @click="speak({ text: greeting, language: 'ru-RU' })" aria-label="Озвучить"><img src="/resources/free-icon-font-volume.png" alt="" /></button>
      </article>
      <div v-for="(turn, index) in turns" :key="index" class="exchange">
        <p class="bubble user-bubble" lang="en">{{ turn.answer }}</p>
        <article class="bubble bear-bubble">
          <p>{{ turn.reply }}</p>
          <button v-if="canSpeak" type="button" class="student-audio listen" @click="speakTurn(turn)" aria-label="Озвучить"><img src="/resources/free-icon-font-volume.png" alt="" /></button>
          <div v-if="turn.betterEnglish" class="correction">
            <strong>Как сказать по-английски</strong>
            <p lang="en">{{ turn.betterEnglish }}</p>
            <p v-if="turn.explanation">{{ turn.explanation }}</p>
            <button v-if="canSpeak" type="button" class="student-audio listen" @click="speak({ text: turn.betterEnglish, language: 'en-US' })" aria-label="Послушать пример"><img src="/resources/free-icon-font-volume.png" alt="" /></button>
          </div>
        </article>
      </div>
      <p v-if="busy" class="bubble bear-bubble" role="status">Мишка думает…</p>
    </div>

    <div class="composer">
      <p v-if="transcript" class="transcript">
        <strong>Распознанный ответ</strong>
        <span lang="en">{{ transcript || '…' }}</span>
      </p>
      <p v-if="preparing || recording || transcribing" class="hint" role="status">
        {{ preparing ? 'Подключаю микрофон…' : transcribing ? 'Распознаю запись…' : 'Запись идёт. Говори по-английски и нажми «Завершить запись», когда закончишь.' }}
      </p>
      <div v-if="recording" class="recording-time" aria-label="Длительность записи">
        <span><span class="kit-number">{{ recordingElapsed }} / {{ recordingLimit }}</span> с</span>
        <progress :value="recordingElapsed" :max="recordingLimit" aria-label="Время записи"></progress>
      </div>
      <p v-if="speechProblem" class="hint" role="status">{{ speechProblem }}</p>
      <p v-if="error" class="hint" role="alert">{{ error }}</p>
      <p v-if="!canRecord" class="hint">Запись с микрофона недоступна в этом браузере.</p>
      <div v-else class="actions">
        <button type="button" class="btn" :class="transcript && !recording ? 'btn-outline' : 'btn-accent'"
          :aria-pressed="recording" :disabled="busy || preparing || transcribing" @click="toggleRecording">
          {{ recording ? 'Завершить запись' : transcript ? 'Записать заново' : 'Ответить голосом' }}
        </button>
        <button v-if="transcript && !recording" type="button" class="btn btn-accent"
          :disabled="busy || preparing" @click="send">Отправить ответ</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import BearFace from '../BearFace.vue'
import BearPeek from '../BearPeek.vue'
import { useBearSpeech } from '../../utils/bearSpeech.js'

const greeting = 'Привет! Расскажи по-английски, как прошёл твой день. Что тебе больше всего запомнилось?'
const audioType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
  .find(type => window.MediaRecorder?.isTypeSupported(type))
const canRecord = Boolean(audioType && navigator.mediaDevices?.getUserMedia)
const recordingLimit = 90
const recordingElapsed = ref(0)
const speedKey = 'vavenglish.conversation.speechRate'
const savedSpeed = Number(localStorage.getItem(speedKey))
const speechRate = ref([1, 1.1, 1.25].includes(savedSpeed) ? savedSpeed : 1.1)
const canSpeak = typeof window.Audio === 'function'
const transcript = ref('')
const preparing = ref(false)
const transcribing = ref(false)
const turns = defineModel('turns', { type: Array, required: true })
const busy = ref(false)
const recording = ref(false)
const speechProblem = ref('')
const { speak, stop: stopSpeech } = useBearSpeech({
  onError: message => { speechProblem.value = message },
  speed: () => speechRate.value,
})
const error = ref('')
const log = ref(null)
let recorder
let finishRecording
let recordingTimer
let recordingTicker
let request
let unmounted = false

function saveSpeechRate() {
  localStorage.setItem(speedKey, String(speechRate.value))
}

function speakTurn(turn) {
  void speak(
    { text: turn.reply, language: 'ru-RU' },
    { text: turn.betterEnglish, language: 'en-US' },
    { text: turn.explanation, language: 'ru-RU' },
  )
}

function releaseMicrophone(session) {
  clearTimeout(recordingTimer)
  clearInterval(recordingTicker)
  session.stream.getTracks().forEach(track => track.stop())
}

async function transcribe(audio) {
  transcribing.value = true
  request = new AbortController()
  try {
    const response = await fetch('/api/conversation/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': audio.type },
      body: audio,
      signal: request.signal,
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    transcript.value = result.transcript
  } catch (failure) {
    if (failure.name !== 'AbortError') {
      speechProblem.value = failure instanceof SyntaxError || failure instanceof TypeError
        ? 'Не удалось распознать запись. Попробуй ещё раз.'
        : failure.message
    }
  } finally {
    transcribing.value = false
    request = undefined
  }
}

async function toggleRecording() {
  if (recording.value) {
    finishRecording?.()
    return
  }

  stopSpeech()
  speechProblem.value = ''
  error.value = ''
  preparing.value = true
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (unmounted) {
      stream.getTracks().forEach(track => track.stop())
      return
    }

    const session = new MediaRecorder(stream, { mimeType: audioType, audioBitsPerSecond: 64_000 })
    recorder = session
    const chunks = []
    let failed = false
    let requestedStop = false
    const finish = () => {
      if (session.state !== 'recording') return
      requestedStop = true
      session.stop()
    }
    finishRecording = finish
    session.ondataavailable = ({ data }) => {
      if (data.size) chunks.push(data)
    }
    session.onerror = () => {
      failed = true
      speechProblem.value = 'Запись прервалась. Попробуй ещё раз.'
    }
    session.onstop = () => {
      releaseMicrophone(session)
      recorder = undefined
      finishRecording = undefined
      recording.value = false
      if (unmounted || failed) return
      if (!requestedStop) {
        speechProblem.value = 'Микрофон отключился раньше времени. Попробуй начать запись снова или отправь сохранённую часть.'
      }
      const audio = new Blob(chunks, { type: session.mimeType || audioType })
      if (audio.size) void transcribe(audio)
      else speechProblem.value = 'Не удалось записать звук. Попробуй ещё раз.'
    }
    session.start(1000)
    recordingElapsed.value = 0
    const startedAt = Date.now()
    recordingTicker = setInterval(() => {
      recordingElapsed.value = Math.min(recordingLimit, Math.floor((Date.now() - startedAt) / 1000))
    }, 250)
    recordingTimer = setTimeout(finish, recordingLimit * 1000)
    transcript.value = ''
    recording.value = true
  } catch (failure) {
    stream?.getTracks().forEach(track => track.stop())
    recorder = undefined
    finishRecording = undefined
    speechProblem.value = failure.name === 'NotAllowedError'
      ? 'Разреши доступ к микрофону для VAVEnglish в браузере.'
      : 'Не удалось включить микрофон. Проверь подключение и попробуй ещё раз.'
  } finally {
    preparing.value = false
  }
}

function showLatest() {
  nextTick(() => {
    if (log.value) log.value.scrollTop = log.value.scrollHeight
  })
}

async function send() {
  const answer = transcript.value.trim()
  if (!answer || busy.value || recording.value || transcribing.value) return
  stopSpeech()
  error.value = ''
  speechProblem.value = ''
  busy.value = true
  showLatest()
  request = new AbortController()

  try {
    const response = await fetch('/api/conversation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: request.signal,
      body: JSON.stringify({
        answer,
        history: turns.value.slice(-6),
      }),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error)
    turns.value = [...turns.value, { answer, ...result }]
    transcript.value = ''
    speakTurn(result)
  } catch (failure) {
    if (failure.name !== 'AbortError') {
      error.value = failure instanceof SyntaxError || failure instanceof TypeError
        ? 'Связь с сервером прервалась. Попробуй отправить ответ снова.'
        : failure.message
    }
  } finally {
    busy.value = false
    request = undefined
    showLatest()
  }
}

onMounted(showLatest)

onBeforeUnmount(() => {
  unmounted = true
  if (recorder) {
    recorder.onstop = null
    recorder.onerror = null
    recorder.ondataavailable = null
    if (recorder.state === 'recording') recorder.stop()
    releaseMicrophone(recorder)
  }
  stopSpeech()
  request?.abort()
})
</script>

<style scoped>
.conversation {
  max-width: 900px;
  margin: 0 auto;
  padding: clamp(12px, 3vw, 28px);
  display: grid;
  gap: 16px;
}
.intro {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  background: #eeefd8;
  border-radius: var(--radius-lg);
  padding: 20px;
}
.intro > div:nth-child(2) { flex: 1 1 220px; }
.intro h1 { font-size: clamp(21px, 3vw, 30px); margin-bottom: 6px; }
.intro p, .voice-settings { color: var(--muted-text); }
.voice-settings { font-size: 14px; display: grid; gap: 5px; }
.voice-settings select { font: inherit; border: 1px solid var(--border); background: var(--surface); border-radius: 10px; padding: 8px; }
.chat-log {
  display: grid;
  align-content: start;
  gap: 14px;
  min-height: 180px;
  max-height: min(52vh, 520px);
  overflow-y: auto;
  padding: 16px;
  border: 1px solid var(--border);
  background: var(--surface);
  border-radius: var(--radius-lg);
}
.exchange { display: grid; gap: 12px; }
.bubble { padding: 12px 15px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; max-width: min(100%, 620px); }
.bear-bubble { background: #f5f2e9; justify-self: start; }
.user-bubble { background: var(--item-hover); justify-self: end; }
.correction { display: grid; gap: 4px; border-left: 3px solid var(--accent-press); padding-left: 10px; margin-top: 10px; }
.correction strong, .hint { font-size: 14px; }
.listen { margin-top: 9px !important; }
.composer { display: grid; gap: 8px; }
.transcript { display: grid; gap: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px; overflow-wrap: anywhere; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.actions button:disabled { opacity: .5; cursor: default; }
.actions button[aria-pressed="true"] { background: var(--active); color: white; }
.recording-time { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--muted-text); }
.recording-time progress { width: min(160px, 45%); height: 8px; accent-color: var(--accent-press); }
.hint { color: var(--muted-text); }

.conversation {
  position: relative; margin: 85px auto 20px; padding: 0; gap: 0;
  border: 1px solid #e2d2bd; border-radius: 24px; background: #fcf7ed;
  box-shadow: 0 12px 36px #533c1d16;
}
.chat-peek { position: absolute; right: 24px; top: -73px; z-index: 2; }
.intro { border-radius: 23px 23px 0 0; background: #f7ead8; border-bottom: 1px solid #ead9c2; padding: 10px 18px; gap: 10px; }
.chat-avatar { width: 52px; height: 50px; position: relative; flex: none; }
.chat-avatar :deep(.bear-face) { position: absolute; transform: scale(.55); transform-origin: top left; }
.intro h1 { margin: 0; font-size: 19px; }
#app .conversation .intro h1 { padding-bottom: 0; }
#app .conversation .intro h1::after { content: none; }
.intro p { margin: 3px 0 0; font-size: 13px; }
.chat-log { min-height: min(41vh, 360px); padding: 22px; background: #fffcf4; border: 0; border-radius: 0; }
.bubble p { margin: 0; }
.bear-bubble { background: #f4e9dc; border-radius: 18px 18px 18px 5px; }
.user-bubble { background: #dcf79e; border-radius: 18px 18px 5px 18px; margin: 0; }
.composer { border-top: 1px solid #ead9c2; padding: 14px 18px; }
.actions { justify-content: flex-end; }
</style>
