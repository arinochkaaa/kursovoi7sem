<template>
  <div class="admin-voice-container voice-chat-container">
    <div v-if="showRouteTitle" class="app-topbar">
      <span class="app-topbar-title">Голосовая практика</span>
    </div>
    <p v-if="speechPlaybackError" class="speech-playback-error" role="status">{{ speechPlaybackError }}</p>
    <!-- Выбор урока -->
    <div v-if="!selectedLesson && !embeddedLessonId" class="lessons-list">
      <div class="page-header page-header--simple">
        <h2>Голосовая практика</h2>
      </div>
      <div class="lessons-grid">
        <div 
          v-for="lesson in lessons" 
          :key="lesson.Id"
          class="lesson-card"
          @click="loadLesson(lesson.Id)"
        >
          <h3>{{ lesson.Title }}</h3>
          <span class="difficulty" :class="'diff-' + lesson.Difficulty">
            {{ difficultyText(lesson.Difficulty) }}
          </span>
        </div>
      </div>
      <p v-if="!lessons.length" class="voice-empty">Голосовые уроки пока не добавлены.</p>
      <SpeechPreview v-if="!lessons.length" text="Hello! Tell me about your day. What was your favourite part?" />
    </div>

    <button v-if="embeddedLessonId && !selectedLesson" class="back-btn" @click="emit('back')">К маршруту</button>
    <!-- Урок -->
    <div v-else-if="selectedLesson" class="lesson-content">
      <button class="back-btn" @click="embeddedLessonId ? emit('back') : selectedLesson = null">{{ embeddedLessonId ? 'К маршруту' : 'Назад к урокам' }}</button>
      
      <!-- Этап 1: Чтение текста -->
      <div v-if="step === 1" class="text-card">
        <div class="card-header">
          <h3>Прочитайте текст</h3>
          <div class="speech-actions">
            <button @click="speakText(lesson.Text)" class="student-audio" aria-label="Озвучить текст">
              <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-volume.png" alt="" />
            </button>
            <button @click="stopSpeech" class="btn-speak btn-speak-stop" title="Остановить озвучку">
              Остановить
            </button>
          </div>
        </div>
        <div class="text-content">
          <p>{{ lesson.Text }}</p>
        </div>
        <button @click="step = 2" class="btn-next">Понятно</button>
      </div>

      <!-- Этап 2: Диктовка текста -->
      <div v-if="step === 2" class="dictation-card">
        <div class="card-header">
          <h3>Чтение вслух</h3>
          <div class="speech-actions">
            <button @click="speakText(readingSample)" class="student-audio" aria-label="Озвучить фразы">
              <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-volume.png" alt="" />
            </button>
            <button @click="stopSpeech" class="btn-speak btn-speak-stop" title="Остановить озвучку">
              Остановить
            </button>
          </div>
        </div>

        <div class="dictation-source-text">
          <h4>Прочитайте эти фразы одной записью</h4>
          <p v-for="phrase in readingPhrases" :key="phrase">{{ phrase }}</p>
        </div>
        
        <div class="timer">{{ formatTime(timeLeft) }}</div>
        
        <div class="recording-controls">
          <button 
            v-if="!isRecording" 
            @click="startDictation" 
            class="btn-record"
            :disabled="isLoading"
          >
            Начать чтение
          </button>
          <button 
            v-if="isRecording" 
            @click="stopDictation" 
            class="btn-stop"
          >
            Закончить
          </button>
        </div>
        <div v-if="isLoading" class="loading">
          <div class="spinner"></div>
          <span>Мишка проверяет запись…</span>
        </div>

        <div v-if="dictationResult" class="result-card">
          <div class="bear-assessment">
            <BearFace still />
            <div>
              <h4>Проверка мишки</h4>
              <p>Совпадение с фразами <strong class="kit-number">{{ dictationResult.accuracy }}%</strong></p>
              <p v-if="userDictationText">Распознано: {{ userDictationText }}</p>
            </div>
          </div>
          <button @click="step = 3" class="btn-next">Продолжить к пересказу</button>
        </div>
      </div>

      <!-- Этап 3: Пересказ -->
      <div v-if="step === 3" class="retelling-card">
        <div class="card-header">
          <h3>Перескажите текст своими словами</h3>
          <p class="retelling-hint">Исходный текст скрыт. Передайте основную суть, не обязательно дословно.</p>
        </div>

        <div class="recording-controls">
          <button
            v-if="!isRetellingRecording"
            @click="startRetelling"
            class="btn-record"
            :disabled="isRetellingLoading"
          >
            Начать пересказ
          </button>
          <button
            v-if="isRetellingRecording"
            @click="stopRetelling"
            class="btn-stop"
          >
            Закончить
          </button>
        </div>

        <div v-if="isRetellingLoading" class="loading">
          <div class="spinner"></div>
          <span>Мишка проверяет пересказ…</span>
        </div>

        <div v-if="retellingText || retellingInterimText" class="retelling-transcript">
          <h4>Ваш пересказ</h4>
          <p>{{ retellingText }} <span class="interim-text">{{ retellingInterimText }}</span></p>
        </div>

        <p v-if="retellingError" role="status">{{ retellingError }}</p>
        <button v-if="retellingError && !isRetellingLoading && !isRetellingRecording" type="button" class="btn-outline" @click="checkRetelling">
          Проверить пересказ ещё раз
        </button>

        <div v-if="retellingResult" class="result-card">
          <div class="bear-assessment">
            <BearFace still />
            <h4>Мишка о пересказе</h4>
          </div>
          <div class="score retelling-score-label" :class="retellingScoreClass(retellingResult.score)">
            {{ retellingScoreLabel(retellingResult.score) }}
          </div>
          <p class="retelling-meta">Передано по смыслу · {{ retellingResult.score }}%</p>
          <p>{{ retellingResult.feedback }}</p>
          <button type="button" class="btn-outline" @click="speakText(retellingResult.feedback)">Послушать мишку</button>
          <button @click="step = 4" class="btn-next">Продолжить к вопросам</button>
        </div>
      </div>

      <!-- Этап 4: Вопросы -->
      <div v-if="step === 4" class="questions-card">
        <div class="questions-header">
          <h3>Вопросы по тексту</h3>
          <div class="progress kit-number">{{ currentQuestionIndex + 1 }} / {{ questions.length }}</div>
        </div>
        
        <div class="question-container">
          <div class="question-header">
            <p class="question-text">{{ currentQuestion.Question }}</p>
            <button @click="speakText(currentQuestion.Question)" class="student-audio" aria-label="Озвучить вопрос">
              <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-volume.png" alt="Озвучить" />
            </button>
          </div>
          
          <!-- Тип 1: Диктовка ответа -->
          <div v-if="Number(currentQuestion.QuestionType) === 1" class="answer-dictation">
            <div class="recording-controls">
              <button 
                v-if="!isAnswerRecording && !isProcessingAnswer && answerFeedback === null" 
                @click="startAnswerRecording" 
                class="btn-record-small"
              >
                Ответить голосом
              </button>
              <button 
                v-if="isAnswerRecording" 
                @click="stopAnswerRecording" 
                class="btn-stop-small"
              >
                Закончить
              </button>
              <div v-if="isProcessingAnswer" class="loading-small">
                <div class="spinner-small"></div>
                <span>Распознаю...</span>
              </div>
            </div>
            
            <div v-if="answerFeedback" class="feedback" :class="answerFeedback.correct ? 'correct-feedback' : 'wrong-feedback'">
              <span class="feedback-icon">
                <AnswerMark :correct="Boolean(answerFeedback.correct)" celebrate />
              </span>
              <span class="feedback-text">{{ answerFeedback.correct ? 'Верно!' : 'Неверно' }}</span>
              <div v-if="!answerFeedback.correct" class="correct-answer">
                Правильный ответ: {{ answerFeedback.correctAnswer }}
              </div>
            </div>
          </div>
          
          <!-- Тип 2: Выбор варианта -->
          <div v-else-if="Number(currentQuestion.QuestionType) === 2" class="answer-choice">
            <div class="options-list">
              <div 
                v-for="opt in currentQuestion.options" 
                :key="opt.Id"
                class="option-btn"
                :class="{ 
                  selected: selectedOptionId === opt.Id,
                  disabled: isCurrentQuestionAnswered
                }"
                @click="selectOption(opt.Id)"
              >
                <span class="option-marker">
                  {{ selectedOptionId === opt.Id ? '●' : '○' }}
                </span>
                <span class="option-text">{{ opt.OptionText }}</span>
              </div>
            </div>
            
            <button 
              @click="checkChoiceAnswer" 
              class="btn-check"
              :disabled="isCurrentQuestionAnswered || !selectedOptionId || isProcessingAnswer"
            >
              {{ isCurrentQuestionAnswered ? '' : 'Ответить' }}
            </button>
            
            <div v-if="isCurrentQuestionAnswered" class="feedback" :class="userAnswers[currentQuestionIndex] ? 'correct-feedback' : 'wrong-feedback'">
              <span class="feedback-icon">
                <AnswerMark :correct="Boolean(userAnswers[currentQuestionIndex])" celebrate />
              </span>
              <span class="feedback-text">{{ userAnswers[currentQuestionIndex] ? 'Верно!' : 'Неверно' }}</span>
              <div v-if="!userAnswers[currentQuestionIndex]" class="correct-answer">
                Правильный ответ: {{ getCorrectOptionText }}
              </div>
            </div>
          </div>
        </div>

        <div class="question-nav">
          <button 
            v-if="currentQuestionIndex > 0" 
            @click="prevQuestion" :disabled="isAnswerRecording || isProcessingAnswer" 
            class="btn-nav kit-arrow-back"
          >Назад</button>
          <button 
            v-if="currentQuestionIndex < questions.length - 1" 
            @click="nextQuestion" 
            class="btn-nav"
            :disabled="!isCurrentQuestionAnswered || isAnswerRecording || isProcessingAnswer"
          >Далее</button>
          <button 
            v-if="currentQuestionIndex === questions.length - 1 && allQuestionsAnswered" 
            @click="finishLesson" 
            class="btn-finish"
          >Завершить урок</button>
        </div>
      </div>

      <!-- Этап 5: Результаты -->
      <div v-if="step === 5" class="results-card">
        <h2>Результаты урока</h2>
        <div class="result-item">
          <span>Текст урока:</span>
          <strong>{{ lesson.Title }}</strong>
        </div>
        <div class="result-item">
          <span>Точность диктовки:</span>
          <strong :class="{ good: dictationResult?.accuracy >= 80, bad: dictationResult?.accuracy < 50 }">
            {{ dictationResult?.accuracy }}%
          </strong>
        </div>
        <div class="result-item">
          <span>Правильные ответы:</span>
          <strong>{{ correctAnswersCount }} / {{ questions.length }}</strong>
        </div>
        <div class="result-item">
          <span>Пересказ:</span>
          <strong :class="retellingScoreClass(retellingResult?.score || 0)">
            {{ retellingScoreLabel(retellingResult?.score || 0) }}
          </strong>
        </div>
        <div class="result-item">
          <span>Итоговая оценка:</span>
          <strong class="final-grade" :class="{ 
            excellent: finalGrade >= 85, 
            good: finalGrade >= 70 && finalGrade < 85, 
            average: finalGrade >= 50 && finalGrade < 70, 
            bad: finalGrade < 50 
          }">
            {{ finalGrade }}%
          </strong>
        </div>
        <div class="result-message" v-if="finalGrade >= 85">
           Отличный результат! Вы хорошо усвоили материал!
        </div>
        <div class="result-message" v-else-if="finalGrade >= 70">
          Хороший результат! Но есть над чем поработать.
        </div>
        <div class="result-message" v-else-if="finalGrade >= 50">
          Удовлетворительно. Рекомендуем повторить урок.
        </div>
        <div class="result-message" v-else>
          Стоит повторить урок и попробовать снова.
        </div>
        <p v-if="isSaving" role="status">Сохраняю результат…</p>
        <template v-else-if="completion">
          <p v-if="completion.replay" role="status">За повторное прохождение алмазы не начисляются.</p>
          <p v-else role="status">Вы заработали {{ completion.diamonds }} 💎 за урок.</p>
          <button @click="backToLessons" class="btn-save">Вернуться к урокам</button>
        </template>
        <button v-else @click="saveResult" class="btn-save">Сохранить результат</button>
      </div>
    </div>

    <ErrorWindow ref="errorModal" />
  </div>
