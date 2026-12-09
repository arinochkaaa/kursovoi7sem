<template>
  <div class="admin-voice-container" :class="{ 'grammar-map-page': !studying && !voiceLesson && routeModules.length }">
    <div class="page-header page-header--simple">
      <h2>Грамматика</h2>
    </div>
    <div class="grammar-container">
    <section v-if="!studying && !voiceLesson && routeModules.length" class="grammar-route" aria-labelledby="grammar-route-title">
      <div class="grammar-route-toolbar">
        <h3 id="grammar-route-title" ref="routeHeading" tabindex="-1">Маршрут мишки</h3>
        <button v-if="currentTrailLesson" type="button" class="btn-accent grammar-route-jump" @click="jumpToCurrentLesson">
          К текущему уроку ↓
        </button>
      </div>
      <section v-for="module in routeModules" :id="'location-' + module.id" :key="module.id"
        class="route-landscape" :data-landscape="module.landscape" :style="landscapeStyle(module.landscape)">
      <h3>{{ module.name }}</h3>
      <ol class="grammar-trail">
        <li v-for="(lesson, index) in module.lessons" :key="lesson.id" class="trail-stop">
          <button :id="'route-lesson-' + lesson.id" type="button" class="trail-node"
            :class="{ 'trail-node--current': lesson.id === currentTrailLesson?.id }" :disabled="savingAnswer || !isLessonAccessible(lessonIndexes.get(lesson.id))"
            :aria-current="selectedLesson?.id === lesson.id ? 'step' : undefined"
            @click="selectLesson(lesson, lessonIndexes.get(lesson.id))">
            <span class="trail-number">{{ index + 1 }}</span>
            <strong>{{ lesson.name.replace(/^Демо · /, '') }}</strong>
            <span class="trail-state">
              <AnswerMark v-if="isLessonCompletedById(lesson.id)" correct label="Пройдено" />
              <template v-else>{{ isLessonAccessible(lessonIndexes.get(lesson.id)) ? 'Открыт' : 'Закрыт' }}</template>
            </span>
          </button>
        </li>
        <li v-if="voiceByModule.has(module.id)" class="trail-stop">
          <button type="button" class="trail-node" :disabled="!unlockedModuleIds.has(module.id) || !module.lessons.every(lesson => isLessonCompletedById(lesson.id))"
            @click="openVoice(module)">
            <span class="trail-number">{{ module.lessons.length + 1 }}</span>
            <strong>Голосовая практика</strong>
            <span class="trail-state">{{ voiceByModule.get(module.id).Title.split(' · ')[1] }}</span>
          </button>
        </li>
      </ol>
      </section>
    </section>

    <VoiceChatPage v-if="voiceLesson" :key="voiceLesson.Id" :embedded-lesson-id="voiceLesson.Id" @back="returnToRoute" @rewards-updated="emit('rewards-updated')" />

    <dialog v-if="studying && completion" ref="completionDialog" class="lesson-completion"
      aria-labelledby="completion-title" aria-describedby="completion-reward" @cancel.prevent="returnToRoute">
      <AnswerMark correct celebrate />
      <h3 id="completion-title">Урок пройден</h3>
      <p v-if="completion.replay" id="completion-reward">За повторное прохождение алмазы не начисляются.</p>
      <p v-else id="completion-reward">Вы заработали {{ completion.diamonds }} <DiamondIcon /> за урок.</p>
      <p v-if="completion.moduleDiamonds">За завершение модуля ещё {{ completion.moduleDiamonds }} <DiamondIcon />.</p>
      <div class="lesson-completion-actions">
        <button type="button" class="btn-save" autofocus @click="returnToRoute">Вернуться к урокам</button>
        <button type="button" class="btn-outline" :disabled="savingAnswer" @click="restartLesson">Пройти заново</button>
      </div>
    </dialog>

    <button v-if="studying" type="button" class="btn-outline grammar-back" @click="returnToRoute">← К маршруту</button>
    <div v-if="studying && selectedLesson" ref="lessonPanel" class="grammar-layout" :style="landscapeStyle(selectedModule?.landscape)">
      <section v-if="showTheory" class="theory-card" aria-labelledby="theory-title">
        <div class="theory-header">
          <div>
            <p class="lesson-step">Этап 1 из 2 · Теория</p>
            <h3 id="theory-title">{{ currentLessonName }}</h3>
          </div>
          <img class="theory-book" src="/resources/today/book.png" alt="" />
        </div>
        <div class="theory-content">{{ theory || 'Для этого урока пока нет теории.' }}</div>
        <p v-if="tasksLoading" class="lesson-step" role="status">Загружаю задания…</p>
        <button v-else-if="tasksError" type="button" class="btn-outline" @click="syncLessonView(lessonRequest.signal)">Загрузить задания снова</button>
        <button v-else-if="isLessonCompleted" type="button" class="btn-save" @click="restartLesson">Пройти заново</button>
        <button v-else-if="totalTasks" type="button" class="btn-save" @click="showTheory = false">Перейти к заданиям →</button>
        <p v-else class="lesson-step">В этом уроке пока нет заданий.</p>
      </section>

      <template v-else>
        <div class="game-column">
          <div class="game-card">
            <div class="game-header">
              <div>
                <p class="lesson-step">Этап 2 из 2 · Задания</p>
                <h3>{{ currentLessonName }}</h3>
              </div>
              <button type="button" class="btn-outline theory-link" @click="showTheory = true">
                <img src="/resources/today/book.png" alt="" /> Теория
              </button>
              <div class="task-counter">{{ totalTasks ? `Задание ${Math.min(completedTasks + 1, totalTasks)} из ${totalTasks}` : 'Нет заданий' }}</div>
            </div>

            <div class="sentence-section">
              <button @click="listenText" class="student-audio" aria-label="Озвучить" :disabled="!textToTranslate">
                <img class="ui-icon" src="/resources/free-icon-font-volume.png" alt="Озвучить" />
              </button>
              <div>
                <p v-if="gapType" class="lesson-step">{{ gapInstructions[gapType] }}</p>
                <div class="sentence-text">{{ textToTranslate }}</div>
                <p v-if="gapType" class="gap-translation">{{ gapTranslation }}</p>
              </div>
            </div>

            <form v-if="gapType" class="gap-answer" @submit.prevent="checkAnswer">
              <label for="grammar-gap">Слово для пропуска</label>
              <input id="grammar-gap" v-model="typedAnswer" type="text" maxlength="160" autocomplete="off" spellcheck="false" />
            </form>
            <div v-else-if="!isLessonCompleted" class="answer-section">
              <div class="answer-area collected">
                <div class="area-label">Собранный ответ:</div>
                <div class="words-container">
                  <button
                    v-for="(btn, idx) in finalAnswerButtons"
                    :key="idx"
                    @click="refuseAnswer(btn)"
                    class="word-btn answer"
                  >
                    {{ btn.content }}
                  </button>
                </div>
              </div>

              <div class="answer-area available">
                <div class="area-label">Доступные слова:</div>
                <div class="words-container">
                  <button
                    v-for="(btn, idx) in initialAnswerButtons"
                    :key="idx"
                    @click="submitAnswer(btn)"
                    class="word-btn"
                  >
                    {{ btn.content }}
                  </button>
                </div>
              </div>
            </div>

            <div class="grammar-result-row">
              <button v-if="!isLessonCompleted" type="button" @click="checkAnswer" class="btn-check-answer"
                :disabled="savingAnswer || !totalTasks || (gapType ? !typedAnswer.trim() : !finalAnswerButtons.length)">
                Проверить ответ
              </button>
              <span v-if="answerFeedback || isLessonCompleted" class="grammar-result" role="status">
                <AnswerMark :key="feedbackCount" :correct="answerFeedback !== 'wrong'" :celebrate="answerFeedback === 'correct'" />
                {{ isLessonCompleted ? 'Урок пройден' : answerFeedback === 'wrong' ? 'Попробуй ещё раз' : 'Правильно' }}
              </span>
              <button v-if="isLessonCompleted" type="button" class="btn-outline" @click="restartLesson">Пройти заново</button>
              <button v-if="isLessonCompleted && lessonsView[selectedLessonIndex + 1]" type="button" class="btn-save grammar-next"
                :disabled="savingAnswer || !isLessonAccessible(selectedLessonIndex + 1)"
                @click="selectLesson(lessonsView[selectedLessonIndex + 1], selectedLessonIndex + 1)">
                {{ nextModule && nextModule.id !== selectedModule?.id ? 'Дальше · ' + nextModule.name : 'Следующий урок' }} →
              </button>
            </div>
            <div v-if="mistake" class="grammar-mistake">
              <button type="button" class="btn-outline" :disabled="hintLoading" @click="askBear">Спросить у мишки</button>
              <Transition name="bear-peek">
                <aside v-if="hintOpen" class="grammar-bear-panel" aria-label="Объяснение мишки">
                  <div class="grammar-bear-bubble">
                    <div class="grammar-bear-heading">
                      <strong>Мишка</strong>
                      <button type="button" class="btn-outline" aria-label="Закрыть подсказку" @click="closeHint">×</button>
                    </div>
                    <p v-if="hintLoading" role="status">Смотрю, какое правило здесь пригодится…</p>
                    <p v-else-if="hintError" role="status">{{ hintError }}</p>
                    <template v-else-if="hint">
                      <p>{{ hint.explanation || hint.reply }}</p>
                      <p class="grammar-example" lang="en">{{ hint.betterEnglish }}</p>
                      <button type="button" class="btn-outline" @click="askBear">Прослушать ещё раз</button>
                    </template>
                    <p v-if="hintError" class="grammar-example">{{ mistake.expected }}</p>
                  </div>
                  <BearFace class="grammar-hint-bear" />
                </aside>
              </Transition>
            </div>
          </div>
        </div>
        <div class="lesson-progress">
          <progress :value="completedPercent" max="100" aria-label="Прогресс урока"></progress>
          <span>Выполнено {{ completedTasks }} из {{ totalTasks }}<template v-if="replayCompleted === null"> · Для следующего урока нужно {{ currentLessonPassing }}%</template></span>
        </div>
      </template>
    </div>

    <p v-if="!lessonsView.length" class="grammar-empty">Пока нет доступных уроков.</p>

    <p v-if="pageError" class="grammar-error" role="status">{{ pageError }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, computed, nextTick } from 'vue'