</template>

<script setup>
import AnswerMark from '../AnswerMark.vue'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import ErrorWindow from '../windows/ErrorWindow.vue'
import BearFace from '../BearFace.vue'
import { useBearSpeech } from '../../utils/bearSpeech.js'
import SpeechPreview from '../SpeechPreview.vue'

const router = useRouter()
const route = useRoute()
const showRouteTitle = computed(() => route.path === '/voice')
const userId = localStorage.getItem('currentUserId')
const errorModal = ref(null)
const notify = (msg, opt = {}) => errorModal.value?.open(msg, opt)

// -голосовой урок
const lessons = ref([])
const props = defineProps({ resumeId: Number, embeddedLessonId: Number })
const emit = defineEmits(['practice-opened', 'back', 'rewards-updated'])
const selectedLesson = ref(null)
const lesson = ref(null)
const readingPhrases = computed(() => {
  const text = lesson.value?.Text?.trim() || ''
  const phrases = (text.match(/[^.!?]+(?:[.!?]+|$)/g) || []).map(phrase => phrase.trim()).filter(Boolean)
  if (phrases.length <= 3) return phrases
  return [phrases[0], phrases[Math.floor(phrases.length / 2)], phrases.at(-1)]
})
const readingSample = computed(() => readingPhrases.value.join(' '))

const questions = ref([])
const step = ref(1)
const currentQuestionIndex = ref(0)

const isRecording = ref(false)
const isLoading = ref(false)
const timeLeft = ref(120)
let timerInterval = null
let recognition = null
const dictationResult = ref(null)
const userDictationText = ref('')
const dictationInterimText = ref('')

const isAnswerRecording = ref(false)
const isProcessingAnswer = ref(false)
let answerRecognition = null
const voiceFeedback = ref({})
const answerFeedback = computed(() => voiceFeedback.value[currentQuestion.value.Id] ?? null)
const selectedOptionId = ref(null)
const userAnswers = ref([])

const isRetellingRecording = ref(false)
const isRetellingLoading = ref(false)
const retellingText = ref('')
const retellingInterimText = ref('')
const retellingResult = ref(null)
const retellingError = ref('')
let retellingRecognition = null

const completion = ref(null)
const isSaving = ref(false)

const speechPlaybackError = ref('')

const loadLessons = async () => {
  try {
    const res = await fetch('/api/voice/lessons')
    lessons.value = await res.json()
  } catch (error) {
    console.error('Ошибка загрузки уроков:', error)
  }
}

const loadLesson = async (id) => {
  try {
    const res = await fetch(`/api/voice/lesson/${id}`)
    const data = await res.json()
    lesson.value = data.lesson
    questions.value = data.questions || []
    selectedLesson.value = lesson.value
    if (lesson.value) emit('practice-opened', { id: lesson.value.Id, title: lesson.value.Title })

    userAnswers.value = new Array(questions.value.length).fill(null)
    voiceFeedback.value = {}
    step.value = 1
    dictationResult.value = null
    selectedOptionId.value = null
    currentQuestionIndex.value = 0
    userDictationText.value = ''
    retellingText.value = ''
    retellingInterimText.value = ''
    retellingResult.value = null
    retellingError.value = ''
    stopSpeech()
    
    console.log('Загружено вопросов:', questions.value.length)
  } catch (error) {
    console.error('Ошибка загрузки урока:', error)
    notify('Ошибка загрузки урока', { title: 'Ошибка', type: 'error' })
  }
}