import BearFace from '../BearFace.vue'
import AnswerMark from '../AnswerMark.vue'
import DiamondIcon from '../DiamondIcon.vue'
import VoiceChatPage from './VoiceChatPage.vue'
import { landscapes, landscapeStyle } from '../../utils/grammarLandscapes.js'
import { useBearSpeech } from '../../utils/bearSpeech.js'

// -грамматика
const statistics = ref('')
const textToTranslate = ref('')
const theory = ref('')
const finalAnswerButtons = ref([])
const initialAnswerButtons = ref([])
const lessonsView = ref([])
const selectedLesson = ref(null)
const selectedLessonIndex = ref(-1)
const modeLearningTasks = ref(1) // 0 ru, 1 en, 2 mix
const lessonTotalTasks = ref({})

const props = defineProps({ resumeId: Number })
const emit = defineEmits(['practice-opened', 'rewards-updated'])
const pageError = ref('')
const showError = message => { pageError.value = message }
const answerFeedback = ref('')
const feedbackCount = ref(0)

const lessonProgress = ref({})
const lessonCompletedTasks = ref({})

let currentTask = null
let currentTaskIndex = 0
let tasksList = []
let correctAnswer = ''

const modules = ref([])
const viewedModuleId = ref(null)
const studying = ref(false)
const ungroupedModule = { id: 0, name: 'Другие уроки' }
const routeModules = computed(() => [...modules.value, ungroupedModule]
  .map(module => ({ ...module, lessons: lessonsView.value.filter(lesson => (lesson.moduleId ?? 0) === module.id) }))
  .filter(module => module.lessons.length))