const difficultyText = (diff) => {
  if (diff === 1) return 'Легкий'
  if (diff === 2) return 'Средний'
  return 'Сложный'
}

const formatTime = (seconds) => {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const { speak: playWithBear, stop: stopSpeech } = useBearSpeech({
  onError: message => { speechPlaybackError.value = message },
})

function speakText(text) {
  speechPlaybackError.value = ''
  return playWithBear(text)
}

const retellingScoreLabel = (score) => {
  const value = Number(score) || 0
  if (value >= 85) return 'Отлично'
  if (value >= 65) return 'Хорошо'
  if (value >= 40) return 'Можно ещё ознакомиться'
  return 'Попробуй ещё раз'
}

const retellingScoreClass = (score) => {
  const value = Number(score) || 0
  if (value >= 85) return 'excellent'
  if (value >= 65) return 'good'
  if (value >= 40) return 'average'
  return 'bad'
}

const startDictation = () => {
  if (isRecording.value) forceStopDictation()
  if (timerInterval) clearInterval(timerInterval)
  timeLeft.value = 120
  userDictationText.value = ''
  dictationInterimText.value = ''
  dictationResult.value = null
  
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  
  if (!SpeechRecognition) {
    notify('Ваш браузер не поддерживает распознавание речи', { title: 'Внимание', type: 'info' })
    return
  }
  
  recognition = new SpeechRecognition()
  recognition.lang = 'en-US'
  recognition.interimResults = true
  recognition.continuous = true
  recognition.maxAlternatives = 1
  
  recognition.onstart = () => {
    console.log('Распознавание началось')
    isRecording.value = true
  }

  recognition.onresult = (event) => {
    let finalTranscript = ''
    let interimTranscript = ''

    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript + ' '
      } else {
        interimTranscript += event.results[i][0].transcript + ' '
      }
    }

    if (finalTranscript.trim()) {
      userDictationText.value = `${userDictationText.value} ${finalTranscript}`.trim()
      console.log('Записано:', finalTranscript.trim())
    }
    dictationInterimText.value = interimTranscript.trim()
  }
  
  recognition.onerror = (event) => {
    console.error('Ошибка распознавания:', event.error)
    if (event.error === 'not-allowed' || event.error === 'audio-capture') {
      forceStopDictation()
      notify('Нет доступа к микрофону. Проверьте разрешения браузера.', { title: 'Внимание', type: 'info' })
    }
    if (event.error !== 'no-speech' && event.error !== 'aborted') {
      notify(`Ошибка распознавания речи: ${event.error}`, { title: 'Ошибка', type: 'error' })
    }
  }
  
  recognition.onend = () => {
    console.log('Распознавание остановлено, время:', timeLeft.value)
    if (timeLeft.value <= 0) {
      stopDictation()
      return
    }
    isRecording.value = false
  }
  
  recognition.start()

  timerInterval = setInterval(() => {
    if (timeLeft.value > 0) {
      timeLeft.value--
      console.log(` Осталось времени: ${timeLeft.value} сек`)
    }
    
    if (timeLeft.value <= 0) {
      clearInterval(timerInterval)
      timerInterval = null
      console.log(' Время вышло!')
      if (isRecording.value) {
        isRecording.value = false
        stopDictation()
      }
    }
  }, 1000)
}

const stopDictation = async () => {
  console.log('Остановка диктовки...')
  
  isRecording.value = false
  
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
  
  if (recognition) {
    try {
      recognition.stop()
    } catch(e) {}
  }

  await new Promise((resolve) => setTimeout(resolve, 250))
  recognition = null

  const mergedText = [userDictationText.value, dictationInterimText.value]
    .filter(Boolean)
    .join(' ')
    .trim()
  userDictationText.value = mergedText
  dictationInterimText.value = ''
  console.log('Итог распознавания длина:', userDictationText.value.length)
  
  if (!/[\p{L}\p{N}]/u.test(userDictationText.value)) {
    isLoading.value = false
    notify('Речь не распознана. Ничего не отправлено на проверку. Проверьте язык/разрешение микрофона и повторите.', { title: 'Внимание', type: 'info' })
    return
  }
  
  isLoading.value = true
  
  try {
    const res = await fetch('/api/voice/check-dictation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originalText: readingSample.value,
        userText: userDictationText.value.trim()
      })
    })
    if (!res.ok) throw new Error('Reading check failed')
    dictationResult.value = await res.json()
    console.log(' Результат проверки получен')
  } catch (error) {
    console.error('Ошибка проверки диктовки:', error)
    notify('Ошибка проверки диктовки', { title: 'Ошибка', type: 'error' })
  } finally {
    isLoading.value = false
  }
}
const forceStopDictation = () => {
  isRecording.value = false
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
  if (recognition) {
    try {
      recognition.abort()
    } catch(e) {}
    recognition = null
  }
}

const startRetelling = () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

  if (!SpeechRecognition) {
    notify('Ваш браузер не поддерживает распознавание речи', { title: 'Внимание', type: 'info' })
    return
  }

  if (retellingRecognition) {
    try {
      retellingRecognition.abort()
    } catch(e) {}
  }

  retellingText.value = ''
  retellingInterimText.value = ''
  retellingResult.value = null
  isRetellingLoading.value = false

  retellingRecognition = new SpeechRecognition()
  retellingRecognition.lang = 'en-US'
  retellingRecognition.interimResults = true
  retellingRecognition.continuous = true
  retellingRecognition.maxAlternatives = 1

  retellingRecognition.onstart = () => {
    isRetellingRecording.value = true
  }

  retellingRecognition.onresult = (event) => {
    let finalTranscript = ''
    let interimTranscript = ''
    for (let i = 0; i < event.results.length; i++) {
      if (event.results[i].isFinal) {
        finalTranscript += event.results[i][0].transcript + ' '
      } else {
        interimTranscript += event.results[i][0].transcript + ' '
      }
    }
    retellingText.value = finalTranscript.trim()
    retellingInterimText.value = interimTranscript.trim()
  }

  retellingRecognition.onerror = (event) => {
    console.error('Ошибка распознавания пересказа:', event.error)
    isRetellingRecording.value = false
    isRetellingLoading.value = false
    retellingRecognition = null
    if (event.error !== 'aborted') {
      notify(`Ошибка распознавания: ${event.error}`, { title: 'Ошибка', type: 'error' })
    }
  }

  retellingRecognition.onend = () => {
    isRetellingRecording.value = false
  }

  retellingRecognition.start()
}

const stopRetelling = async () => {
  if (!isRetellingRecording.value && !retellingRecognition) return
  isRetellingRecording.value = false

  if (retellingRecognition) {
    try {
      retellingRecognition.stop()
    } catch(e) {}
  }

  await new Promise((resolve) => setTimeout(resolve, 300))
  retellingRecognition = null
  retellingInterimText.value = ''

  if (!/[\p{L}\p{N}]/u.test(retellingText.value)) {
    notify('Пересказ не распознан. Попробуйте ещё раз.', { title: 'Внимание', type: 'info' })
    return
  }

  await checkRetelling()
}

async function checkRetelling() {
  if (isRetellingLoading.value) return
  isRetellingLoading.value = true
  retellingError.value = ''
  try {
    const res = await fetch('/api/voice/check-retelling', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lessonId: lesson.value.Id,
        userText: retellingText.value.trim(),
      }),
    })
    const result = await res.json()
    if (!res.ok) throw new Error(result.error)
    retellingResult.value = result
    void speakText(result.feedback)
  } catch (error) {
    console.error('Ошибка проверки пересказа:', error)
    retellingError.value = 'Не удалось проверить пересказ. Можно отправить распознанный текст ещё раз.'
  } finally {
    isRetellingLoading.value = false
  }
}
// -ответ голосом
const startAnswerRecording = () => {
  if (answerRecognition || isProcessingAnswer.value || isCurrentQuestionAnswered.value) return
  const index = currentQuestionIndex.value
  const questionId = currentQuestion.value.Id
  stopSpeech()
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  
  if (!SpeechRecognition) {
    notify('Ваш браузер не поддерживает распознавание речи', { title: 'Внимание', type: 'info' })
    return
  }
  
  answerRecognition = new SpeechRecognition()
  answerRecognition.lang = 'en-US'
  answerRecognition.interimResults = false
  answerRecognition.continuous = false
  
  answerRecognition.onstart = () => {
    isAnswerRecording.value = true
    isProcessingAnswer.value = false
  }
  
  answerRecognition.onresult = async (event) => {
    const answer = event.results[0][0].transcript
    isAnswerRecording.value = false
    isProcessingAnswer.value = true
    await checkDictationAnswer(answer, questionId, index)
    isProcessingAnswer.value = false
  }
  
  answerRecognition.onerror = (event) => {
    console.error('Ошибка распознавания:', event.error)
    notify(`Ошибка распознавания: ${event.error}`, { title: 'Ошибка', type: 'error' })
    isAnswerRecording.value = false
    isProcessingAnswer.value = false
  }
  
  answerRecognition.onend = () => {
    answerRecognition = null
    isAnswerRecording.value = false
  }
  answerRecognition.start()
}

const stopAnswerRecording = () => {
  if (answerRecognition) answerRecognition.stop()
}

const checkDictationAnswer = async (userAnswer, questionId, index) => {
  try {
    const res = await fetch('/api/voice/check-answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId,
        userAnswer: userAnswer.trim()
      })
    })
    const result = await res.json()
    
    if (!res.ok || typeof result.correct !== 'boolean') throw new Error(result.error)
    if (questions.value[index]?.Id !== questionId) return
    voiceFeedback.value[questionId] = {
      correct: result.correct,
      correctAnswer: result.correctAnswer
    }
    userAnswers.value[index] = result.correct
  } catch (error) {
    console.error('Ошибка проверки ответа:', error)
    notify('Ошибка проверки ответа', { title: 'Ошибка', type: 'error' })
  }
}