const lessonIndexes = computed(() => new Map(lessonsView.value.map((lesson, index) => [lesson.id, index])))
const selectedModule = computed(() => routeModules.value.find(module => module.id === (selectedLesson.value?.moduleId ?? 0)))
const voiceLesson = ref(null)
const voiceLessons = ref([])
const voiceByModule = computed(() => new Map(routeModules.value.flatMap(module => {
  const name = landscapes[module.landscape]
  const voice = name && voiceLessons.value.find(lesson => lesson.Title.startsWith(name + ' · '))
  return voice ? [[module.id, voice]] : []
})))

function scrollToModule(id) {
  viewedModuleId.value = id
  document.getElementById('location-' + id)?.scrollIntoView({ block: 'start' })
}

function openVoice(module) {
  viewedModuleId.value = module.id
  voiceLesson.value = voiceByModule.value.get(module.id)
  nextTick(() => document.querySelector('.voice-chat-container')?.scrollIntoView({ block: 'start' }))
}
const nextModule = computed(() => routeModules.value.find(module =>
  module.id === (lessonsView.value[selectedLessonIndex.value + 1]?.moduleId ?? 0)))
const lessonPanel = ref(null)
const routeHeading = ref(null)
const gapInstructions = {
  article: 'Вставь артикль',
  irregular: 'Поставь неправильный глагол в нужную форму',
  'grammar-word': 'Впиши слово по смыслу',
}
const gapType = ref(null)
const gapTranslation = ref('')
const typedAnswer = ref('')
const savingAnswer = ref(false)
const mistake = ref(null)
const hintOpen = ref(false)
const hintLoading = ref(false)
const hintError = ref('')
const hint = ref(null)
let hintRequest

function closeHint() {
  hintRequest?.abort()
  hintOpen.value = false
  hintLoading.value = false
}

async function askBear() {
  if (!mistake.value || hintLoading.value) return
  hintOpen.value = true
  if (hint.value) {
    speak(hint.value.explanation || hint.value.reply, hint.value.betterEnglish)
    return
  }
  const controller = new AbortController()
  hintRequest = controller
  hintLoading.value = true
  hintError.value = ''
  try {
    const response = await fetch('/api/grammar/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exercise: mistake.value }),
      signal: controller.signal,
    })
    const result = await response.json()
    if (controller.signal.aborted) return
    if (!response.ok) throw new Error(result.error)
    hint.value = result
    speak(result.explanation || result.reply, result.betterEnglish)
  } catch {
    if (!controller.signal.aborted) hintError.value = 'Сейчас не получилось получить объяснение. Вот правильный вариант. Можешь спросить ещё раз.'
  } finally {
    if (!controller.signal.aborted) hintLoading.value = false
  }
}

function resetMistake() {
  closeHint()
  mistake.value = null
  hint.value = null
  hintError.value = ''
}

onBeforeUnmount(closeHint)

const showTheory = ref(true)
const tasksLoading = ref(false)
const tasksError = ref(false)
const currentLessonName = computed(() => selectedLesson.value?.name || '')
const currentLessonPassing = computed(() => selectedLesson.value?.passingPercent || 50)
const totalTasks = computed(() => {
  const lessonId = selectedLesson.value?.id
  return lessonTotalTasks.value[lessonId] || 0
})
const replayCompleted = ref(null)
const completion = ref(null)
const completionDialog = ref(null)
watch(completionDialog, dialog => dialog?.showModal(), { flush: 'post' })
const completedTasks = computed(() => replayCompleted.value ?? (lessonCompletedTasks.value[selectedLesson.value?.id] || 0))
const completedPercent = computed(() => {
  if (totalTasks.value === 0) return 0
  return Math.round((completedTasks.value / totalTasks.value) * 100)
})
const isPassingReached = computed(() => completedPercent.value >= currentLessonPassing.value)
const isLessonCompleted = computed(() => totalTasks.value > 0 && completedTasks.value >= totalTasks.value)
const lessonUnlockNotified = ref({})

const currentUserId = () => localStorage.getItem('currentUserId')

const loadUserSettings = async () => {
  const uid = currentUserId()
  if (!uid) return
  
  try {
    const res = await fetch(`/api/auth/user/${uid}/settings`)
    const data = await res.json()
    if (data.success && data.settings) {
      modeLearningTasks.value = data.settings.modeLearningTasks ?? 1
      console.log('Режим обучения грамматике:', modeLearningTasks.value)
    }
  } catch (error) {
    console.error('Ошибка загрузки настроек:', error)
  }
}
const isLessonCompletedById = (lessonId) => {
  const lesson = lessonsView.value[lessonIndexes.value.get(lessonId)]
  const progress = lessonProgress.value[lessonId]
  return Boolean(lesson?.passedBeforeExpansion) ||
    Boolean(lessonTotalTasks.value[lessonId]) && progress >= (lesson?.passingPercent ?? 70)
}

const unlockedModuleIds = computed(() => {
  const ids = new Set()
  for (const module of routeModules.value) {
    ids.add(module.id)
    if (!module.lessons.every(lesson => isLessonCompletedById(lesson.id))) break
  }
  return ids
})

const isLessonAccessible = (index) => {
  const lesson = lessonsView.value[index]
  if (!lesson || !unlockedModuleIds.value.has(lesson.moduleId ?? 0)) return false
  const previous = lessonsView.value[index - 1]
  return !previous || previous.moduleId !== lesson.moduleId || isLessonCompletedById(previous.id)
}

const currentTrailLesson = computed(() => {
  const available = routeModules.value.flatMap(module => module.lessons)
    .filter(lesson => isLessonAccessible(lessonIndexes.value.get(lesson.id)))
  return available.find(lesson => !isLessonCompletedById(lesson.id)) ?? available.at(-1)
})

function jumpToCurrentLesson() {
  const lesson = currentTrailLesson.value
  const node = lesson && document.getElementById('route-lesson-' + lesson.id)
  if (!node) return
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  node.focus({ preventScroll: true })
  node.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'instant' : 'smooth' })
}

const loadAllLessonsProgress = async () => {
  const uid = currentUserId()
  if (!uid) return

  await Promise.all(lessonsView.value.map(async lesson => {
    const total = Array.isArray(lesson.tasks) ? lesson.tasks.length : 0
    lessonTotalTasks.value[lesson.id] = total
    if (!total) return
    try {
      const res = await fetch(`/api/lessons/${lesson.id}/completed-count?userId=${uid}`)
      if (!res.ok) throw new Error('Lesson progress request failed')
      const data = await res.json()
      const completed = data.count || 0
      lessonCompletedTasks.value[lesson.id] = completed
      lessonProgress.value[lesson.id] = Math.round((completed / total) * 100)
    } catch (error) {
      console.error('Ошибка загрузки прогресса урока:', error)
    }
  }))
}

async function returnToRoute() {
  closeHint()
  completion.value = null
  studying.value = false
  voiceLesson.value = null
  await nextTick()
  if (viewedModuleId.value !== null) scrollToModule(viewedModuleId.value)
  else routeHeading.value?.focus()
}

const selectLesson = async (lesson, index) => {
  if (!isLessonAccessible(index)) {
    showError(`Сначала пройдите предыдущий урок (нужно набрать ${lessonsView.value[index - 1]?.passingPercent}%)`)
    return
  }
  
  if (savingAnswer.value) return
  completion.value = null
  if (selectedLesson.value?.id !== lesson.id) {
    replayCompleted.value = null
    resetMistake()
    answerFeedback.value = ''
  }
  viewedModuleId.value = lesson.moduleId ?? 0
  pageError.value = ''
  showTheory.value = true
  studying.value = true
  selectedLesson.value = lesson
  selectedLessonIndex.value = index
  await nextTick()
  lessonPanel.value?.scrollIntoView({ block: 'start' })
}

const loadLessons = async () => {
  const uid = currentUserId()
  if (!uid) {
    lessonsView.value = []
    return
  }
  try {
    const [res, moduleResponse] = await Promise.all([
      fetch(`/api/lessons?userId=${uid}`),
      fetch('/api/grammar/modules'),
    ])
    if (!res.ok || !moduleResponse.ok) throw new Error('Lessons request failed')
    const [data, moduleData] = await Promise.all([res.json(), moduleResponse.json()])
    modules.value = moduleData
    lessonsView.value = (Array.isArray(data) ? data : []).sort((a, b) =>
      (a.moduleId ?? Infinity) - (b.moduleId ?? Infinity) || a.id - b.id)
    if (selectedLesson.value) selectedLessonIndex.value = lessonIndexes.value.get(selectedLesson.value.id) ?? -1
    
    await loadAllLessonsProgress()

    if (props.resumeId && !selectedLesson.value) {
      const index = lessonIndexes.value.get(props.resumeId)
      if (isLessonAccessible(index)) await selectLesson(lessonsView.value[index], index)
    }
  } catch (e) {
    console.error('Ошибка загрузки уроков:', e)
    showError('Не удалось загрузить уроки')
  }
}