const selectOption = (optionId) => {
  if (isProcessingAnswer.value) return
  if (userAnswers.value[currentQuestionIndex.value] !== null) {
    console.log('Уже отвечено на этот вопрос')
    return
  }
  
  selectedOptionId.value = optionId
  console.log('Выбран вариант:', optionId)
}

const checkChoiceAnswer = async () => {
  if (!selectedOptionId.value) {
    notify('Пожалуйста, выберите вариант ответа', { title: 'Внимание', type: 'info' })
    return
  }
  
  if (userAnswers.value[currentQuestionIndex.value] !== null) {
    notify('Вы уже ответили на этот вопрос', { title: 'Внимание', type: 'info' })
    return
  }
  
  if (isProcessingAnswer.value) return
  const index = currentQuestionIndex.value
  const questionId = currentQuestion.value.Id
  isProcessingAnswer.value = true
  try {
    const res = await fetch('/api/voice/check-choice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, optionId: selectedOptionId.value })
    })
    const result = await res.json()
    if (!res.ok || typeof result.correct !== 'boolean') throw new Error(result.error)
    if (questions.value[index]?.Id === questionId) userAnswers.value[index] = result.correct
  } catch (error) {
    console.error('Ошибка:', error)
    notify('Ошибка при проверке ответа', { title: 'Ошибка', type: 'error' })
  } finally {
    isProcessingAnswer.value = false
  }
}

const nextQuestion = () => {
  if (currentQuestionIndex.value < questions.value.length - 1) {
    selectedOptionId.value = null
    currentQuestionIndex.value++
  }
}

const prevQuestion = () => {
  if (currentQuestionIndex.value > 0) {
    selectedOptionId.value = null
    currentQuestionIndex.value--
  }
}

const finishLesson = () => {
  step.value = 5
  void saveResult()
}

const saveResult = async () => {
  if (isSaving.value || completion.value) return
  if (!lesson.value || !dictationResult.value) {
    console.error('Нет данных для сохранения')
    notify('Ошибка: нет данных для сохранения', { title: 'Ошибка', type: 'error' })
    return
  }
  
  isSaving.value = true
  
  try {
    const response = await fetch('/api/voice/save-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: parseInt(userId),
        lessonId: lesson.value.Id,
        accuracy: dictationResult.value.accuracy,
        grade: finalGrade.value
      })
    })
    
    if (response.ok) {
      completion.value = await response.json()
      emit('rewards-updated')
    } else {
      notify('Ошибка сохранения прогресса. Попробуйте еще раз.', { title: 'Ошибка', type: 'error' })
    }
  } catch (error) {
    console.error('Ошибка сохранения:', error)
    notify('Ошибка сохранения прогресса. Попробуйте еще раз.', { title: 'Ошибка', type: 'error' })
  } finally {
    isSaving.value = false
  }
}

const backToLessons = () => {
  completion.value = null
  if (props.embeddedLessonId) {
    emit('back')
    return
  }
 
  selectedLesson.value = null
  step.value = 1

  dictationResult.value = null
  retellingResult.value = null
  retellingText.value = ''
  retellingInterimText.value = ''
  userAnswers.value = []
}

const currentQuestion = computed(() => {
  return questions.value[currentQuestionIndex.value] || { QuestionType: 2, options: [] }
})

const isCurrentQuestionAnswered = computed(() => {
  return userAnswers.value[currentQuestionIndex.value] !== null
})

const allQuestionsAnswered = computed(() => {
  return userAnswers.value.length > 0 && userAnswers.value.every(a => a !== null)
})

const correctAnswersCount = computed(() => {
  return userAnswers.value.filter(a => a === true).length
})

const finalGrade = computed(() => {
  const dictationScore = dictationResult.value?.accuracy || 0
  const retellingScore = retellingResult.value?.score || 0
  const questionsScore = questions.value.length ? (correctAnswersCount.value / questions.value.length) * 100 : 0
  return Math.round((dictationScore + retellingScore + questionsScore) / 3)
})

const getCorrectOptionText = computed(() => {
  const question = currentQuestion.value
  if (!question?.options) return ''
  const correct = question.options.find(opt => opt.IsCorrect === true || opt.IsCorrect === 1)
  return correct?.OptionText || ''
})

onMounted(async () => {
  if (props.embeddedLessonId) {
    await loadLesson(props.embeddedLessonId)
    return
  }
  await loadLessons()
  if (props.resumeId && lessons.value.some(lesson => lesson.Id === props.resumeId)) await loadLesson(props.resumeId)
})

onUnmounted(() => {
  if (timerInterval) clearInterval(timerInterval)
  stopSpeech()
  if (recognition) {
    try {
      recognition.abort()
    } catch(e) {}
    recognition = null
  }
  if (answerRecognition) {
    try {
      answerRecognition.abort()
    } catch(e) {}
    answerRecognition = null
  }

  if (retellingRecognition) {
    try {
      retellingRecognition.abort()
    } catch(e) {}
    retellingRecognition = null
  }
})
</script>

<style scoped>
.voice-chat-container {
  background: transparent;
  min-height: 100vh;
}

.app-topbar {
  padding: 12px 20px;
  border-bottom: 1px solid var(--border, #e0e0e0);
  flex-shrink: 0;
}

.app-topbar-title {
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
}

.lessons-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
  margin-top: 20px;
}

.lesson-card {
  background: white;
  border-radius: 16px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.lesson-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.difficulty {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 12px;
  margin-top: 10px;
}

.diff-1 { background: var(--level-easy); color: #000; }
.diff-2 { background: var(--level-medium); color: #000; }
.diff-3 { background: var(--level-hard); color: #000; }

.text-card, .dictation-card, .retelling-card, .questions-card, .results-card {
  background: white;
  border-radius: 20px;
  padding: 24px;
  margin-top: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.card-header h3 {
  margin: 0;
  color: var(--text);
}

.btn-speak {
  background: var(--accent);
  border: none;
  padding: 8px 16px;
  border-radius: 30px;
  color: #000;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-speak:hover {
  transform: none;
  box-shadow: none;
}
.btn-speak:active {
  background: var(--accent-press);
}

.speech-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.btn-speak-stop {
  background: transparent;
  border: 1px solid #000;
}

.dictation-source-text,
.retelling-transcript {
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: #fff;
  line-height: 1.6;
  margin-bottom: 18px;
}

.dictation-source-text h4,
.retelling-transcript h4 {
  margin: 0 0 10px;
  color: var(--text);
}

.interim-text {
  color: var(--muted-text);
}

.btn-speak-small {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
  padding: 8px;
  border-radius: 50%;
  transition: all 0.2s;
}

.btn-speak-small:hover {
  background: transparent;
  transform: none;
}

.text-content {
  max-height: 300px;
  overflow-y: auto;
  padding: 16px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  margin: 16px 0;
  line-height: 1.6;
}

.timer {
  font-size: 56px;
  text-align: center;
  font-weight: bold;
  color: var(--active);
  margin: 24px 0;
  font-family: monospace;
}

.recording-controls {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin: 24px 0;
}

.btn-record, .btn-stop, .btn-next, .btn-finish, .btn-save {
  padding: 12px 28px;
  border: none;
  border-radius: 40px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-record {
  background: var(--accent);
  color: #000;
}

.btn-record:hover:not(:disabled) {
  transform: none;
  box-shadow: none;
}
.btn-record:active { background: var(--accent-press); }

.btn-stop {
  background: transparent;
  color: #000;
  border: 1px solid #000;
}
.btn-stop:active { background: var(--active); color: #fff; border-color: transparent; }

.btn-record-small, .btn-stop-small {
  padding: 8px 20px;
  border-radius: 30px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
}

.btn-record-small {
  background: var(--accent);
  color: #000;
}
.btn-record-small:active { background: var(--accent-press); }

.btn-stop-small {
  background: transparent;
  border: 1px solid #000;
  color: #000;
}
.btn-stop-small:active { background: var(--active); color: #fff; border-color: transparent; }

.btn-next, .btn-finish, .btn-save {
  background: var(--accent);
  color: #000;
  width: 100%;
  margin-top: 20px;
}

.btn-next:hover, .btn-finish:hover, .btn-save:hover {
  background: var(--accent);
  transform: none;
}
.btn-next:active, .btn-finish:active, .btn-save:active { background: var(--accent-press); }

.result-card {
  margin-top: 24px;
  padding: 20px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 16px;
}

.score {
  font-size: 32px;
  font-weight: bold;
  text-align: center;
  margin: 16px 0;
}

.score.good { color: var(--text); }
.score.bad { color: var(--text); }
.score-detail { font-size: 14px; font-weight: normal; color: var(--muted-text); }

.sentence-analysis {
  margin-top: 24px;
}

.sentence-analysis h5 {
  margin-bottom: 16px;
  color: var(--text);
}

.sentence-item {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
  border-left: 2px solid var(--border);
  border: 1px solid var(--border);
}

.sentence-item.correct {
  border-left-color: var(--field-border);
  background: #fff;
}

.sentence-item.incorrect {
  border-left-color: var(--field-border);
  background: #fff;
}

.sentence-summary {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.45;
  font-weight: 600;
  border: 1px solid var(--border);
  color: var(--text);
}

.sentence-summary--ok {
  background: #f0fdf4;
  border-color: #bbf7d0;
  color: #166534;
}

.sentence-summary--warn {
  background: #fffbeb;
  border-color: #fde68a;
  color: #92400e;
}

.sentence-summary--bad {
  background: #fdf2f8;
  border-color: var(--field-border);
  color: #9d174d;
}

.sentence-practice-result {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: #fff;
  font-size: 13px;
  line-height: 1.45;
}

.sentence-practice-result p {
  margin: 6px 0 0;
}

.sentence-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}

.sentence-number {
  font-weight: bold;
  color: var(--text);
}

.sentence-similarity {
  font-size: 12px;
  color: var(--muted-text);
}

.sentence-original, .sentence-user {
  margin: 8px 0;
  font-size: 14px;
  line-height: 1.5;
}

.sentence-user.error {
  color: var(--text);
}

.questions-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.progress {
  background: var(--accent);
  color: #000;
  padding: 6px 14px;
  border-radius: 30px;
  font-weight: bold;
}

.question-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}

.question-text {
  flex: 1;
  font-size: 18px;
  font-weight: 500;
  color: var(--text);
}

.retelling-hint {
  margin: 0;
  color: var(--muted-text);
  font-size: 14px;
  text-align: right;
  max-width: 420px;
}

.retelling-meta {
  text-align: center;
  color: var(--muted-text);
  margin: 8px 0 18px;
}

.retelling-score-label {
  font-size: 30px;
}

.retelling-score-label.excellent,
.retelling-score-label.good,
.retelling-score-label.average,
.retelling-score-label.bad {
  color: var(--text);
}

.retelling-keywords {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 0;
  border-top: 1px solid var(--border);
  font-size: 14px;
}

.options-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.option-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  background: #fff;
  border: 1px solid #000;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.3s;
  font-size: 15px;
}

.option-btn:hover:not(.disabled) {
  background: var(--item-hover);
  transform: none;
}

.option-btn.selected {
  border-color: var(--field-border);
  background: #fff;
}

.option-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.option-marker {
  font-size: 18px;
  font-weight: bold;
  color: var(--active);
  width: 24px;
}

.option-text {
  flex: 1;
}

.feedback {
  margin-top: 20px;
  padding: 16px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.feedback-icon {
  font-size: 32px;
}

.feedback-text {
  font-size: 18px;
  font-weight: bold;
}

.correct-feedback {
  background: #fff;
  border: 1px solid var(--border);
}

.wrong-feedback {
  background: #fff;
  border: 1px solid var(--border);
}

.correct-answer {
  margin-top: 8px;
  padding: 8px 16px;
  background: white;
  border-radius: 8px;
  font-size: 14px;
}

.question-nav {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-top: 24px;
}

.btn-nav {
  padding: 10px 24px;
  background: transparent;
  border: 1px solid #000;
  border-radius: 30px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-nav:hover:not(:disabled) {
  background: var(--item-hover);
  transform: none;
}
.btn-nav:active:not(:disabled) {
  background: var(--active);
  color: #fff;
  border-color: transparent;
}

.btn-nav:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.result-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--border);
  font-size: 16px;
}

.result-item strong {
  font-size: 20px;
}

.result-item strong.good { color: var(--text); }
.result-item strong.bad { color: var(--text); }

.final-grade {
  font-size: 32px !important;
}

.final-grade.excellent { color: var(--text); }
.final-grade.good { color: var(--text); }
.final-grade.average { color: var(--text); }
.final-grade.bad { color: var(--text); }

.result-message {
  text-align: center;
  padding: 20px;
  font-size: 16px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  margin: 20px 0;
}

.loading {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  padding: 20px;
}

.loading-small {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid #e0e0e0;
  border-top-color: var(--active);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.spinner-small {
  width: 16px;
  height: 16px;
  border: 2px solid #e0e0e0;
  border-top-color: var(--active);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.back-btn {
  background: none;
  border: none;
  color: var(--text);
  cursor: pointer;
  font-size: 14px;
  margin-bottom: 16px;
  padding: 8px 0;
}

.back-btn:hover {
  text-decoration: none;
}

.btn-check {
  padding: 12px 24px;
  background: var(--accent);
  color: #000;
  border: none;
  border-radius: 30px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  width: 100%;
  transition: all 0.3s;
}

.btn-check:hover:not(:disabled) {
  background: var(--accent);
  transform: none;
}
.btn-check:active:not(:disabled) { background: var(--accent-press); }

.btn-check:disabled {
  background: #ccc;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .voice-chat-container {
    padding: 16px;
  }
  
  .text-card, .dictation-card, .retelling-card, .questions-card, .results-card {
    padding: 20px;
  }
  
  .timer {
    font-size: 40px;
  }
  
  .question-text {
    font-size: 16px;
  }
}
/* Модальное окно */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease;
}

.modal-content {
  background: white;
  border-radius: 24px;
  padding: 32px;
  text-align: center;
  max-width: 400px;
  width: 90%;
  animation: slideIn 0.3s ease;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.modal-icon {
  font-size: 64px;
  margin-bottom: 16px;
  animation: bounce 0.5s ease;
}

.modal-title {
  font-size: 24px;
  font-weight: bold;
  color: var(--text);
  margin-bottom: 12px;
}

.modal-message {
  font-size: 16px;
  color: var(--muted-text);
  margin-bottom: 24px;
}

.modal-btn {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 12px 24px;
  border-radius: 40px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
  width: 100%;
}

.modal-btn:hover {
  transform: none;
  box-shadow: none;
}
.modal-btn:active { background: var(--accent-press); }

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideIn {
  from {
    transform: translateY(-30px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

@keyframes bounce {
  0% { transform: scale(0.8); opacity: 0; }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); opacity: 1; }
}
.voice-chat-container > .lessons-list { border-radius: 16px; }
.lesson-content { width: min(100%, 970px); margin: 0 auto; }
.voice-empty, .speech-playback-error { color: var(--muted-text); margin: 12px 0; }
.bear-assessment { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
</style>