const loadTasks = async (lessonId, signal) => {
  console.log('Загрузка заданий для урока:', lessonId)
  try {
    const res = await fetch(`/api/lessons/${lessonId}/tasks`, { signal })
    if (!res.ok) throw new Error('Lesson tasks request failed')
    const data = await res.json()
    if (signal?.aborted) return
    tasksList = Array.isArray(data) ? data : []

    lessonTotalTasks.value[lessonId] = tasksList.length
    console.log(`Урок ${lessonId}: всего заданий ${tasksList.length}`)
    
    currentTaskIndex = lessonCompletedTasks.value[lessonId] || 0
    
    if (tasksList.length > 0 && currentTaskIndex < tasksList.length) {
      loadCurrentTask()
    } else if (tasksList.length > 0) {
      textToTranslate.value = 'Урок пройден! Отличная работа!'
      finalAnswerButtons.value = []
      initialAnswerButtons.value = []
    } else {
      textToTranslate.value = 'Нет заданий в этом уроке'
    }
  } catch (e) {
    if (signal?.aborted) return
    tasksError.value = true
    console.error('Ошибка загрузки заданий:', e)
    tasksList = []
    lessonTotalTasks.value[lessonId] = 0
  }
}

const loadCurrentTask = () => {
  resetMistake()
  gapType.value = null
  typedAnswer.value = ''

  if (tasksList.length === 0 || currentTaskIndex >= tasksList.length) {
    textToTranslate.value = 'Урок пройден!'
    finalAnswerButtons.value = []
    initialAnswerButtons.value = []
    return
  }
  
  currentTask = tasksList[currentTaskIndex]
  if (currentTask.gapAnswer && gapInstructions[currentTask.exerciseType]) {
    gapType.value = currentTask.exerciseType
    gapTranslation.value = currentTask.russianSentence
    textToTranslate.value = currentTask.gapPrompt
    correctAnswer = currentTask.gapAnswer
    finalAnswerButtons.value = []
    initialAnswerButtons.value = []
    return
  }


  let mode = modeLearningTasks.value
  if (mode === 2) {
    mode = Math.random() < 0.5 ? 0 : 1  // 50/50 для комбинированного режима
  }
  
  let sourceText = ''
  let targetText = ''

  if (mode === 0) {
    sourceText = currentTask.englishSentence || ''
    targetText = currentTask.russianSentence || ''
  } else {
    sourceText = currentTask.russianSentence || ''
    targetText = currentTask.englishSentence || ''
  }
  
  textToTranslate.value = sourceText
  correctAnswer = targetText

  const words = correctAnswer.split(/\s+/).filter(w => w.length > 0)
  const shuffled = [...words].sort(() => Math.random() - 0.5)
  
  initialAnswerButtons.value = shuffled.map(w => ({ content: w }))
  finalAnswerButtons.value = []
  
  console.log(`Режим: ${mode === 0 ? 'Английский → Русский' : 'Русский → Английский'}`)
  console.log('Переводим:', sourceText)
  console.log('Правильный ответ:', correctAnswer)
}

const { speak } = useBearSpeech({ onError: showError })
const listenText = () => speak(gapType.value ? textToTranslate.value.replace('___', '…') : textToTranslate.value)

const unlockNextLessonIfNeeded = async () => {
  const uid = currentUserId()
  const currentLessonId = selectedLesson.value?.id
  if (!uid || !currentLessonId) return
  if (!isPassingReached.value) return
  if (lessonUnlockNotified.value[currentLessonId]) return

  try {
    const nextRes = await fetch(`/api/lessons/next-after/${currentLessonId}`)
    if (!nextRes.ok) return
    const nextLesson = await nextRes.json()
    if (!nextLesson?.id) return

    await fetch(`/api/auth/user/${uid}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idEnableLesson: nextLesson.id })
    })

    lessonUnlockNotified.value[currentLessonId] = true
  } catch (error) {
    console.error('Ошибка разблокировки следующего урока:', error)
  }
}

const submitAnswer = (btn) => {
  finalAnswerButtons.value.push(btn)
  const index = initialAnswerButtons.value.findIndex(b => b.content === btn.content)
  if (index !== -1) initialAnswerButtons.value.splice(index, 1)
}

const refuseAnswer = (btn) => {
  initialAnswerButtons.value.push(btn)
  const index = finalAnswerButtons.value.findIndex(b => b.content === btn.content)
  if (index !== -1) finalAnswerButtons.value.splice(index, 1)
}

function restartLesson() {
  if (savingAnswer.value || !tasksList.length) return
  completion.value = null
  replayCompleted.value = 0
  currentTaskIndex = 0
  answerFeedback.value = ''
  pageError.value = ''
  loadCurrentTask()
  showTheory.value = false
}

const normalizeAnswer = value => value.trim().replace(/\s+/g, ' ').replace(/[’‘]/g, "'").toLowerCase()

const checkAnswer = async () => {
  if (savingAnswer.value || !currentTask) return
  if (isLessonCompleted.value) {
    return
  }
  
  const userAnswer = gapType.value ? typedAnswer.value.trim() : finalAnswerButtons.value.map(b => b.content).join(' ')
  if (!userAnswer) return
  resetMistake()
  pageError.value = ''
  answerFeedback.value = ''
  feedbackCount.value++

  if (normalizeAnswer(userAnswer) === normalizeAnswer(correctAnswer)) {
    if (replayCompleted.value !== null) {
      currentTaskIndex++
      replayCompleted.value = currentTaskIndex
      if (isLessonCompleted.value) completion.value = { replay: true }
      loadCurrentTask()
      answerFeedback.value = 'correct'
      return
    }
    savingAnswer.value = true
    try {
      const uid = currentUserId()
      if (!uid) {
        showError('Пользователь не авторизован')
        return
      }
      
      const progressResponse = await fetch('/api/grammar/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: parseInt(uid), taskId: currentTask.id })
      })
      
      if (!progressResponse.ok) {
        const failure = await progressResponse.json().catch(() => ({}))
        showError(failure.message || 'Ошибка сохранения прогресса')
        return
      }

      const progress = await progressResponse.json()
      if (!progress.already) await fetch('/api/statistics/increment-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: parseInt(uid) })
      }).catch(() => {})

      emit('rewards-updated')

      currentTaskIndex++
      lessonCompletedTasks.value[selectedLesson.value.id] = currentTaskIndex
      
      const newPercent = Math.round((currentTaskIndex / tasksList.length) * 100)
      lessonProgress.value[selectedLesson.value.id] = newPercent
      
      if (currentTaskIndex < tasksList.length) {
        const justReachedPassing = newPercent >= currentLessonPassing.value && !lessonUnlockNotified.value[selectedLesson.value.id]
        if (justReachedPassing) {
          await unlockNextLessonIfNeeded()
          await loadAllLessonsProgress()
        }
        loadCurrentTask()
      } else {
        gapType.value = null
        completion.value = { diamonds: progress.diamonds ?? 0, moduleDiamonds: progress.moduleDiamonds, replay: progress.already }
        finalAnswerButtons.value = []
        initialAnswerButtons.value = []

        if (newPercent >= currentLessonPassing.value) {
          await unlockNextLessonIfNeeded()
          await loadLessons()
        }
        await loadAllLessonsProgress()
      }
      answerFeedback.value = 'correct'
    } catch (error) {
      console.error('Ошибка сохранения прогресса:', error)
      showError('Ошибка сохранения прогресса')
    } finally {
      savingAnswer.value = false
    }
  } else {
    answerFeedback.value = 'wrong'
    if (replayCompleted.value === null && currentUserId()) {
      savingAnswer.value = true
      try {
        const response = await fetch('/api/grammar/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: Number(currentUserId()), taskId: currentTask.id, incorrect: true }),
        })
        if (!response.ok) showError('Не удалось сохранить попытку.')
      } catch {
        showError('Не удалось сохранить попытку.')
      } finally {
        savingAnswer.value = false
      }
    }
    mistake.value = {
      lesson: currentLessonName.value.slice(0, 180),
      theory: theory.value.slice(0, 2000),
      question: textToTranslate.value.slice(0, 1000),
      attempt: (gapType.value ? textToTranslate.value.replace('___', () => userAnswer) : userAnswer).slice(0, 1000),
      expected: (gapType.value ? currentTask.englishSentence : correctAnswer).slice(0, 1000),
    }
  }
}

const syncLessonView = async (signal) => {
  const lesson = selectedLesson.value
  if (!lesson) {
    theory.value = ''
    textToTranslate.value = ''
    tasksList = []
    return
  }
  
  theory.value = lesson.theory || ''
  tasksLoading.value = true
  tasksError.value = false
  await loadUserSettings()
  if (signal?.aborted) return
  await loadTasks(lesson.id, signal)
  if (!signal?.aborted) tasksLoading.value = false
}

onMounted(async () => {
  try {
    const response = await fetch('/api/voice/lessons')
    if (response.ok) voiceLessons.value = await response.json()
  } catch (error) {
    console.error('Ошибка загрузки голосовых уроков:', error)
  }
})

onMounted(async () => {
  await loadLessons()
})

let lessonRequest
watch(selectedLesson, (lesson, previous, onCleanup) => {
  const request = new AbortController()
  lessonRequest = request
  onCleanup(() => request.abort())
  if (lesson) emit('practice-opened', { id: lesson.id, title: lesson.name })
  void syncLessonView(request.signal)
})
</script>

<style scoped>
.lesson-completion {
  box-sizing: border-box;
  width: min(400px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  margin: auto;
  padding: clamp(20px, 5vw, 32px);
  border: 0;
  border-radius: 24px;
  background: white;
  color: var(--text);
  text-align: center;
  box-shadow: 0 20px 60px rgb(0 0 0 / 28%);
}
.lesson-completion::backdrop { background: rgb(0 0 0 / 45%); }
.lesson-completion h3 { margin: 12px 0; font-size: 24px; }
.lesson-completion p { margin: 8px 0; }
.lesson-completion-actions { display: grid; justify-items: center; gap: 12px; margin-top: 24px; }
.lesson-completion-actions .btn-save { width: 100%; }


.grammar-container {
  padding: 0;
  background: transparent;
  min-height: auto;
}

.grammar-layout {
  display: flex;
  gap: 24px;
  margin-bottom: 32px;
}

/* Левая колонка - Теория и статистика */
.theory-column {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.theory-card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.theory-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--active);
}

.theory-header h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
  margin: 0;
}

.progress-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--accent);
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
}

.theory-content {
  color: var(--text);
  line-height: 1.6;
  font-size: 15px;
  max-height: 300px;
  overflow-y: auto;
}

.stats-card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.stat-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
}

.stat-label {
  color: var(--muted-text);
}

.stat-value {
  font-weight: 600;
  color: var(--text);
}

.progress-bar-container {
  height: 8px;
  background: #e0e0e0;
  border-radius: 4px;
  overflow: hidden;
  margin: 16px 0 12px;
}

.progress-bar {
  height: 100%;
  background: var(--active);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.locked-message {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  background: #fff3e0;
  border-radius: 12px;
  font-size: 12px;
  color: #ff9800;
  margin-top: 12px;
}

/* Правая колонка - Игра */
.game-column {
  width: 100%;
}

.game-card {
  background: white;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.game-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--active);
}

.game-header h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.task-counter {
  font-size: 13px;
  color: var(--muted-text);
}

.sentence-section {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 16px;
  margin-bottom: 24px;
}

.audio-btn {
  width: 44px;
  height: 44px;
  border-radius: 22px;
  border: none;
  background: var(--accent);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.audio-btn:active {
  background: var(--accent-press);
  transform: scale(0.95);
}

.sentence-text {
  flex: 1;
  font-size: 18px;
  font-weight: 500;
  color: var(--text);
  line-height: 1.4;
}

.answer-section {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 24px;
}

.answer-area {
  background: #f8f9fa;
  border-radius: 16px;
  padding: 16px;
}

.area-label {
  font-size: 13px;
  color: var(--muted-text);
  margin-bottom: 12px;
}

.words-container {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  min-height: 70px;
}

.word-btn {
  padding: 8px 16px;
  border: 1px solid var(--outline);
  border-radius: 24px;
  background: white;
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.word-btn:hover {
  background: var(--item-hover);
}

.word-btn:active {
  background: var(--active);
  color: white;
  border-color: transparent;
}

.word-btn.answer {
  background: white;
  border-color: var(--field-border);
  color: var(--active);
}

.word-btn.answer:active {
  background: var(--active);
  color: white;
}

.btn-check-answer {
  width: 100%;
  padding: 14px;
  background: var(--accent);
  border: none;
  border-radius: 40px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-check-answer:hover:not(:disabled) {
  filter: brightness(0.97);
}

.btn-check-answer:active:not(:disabled) {
  transform: translateY(1px);
}

.btn-check-answer:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Список уроков */
.lessons-section {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.lessons-section h4 {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

.lessons-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.lesson-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #f8f9fa;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
  min-width: 200px;
}

.lesson-card:hover:not(.locked) {
  background: var(--item-hover);
  transform: translateY(-2px);
}

.lesson-card.active {
  border-color: var(--field-border);
  background: white;
}

.lesson-card.locked {
  opacity: 0.6;
  cursor: not-allowed;
  filter: blur(0.5px);
}

.lesson-card.completed {
  background: #e8f5e9;
}

.lesson-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lesson-number {
  width: 28px;
  height: 28px;
  background: var(--accent);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
}

.lesson-info {
  flex: 1;
}

.lesson-name {
  font-weight: 500;
  font-size: 14px;
  display: block;
}

.lesson-meta {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: var(--muted-text);
  margin-top: 4px;
}

.lesson-passing {
  color: #ff9800;
}

.lesson-completed {
  color: #4caf50;
}

.lesson-status {
  width: 24px;
  display: flex;
  justify-content: center;
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #ff9800;
  border-radius: 4px;
}
.lessons-section { margin: 0 0 18px; padding: 16px 18px; border: 1px solid var(--border); box-shadow: none; }
.lessons-section h3 { margin: 0 0 12px; }
.lesson-card.active { background: #fce3f0; }
.grammar-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); align-items: start; gap: 16px; }
.game-column { grid-column: 1; grid-row: 1; min-width: 0; }
.theory-column { grid-column: 2; grid-row: 1; min-width: 0; gap: 14px; }
.sentence-section { display: flex; gap: 12px; align-items: center; }
.grammar-empty { color: var(--muted-text); }
@media (max-width: 790px) {
  .grammar-layout { grid-template-columns: minmax(0, 1fr); }
  .theory-column, .game-column { grid-column: auto; grid-row: auto; }
  .game-column { order: 0; }
  .theory-column { order: 1; }
}
.grammar-layout { display: block; }
.grammar-layout .theory-card { padding: clamp(18px, 3vw, 38px); }
.theory-header { align-items: center; }
.theory-header h3 { font-size: clamp(22px, 3vw, 34px); }
.theory-book { width: 68px; }
.theory-content { max-height: none; white-space: pre-wrap; font-size: 1.125rem; max-width: 74ch; margin-bottom: 24px; }
.lesson-step { margin: 0 0 6px; color: var(--muted-text); }
.game-header { flex-wrap: wrap; }
.theory-link { display: inline-flex; align-items: center; gap: 8px; }
.theory-link img { width: 22px; }
.lesson-progress { display: grid; gap: 6px; margin-top: 16px; color: var(--muted-text); }
.lesson-progress progress { width: 100%; }

#app .paper-shell .student-content > .grammar-map-page {
  padding: clamp(12px, 1.4vw, 22px) 0 0;
}
.grammar-map-page > .page-header { margin: 0 clamp(16px, 4vw, 72px) 8px; }
.grammar-route-toolbar {
  position: sticky;
  top: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding: 6px clamp(16px, 4vw, 72px) 12px;
  background: var(--app-bg);
}
.grammar-route-toolbar h3 { margin: 0; }
.trail-node--current { outline: 2px solid #e8f3ad; outline-offset: 3px; }
.grammar-trail { margin: 0; list-style: none; }
.trail-stop { position: relative; }
.trail-node {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 12px 8px;
  color: #fff9e9;
  background: var(--terrain-panel);
  border: 1px solid #ecedd652;
  backdrop-filter: blur(7px);
  border-radius: 22px;
  font: inherit;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.trail-node:disabled { background: var(--terrain-locked); color: #eee8d6; cursor: default; }
.trail-node:enabled:is(:hover, :focus-visible), .trail-node[aria-current="step"] { background: var(--terrain-active); border-color: #e8dfbfa8; }
.trail-location, .trail-state { font-size: .86rem; }
.trail-number { display: grid; place-items: center; width: 2.45rem; height: 2.45rem; border-radius: 50%; background: #ecebdc30; font-weight: 850; }
.trail-node[aria-current="step"] .trail-number { background: var(--accent); color: var(--text); }
.grammar-layout { scroll-margin-block: 20px; }
.gap-translation { margin: 8px 0 0; color: var(--muted-text); }
.gap-answer { display: grid; gap: 8px; max-width: 420px; margin-bottom: 18px; }
.grammar-back { margin-bottom: 14px; }
.grammar-result-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 22px; }
.grammar-result-row .btn-check-answer { width: auto; margin: 0; }
.grammar-result { display: inline-flex; align-items: center; gap: 8px; font-weight: 650; }
.grammar-error { color: #9c1756; }
.grammar-layout .theory-header, .grammar-layout .game-header { border-radius: 14px; padding: 14px; background: linear-gradient(90deg, #fcf8edf7 32%, #fcf8edc2), var(--landscape, none) center / cover; }

.grammar-mistake { margin-top: 18px; }
.grammar-bear-panel { display: flex; align-items: flex-end; justify-content: flex-end; gap: 12px; margin-top: 12px; overflow: hidden; }
.grammar-bear-bubble { background: #fce3f0; border-radius: 16px 16px 4px 16px; padding: 12px 16px; max-width: min(100%, 540px); overflow-wrap: anywhere; }
.grammar-bear-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.grammar-example { font-weight: 700; }
.grammar-hint-bear { margin-right: -16px; transform: rotate(-12deg); }
.bear-peek-enter-active, .bear-peek-leave-active { transition: transform 230ms ease, opacity 230ms ease; }
.bear-peek-enter-from, .bear-peek-leave-to { transform: translateX(28px); opacity: 0; }

@media (prefers-reduced-motion: reduce) { .bear-peek-enter-active, .bear-peek-leave-active { transition: none; } }

.route-landscape {
  --terrain-panel: rgb(40 61 39 / 80%);
  --terrain-locked: rgb(51 55 42 / 79%);
  --terrain-active: rgb(32 58 33 / 93%);
  position: relative;
  isolation: isolate;
  min-height: 580px;
  padding: clamp(18px, 3vw, 45px);
  scroll-margin-top: 12px;
}
.route-landscape:is([data-landscape="reka.jpeg"], [data-landscape="ozero.jpg"], [data-landscape="ostrov.jpg"], [data-landscape="arctic.avif"], [data-landscape="ledyanaya_peshera.avif"]) {
  --terrain-panel: rgb(36 62 70 / 80%);
  --terrain-locked: rgb(50 63 65 / 79%);
  --terrain-active: rgb(31 56 65 / 93%);
}
.route-landscape:is([data-landscape="pystynya.avif"], [data-landscape="gora.avif"], [data-landscape="savanna.avif"], [data-landscape="cherrywood.avif"]) {
  --terrain-panel: rgb(78 57 41 / 80%);
  --terrain-locked: rgb(67 56 46 / 79%);
  --terrain-active: rgb(75 51 35 / 93%);
}
.route-landscape::before,
.route-landscape + .route-landscape::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(#1e241569, #1e241527), var(--landscape, none) center / cover, #586645;
}
.route-landscape + .route-landscape {
  margin-top: -46px;
  padding-top: calc(46px + clamp(18px, 3vw, 45px));
}
.route-landscape + .route-landscape::before {
  mask-image: linear-gradient(transparent, #000 46px);
}
.route-landscape + .route-landscape::after {
  filter: blur(7px);
  mask-image: linear-gradient(transparent, #0008 22px, transparent 70px);
}
.route-landscape h3 { width: fit-content; padding: 8px 16px; border-radius: 12px; background: var(--terrain-panel); color: #fff9e9; backdrop-filter: blur(7px); }
.route-landscape .grammar-trail {
  display: grid;
  grid-auto-flow: row;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  overflow: visible;
  gap: 42px;
  padding: 20px 0 35px;
  background: none;
}
.route-landscape .trail-stop { width: min(220px, 74%); }
.route-landscape .trail-stop:nth-child(odd) { transform: translateX(-12%); }
.route-landscape .trail-stop:nth-child(even) { transform: translateX(12%); }
.route-landscape .trail-stop:not(:last-child)::after {
  content: '';
  position: absolute;
  pointer-events: none;
  width: 0;
  height: 42px;
  top: 100%;
  right: 50%;
  border: 0;
  border-right: 3px dashed #fff9db;
  transform-origin: top;
  transform: rotate(-24deg);
}
.route-landscape .trail-stop:nth-child(even)::after { transform: rotate(24deg); }
</style>