<template>
  <div class="admin-voice-container">
    <div class="lex-layout">
      <div class="lex-picker">
        <div class="page-header page-header--simple"><h2>Лексика</h2></div>
        <label class="student-field lex-dictionary">
          Словарь
          <select v-model="selectedDictionary" :disabled="!dictionaries.length">
            <option :value="null" disabled>Выберите словарь</option>
            <option v-for="dict in dictionaries" :key="dict.id" :value="dict">{{ dict.name }}</option>
          </select>
        </label>
      </div>
      <p v-if="dictionaryStatus" class="lex-hint" role="status">{{ dictionaryStatus }}</p>

      <nav class="exercise-tabs" aria-label="Способы тренировки">
        <button v-for="mode in exerciseModes" :key="mode.id" type="button"
          :disabled="!dictionaryWords.length" :aria-pressed="exerciseMode === mode.id" @click="exerciseMode = mode.id">
          <strong>{{ mode.label }}</strong>
        </button>
      </nav>
      <div v-if="dictionaryWords.length" class="lex-modes">
        <VocabularyCards v-if="exerciseMode === 'cards'" :key="selectedDictionary.id"
          :words="dictionaryWords" @speak="speak" @correct="saveWordSuccess" />

        <LexiconExercise v-else-if="exerciseMode === 'translation'" title="Перевод слова" instruction="Введите перевод"
          progress-label="Слов переведено" :value="translatedWords.length" :total="dictionaryWords.length">
          <div class="lex-card-inner">
            <div class="lex-word-row">
              <button type="button" @click="listenSingleWord" class="student-audio" aria-label="Озвучить" :disabled="!singleWordToTranslate">
                <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-volume.png" alt="" />
              </button>
              <span class="lex-word-xl">{{ singleWordToTranslate }}</span>
            </div>
            <p class="lex-desc">{{ singleWordDescription }}</p>
            <input
              v-model="singleWordAnswer"
              type="text"
              placeholder="Введите перевод и нажмите Enter"
              class="lex-input-xl"
              @keyup.enter="checkAnswerSingleWord"
            />
            <div class="lex-single-actions">
              <button type="button" @click="checkAnswerSingleWord" class="btn-save">Проверить</button>
              <button type="button" @click="skipSingleWord" class="btn-cancel">Пропустить</button>
            </div>
          </div>
        </LexiconExercise>

        <LexiconExercise v-else-if="exerciseMode === 'options'" title="Выбор перевода" instruction="Выберите один вариант"
          progress-label="Переводов выбрано верно" :value="chosenWords.length" :total="dictionaryWords.length">
          <div class="lex-card-inner">
            <div class="lex-multi-head">
              <button type="button" @click="listenMultipleWord" class="student-audio" aria-label="Озвучить" :disabled="!multipleWordToTranslate">
                <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-volume.png" alt="" />
              </button>
              <div class="lex-multi-text">
                <span class="lex-word-lg">{{ multipleWordToTranslate }}</span>
                <span class="lex-desc">{{ multipleWordDescription }}</span>
              </div>
            </div>
            <div class="lex-options">
              <button
                v-for="(opt, idx) in multipleWordAnswers"
                :key="idx"
                type="button"
                @click="checkAnswerMultipleWord(opt)"
                class="lex-option"
              >
                {{ opt.content }}
              </button>
            </div>
          </div>
        </LexiconExercise>

        <LexiconExercise v-else title="Собери пары" instruction="Выбери слово и его перевод"
          progress-label="Собрано пар" :value="matchedEnglish.length" :total="englishButtons.length">
          <div class="lex-pairs">
            <div v-for="column in pairColumns" :key="column.lang" class="lex-pair-col" :lang="column.lang">
              <div class="lex-pair-label" lang="ru">{{ column.label }}</div>
              <div v-for="word in column.words" :key="word.id" class="lex-pair-tile"
                :class="{ 'is-selected': column.selected?.id === word.id, 'is-matched': column.matched.includes(word.id) }">
                <button type="button" class="lex-pair-btn" :aria-pressed="column.selected?.id === word.id"
                  :disabled="column.matched.includes(word.id)" @click="column.select(word)">
                  {{ word[column.spelling] }}
                  <AnswerMark v-if="column.matched.includes(word.id)" correct label="Пара собрана" />
                </button>
                <button v-if="column.selected?.id === word.id" type="button" class="student-audio lex-pair-audio"
                  aria-label="Озвучить выбранное слово" lang="ru" @click="speak(word[column.spelling])">
                  <img class="ui-icon" src="/resources/free-icon-font-volume.png" alt="" />
                </button>
              </div>
            </div>
          </div>
          <div class="lex-pair-footer" v-if="feedback || pairRoundComplete">
            <p v-if="feedback" class="lex-feedback" role="status">
              <AnswerMark v-if="feedback.correct != null" :key="feedbackVersion" :correct="feedback.correct" celebrate />
              {{ feedback.message }}
            </p>
            <button v-if="pairRoundComplete" type="button" class="btn-save" @click="fillButtonsField">Следующие пары →</button>
          </div>
        </LexiconExercise>
      </div>

      <Teleport to="body">
        <aside v-if="rewardMessage" class="dictionary-reward-notice">
          <p role="status"><DiamondIcon /> {{ rewardMessage }}</p>
          <button type="button" class="btn-outline" aria-label="Закрыть уведомление" @click="rewardMessage = ''">×</button>
        </aside>
      </Teleport>
      <p v-if="feedback && exerciseMode !== 'pairs'" class="lex-feedback" role="status">
        <AnswerMark v-if="feedback.correct != null" :key="feedbackVersion" :correct="feedback.correct" celebrate />
        {{ feedback.message }}
      </p>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onActivated } from 'vue'
import AnswerMark from '../AnswerMark.vue'
import DiamondIcon from '../DiamondIcon.vue'
import LexiconExercise from '../LexiconExercise.vue'
import { useBearSpeech } from '../../utils/bearSpeech.js'
import VocabularyCards from './VocabularyCards.vue'

// -лексикон
const props = defineProps({ resumeId: Number, initialMode: String })
const emit = defineEmits(['practice-opened', 'rewards-updated'])
const feedback = ref(null)
const rewardMessage = ref('')
const feedbackVersion = ref(0)
function showInfo(message, correct = null) {
  feedback.value = { message, correct }
  feedbackVersion.value++
}

const COUNT_MULTIPLE_ANSWERS = 5
const COUNT_ANSWER_BUTTONS = 4

const dictionaries = ref([])
const exerciseMode = ref(props.initialMode || 'translation')
const exerciseModes = [
  { id: 'translation', label: 'Написать перевод' },
  { id: 'options', label: 'Выбрать перевод' },
  { id: 'pairs', label: 'Собрать пары' },
  { id: 'cards', label: 'Карточки' },
]
const selectedDictionary = ref(null)
const dictionaryWords = ref([])
const loadingWords = ref(false)
const loadingDictionaries = ref(true)
const wordsLoadError = ref(false)
const dictionaryStatus = computed(() => {
  if (loadingDictionaries.value) return 'Загружаю словари…'
  if (!dictionaries.value.length) return 'Добавьте словарь в разделе «Словари».'
  if (!selectedDictionary.value) return 'Выберите словарь, чтобы начать.'
  if (loadingWords.value) return 'Загружаю слова…'
  if (wordsLoadError.value) return 'Не удалось загрузить слова. Попробуйте открыть страницу снова.'
  if (!dictionaryWords.value.length) return 'В этом словаре пока нет слов для тренировки.'
  return ''
})
const wordQueue = ref([])
let pairWordQueue = []
const translatedWords = ref([])
const chosenWords = ref([])

const modeLearningWords = ref(1)
const countLearningWordSimultaneously = ref(30)

const singleWordToTranslate = ref('')
const singleWordDescription = ref('')
const singleWordAnswer = ref('')

const multipleWordToTranslate = ref('')
const multipleWordDescription = ref('')
const multipleWordAnswers = ref([])

const englishButtons = ref([])
const russianButtons = ref([])
const matchedEnglish = ref([])
const matchedRussian = ref([])
const pairRoundComplete = computed(() => englishButtons.value.length > 0 && matchedEnglish.value.length === englishButtons.value.length)

let currentSingleWord = null
let currentMultipleWord = null
const currentEnglishButtonWord = ref(null)
const currentRussianButtonWord = ref(null)


const currentUserId = () => localStorage.getItem('currentUserId')

const recordWordTrainingSuccess = uid => fetch('/api/statistics/increment-word', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ userId: parseInt(uid, 10) })
}).catch(() => {})

const loadSettings = async (uid) => {
  if (!uid) {
    uid = currentUserId()
  }
  if (!uid) return
  
  console.log('Загрузка настроек для пользователя:', uid)
  
  try {
    const res = await fetch(`/api/auth/user/${uid}/settings`)
    const data = await res.json()
    console.log('Полученные настройки:', data)
    
    if (data.success && data.settings) {
      modeLearningWords.value = data.settings.modeLearningWords ?? 1
      countLearningWordSimultaneously.value = data.settings.countLearningWordSimultaneously ?? 30
      console.log('Установлены настройки:', {
        modeLearningWords: modeLearningWords.value,
        countLearningWordSimultaneously: countLearningWordSimultaneously.value
      })
    }
  } catch (error) {
    console.error('Ошибка загрузки настроек:', error)
    modeLearningWords.value = 1
    countLearningWordSimultaneously.value = 30
  }
}

const loadDictionaries = async () => {
  const uid = currentUserId()
  if (!uid) {
    dictionaries.value = []
    return
  }
  try {
    const res = await fetch(`/api/dictionaries?userId=${uid}`)
    const data = await res.json()
    dictionaries.value = res.ok && Array.isArray(data) ? data : []
  } catch {
    dictionaries.value = []
  }
}

const makeWordQueue = () => {
  const pool = [...dictionaryWords.value].sort(() => Math.random() - 0.5)
  const cap = Math.min(
    pool.length,
    countLearningWordSimultaneously.value + COUNT_ANSWER_BUTTONS + 1
  )
  return pool.slice(0, Math.max(cap, 0))
}

const rebuildWordQueue = () => {
  wordQueue.value = makeWordQueue()
}

const clearTrainingUi = () => {
  pairWordQueue = []
  translatedWords.value = []
  chosenWords.value = []
  singleWordToTranslate.value = ''
  singleWordDescription.value = ''
  singleWordAnswer.value = ''
  multipleWordToTranslate.value = ''
  multipleWordDescription.value = ''
  multipleWordAnswers.value = []
  englishButtons.value = []
  russianButtons.value = []
  matchedEnglish.value = []
  matchedRussian.value = []
  currentSingleWord = null
  currentMultipleWord = null
  currentEnglishButtonWord.value = null
  currentRussianButtonWord.value = null
}

const fillSingleWordField = () => {
  singleWordAnswer.value = ''
  if (wordQueue.value.length === 0) {
    if (dictionaryWords.value.length > 0) {
      rebuildWordQueue()
    } else {
      singleWordToTranslate.value = ''
      singleWordDescription.value = ''
      currentSingleWord = null
      return
    }
  }
  if (wordQueue.value.length === 0) return

  const randomIndex = Math.floor(Math.random() * wordQueue.value.length)
  const [w] = wordQueue.value.splice(randomIndex, 1)
  currentSingleWord = w
  singleWordDescription.value = w.description || ''

  const mode = modeLearningWords.value
  switch (mode) {
    case 0:
      singleWordToTranslate.value = w.englishSpelling
      break
    case 1:
      singleWordToTranslate.value = w.russianSpelling
      break
    default:
      singleWordToTranslate.value =
        Math.random() < 0.5 ? w.englishSpelling : w.russianSpelling
  }
}

const fillMultipleWordField = () => {
  multipleWordAnswers.value = []
  if (wordQueue.value.length === 0) {
    if (dictionaryWords.value.length > 0) rebuildWordQueue()
    else return
  }
  if (wordQueue.value.length === 0) return

  const randomIndex = Math.floor(Math.random() * wordQueue.value.length)
  const [w] = wordQueue.value.splice(randomIndex, 1)
  currentMultipleWord = w
  multipleWordDescription.value = w.description || ''

  const all = dictionaryWords.value
  const mode =
    modeLearningWords.value === 2 ? Math.floor(Math.random() * 2) : modeLearningWords.value

  if (mode === 0) {
    const others = all
      .filter((x) => x.id !== w.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, COUNT_MULTIPLE_ANSWERS)
    for (const word of others) {
      multipleWordAnswers.value.push({ content: word.russianSpelling })
    }
    const insertIndex = Math.floor(Math.random() * (multipleWordAnswers.value.length + 1))
    multipleWordAnswers.value.splice(insertIndex, 0, { content: w.russianSpelling })
    multipleWordToTranslate.value = w.englishSpelling
  } else {
    const others = all
      .filter((x) => x.id !== w.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, COUNT_MULTIPLE_ANSWERS)
    for (const word of others) {
      multipleWordAnswers.value.push({ content: word.englishSpelling })
    }
    const insertIndex = Math.floor(Math.random() * (multipleWordAnswers.value.length + 1))
    multipleWordAnswers.value.splice(insertIndex, 0, { content: w.englishSpelling })
    multipleWordToTranslate.value = w.russianSpelling
  }
}

const fillButtonsField = () => {
  feedback.value = null
  matchedEnglish.value = []
  matchedRussian.value = []
  currentEnglishButtonWord.value = null
  currentRussianButtonWord.value = null
  englishButtons.value = []
  russianButtons.value = []
  if (!pairWordQueue.length) pairWordQueue = makeWordQueue()
  for (const word of pairWordQueue.splice(0, COUNT_ANSWER_BUTTONS)) {
    englishButtons.value.push(word)
    const insertIndex = Math.floor(Math.random() * (russianButtons.value.length + 1))
    russianButtons.value.splice(insertIndex, 0, word)
  }
}

const { speak } = useBearSpeech({ onError: showInfo })
const listenSingleWord = () => speak(singleWordToTranslate.value)
const listenMultipleWord = () => speak(multipleWordToTranslate.value)
const skipSingleWord = () => {
  if (!currentSingleWord) {
    fillSingleWordField()
    return
  }
  wordQueue.value.push(currentSingleWord)
  fillSingleWordField()
}

const saveWordSuccess = async (wordId) => {
  const uid = currentUserId()
  if (!uid) return
  try {
    const response = await fetch('/api/lexicon/update-progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wordId })
    })
    if (!response.ok) throw new Error('Не удалось сохранить прогресс')
    const result = await response.json()
    if (result.diamonds) {
      const form = new Intl.PluralRules('ru').select(result.diamonds)
      const diamondLabel = { one: 'алмаз', few: 'алмаза', many: 'алмазов', other: 'алмазов' }[form]
      rewardMessage.value = `Вы заработали ${result.diamonds} ${diamondLabel} за изучение словаря: ${result.dictionaries.join(', ')}.`
    }
    await recordWordTrainingSuccess(uid)
    emit('rewards-updated')
  } catch (error) {
    console.error('Ошибка сохранения прогресса', error)
    showInfo('Не удалось сохранить прогресс.', false)
  }
}

const checkAnswerSingleWord = () => {
  if (!currentSingleWord) return
  const ans = (singleWordAnswer.value || '').trim().toLowerCase()
  const ok =
    (currentSingleWord.englishSpelling === singleWordToTranslate.value &&
      currentSingleWord.russianSpelling.toLowerCase() === ans) ||
    currentSingleWord.englishSpelling.toLowerCase() === ans ||
    currentSingleWord.russianSpelling.toLowerCase() === ans

  if (ok) {
    showInfo('Правильно', true)
    if (!translatedWords.value.includes(currentSingleWord.id)) translatedWords.value.push(currentSingleWord.id)
    saveWordSuccess(currentSingleWord.id)
    fillSingleWordField()
  } else {
    wordQueue.value.push(currentSingleWord)
    showInfo(`Неверно. Правильно: ${currentSingleWord.englishSpelling} — ${currentSingleWord.russianSpelling}`, false)
    fillSingleWordField()
  }
}

const checkAnswerMultipleWord = (opt) => {
  if (!currentMultipleWord) return
  const ok =
    (currentMultipleWord.englishSpelling === multipleWordToTranslate.value &&
      currentMultipleWord.russianSpelling === opt.content) ||
    currentMultipleWord.englishSpelling === opt.content

  if (ok) {
    showInfo('Правильно', true)
    if (!chosenWords.value.includes(currentMultipleWord.id)) chosenWords.value.push(currentMultipleWord.id)
    saveWordSuccess(currentMultipleWord.id)
    fillMultipleWordField()
  } else {
    wordQueue.value.push(currentMultipleWord)
    showInfo(`Неверно. Правильно: ${currentMultipleWord.englishSpelling} — ${currentMultipleWord.russianSpelling}`, false)
    fillMultipleWordField()
  }
}

const englishButtonAnswer = (word) => {
  currentEnglishButtonWord.value = word
  if (currentRussianButtonWord.value !== null) {
    checkingAnswerButtons()
  }
}

const russianButtonAnswer = (word) => {
  currentRussianButtonWord.value = word
  if (currentEnglishButtonWord.value !== null) {
    checkingAnswerButtons()
  }
}

const checkingAnswerButtons = () => {
  const en = currentEnglishButtonWord.value
  const ru = currentRussianButtonWord.value
  if (!en || !ru) return
  if (en.russianSpelling === ru.russianSpelling) {
    showInfo('Правильная пара', true)
    void saveWordSuccess(en.id)
    matchedEnglish.value.push(en.id)
    matchedRussian.value.push(ru.id)
    currentEnglishButtonWord.value = null
    currentRussianButtonWord.value = null
    if (pairRoundComplete.value) showInfo('Все пары собраны', true)
  } else {
    showInfo('Пара неверная', false)
  }
}

const pairColumns = computed(() => [
  { lang: 'en', label: 'Английский', words: englishButtons.value, selected: currentEnglishButtonWord.value,
    matched: matchedEnglish.value, spelling: 'englishSpelling', select: englishButtonAnswer },
  { lang: 'ru', label: 'Русский', words: russianButtons.value, selected: currentRussianButtonWord.value,
    matched: matchedRussian.value, spelling: 'russianSpelling', select: russianButtonAnswer },
])

const refreshSettings = async () => {
  const uid = currentUserId()
  if (uid) {
    await loadSettings(uid)
  }
}

watch(exerciseMode, () => { feedback.value = null })

watch(selectedDictionary, async (dict, previous, onCleanup) => {
  feedback.value = null
  const request = new AbortController()
  onCleanup(() => request.abort())
  clearTrainingUi()
  dictionaryWords.value = []
  wordQueue.value = []
  wordsLoadError.value = false
  loadingWords.value = Boolean(dict)
  if (!dict) return
  emit('practice-opened', { id: dict.id, title: dict.name })
  try {
    const response = await fetch(`/api/dictionaries/${dict.id}/words`, { signal: request.signal })
    if (!response.ok) throw new Error('Dictionary request failed')
    const words = await response.json()
    if (request.signal.aborted) return
    dictionaryWords.value = Array.isArray(words) ? words : []
    if (!dictionaryWords.value.length) return
    rebuildWordQueue()
    fillSingleWordField()
    fillMultipleWordField()
    fillButtonsField()
  } catch {
    if (!request.signal.aborted) wordsLoadError.value = true
  } finally {
    if (!request.signal.aborted) loadingWords.value = false
  }
})

onMounted(async () => {
  const uid = currentUserId()
  if (uid) {
    await loadSettings(uid)
  }
  await loadDictionaries()
  selectedDictionary.value = dictionaries.value.find(item => item.id === props.resumeId) || dictionaries.value[0] || null
  loadingDictionaries.value = false
})

onActivated(() => {
  refreshSettings()
})
</script>

<style scoped>
.dictionary-reward-notice {
  position: fixed;
  inset: auto 16px 16px auto;
  z-index: 1100;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: min(390px, calc(100vw - 32px));
  padding: 14px 18px;
  border: 1px solid var(--field-border);
  border-radius: 18px;
  background: #fff8f1;
  color: #282520;
  box-shadow: 0 8px 24px rgb(52 31 19 / 15%);
}
.dictionary-reward-notice p { margin: 0; }

.lex-hint { color: var(--muted-text); margin-top: 8px; }
.lex-card-inner {
  text-align: center;
}

.lex-word-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-bottom: 12px;
}

.lex-audio {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  border: none;
  background: var(--accent);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.2s, filter 0.2s;
}

.lex-audio:hover {
  transform: scale(1.06);
  filter: brightness(0.98);
}

.lex-audio--solo {
  display: flex;
  margin: 0 auto 16px;
}

.lex-word-xl {
  font-size: clamp(1.75rem, 4vw, 2.35rem);
  font-weight: 800;
  color: var(--text);
}

.lex-word-lg {
  font-size: clamp(1.35rem, 3vw, 1.85rem);
  font-weight: 700;
  color: var(--text);
}

.lex-desc {
  font-size: 1rem;
  color: var(--muted-text);
  margin: 0 0 18px;
  min-height: 1.25em;
}

.lex-input-xl {
  width: 100%;
  max-width: 420px;
  margin: 0 auto 16px;
  display: block;
  padding: 16px 18px;
  font-size: 1.1rem;
  text-align: center;
  border-radius: 14px;
  border: 2px solid #e0e0e4;
  box-sizing: border-box;
}

.lex-input-xl:focus {
  outline: none;
  border-color: var(--field-border);
}

.lex-single-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  align-items: center;
  width: 100%;
  max-width: 440px;
  margin: 8px auto 0;
  box-sizing: border-box;
}

.lex-multi-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 18px;
  text-align: left;
}

.lex-multi-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lex-options {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 14px;
}

.lex-option {
  min-height: 56px;
  padding: 14px 16px;
  font-size: 1rem;
  font-weight: 600;
  border-radius: 14px;
  border: 2px solid #dcdce0;
  background: #fafafa;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, color 0.2s;
  color: var(--text);
}

.lex-option:hover {
  border-color: var(--field-border);
  background: #fff;
}

.lex-option:active {
  background: var(--active);
  color: #fff;
  border-color: var(--field-border);
}

.lex-layout { width: min(100%, 1200px); margin-inline: auto; }
.lex-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px 32px;
  margin-bottom: clamp(24px, 3vw, 42px);
}
.lex-picker .page-header { margin: 0; }
.lex-picker .page-header h2 { font-size: clamp(36px, 4vw, 54px); }
.lex-picker .lex-dictionary { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; max-width: 430px; font-size: 1rem; }
.lex-dictionary select { flex: 1; min-width: 0; width: clamp(170px, 25vw, 325px); }
.lex-card-inner { padding: clamp(16px, 3vw, 28px) 0 0; }
.lex-pairs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 4vw, 56px); max-width: 1000px; margin: 34px auto 0; }
.lex-pair-col { display: grid; align-content: start; gap: 12px; min-width: 0; }
.lex-pair-label { font-size: .85rem; font-weight: 750; text-transform: uppercase; letter-spacing: .13em; color: var(--muted-text); margin-bottom: 4px; }
.lex-pair-tile { position: relative; }
#app .lex-pair-tile .lex-pair-btn {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%;
  min-height: 54px; padding: 10px clamp(12px, 2vw, 24px); text-align: left;
  font-size: clamp(15px, 2vw, 26px); font-weight: 700; overflow-wrap: anywhere;
}
#app .lex-pair-tile.is-selected .lex-pair-btn { padding-right: 56px; background: var(--accent); color: var(--text); border-color: var(--outline); }
#app .lex-pair-tile.is-selected .lex-pair-btn::before { content: none; }
#app .lex-pair-tile.is-matched .lex-pair-btn { background: #edf2d6; border-color: #b6c990; color: #485533; }
#app .lex-pair-tile .lex-pair-audio { position: absolute; inset: 50% 9px auto auto; translate: 0 -50%; background: #effacb; }
.lex-pair-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; max-width: 1000px; margin: 16px auto 0; }
.lex-pair-footer .lex-feedback { margin: 0; }
.exercise-tabs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 12px;
  margin: 0 0 20px;
}
.exercise-tabs button {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  min-height: 56px;
  padding: 10px 16px;
  border: 0;
  border-radius: 18px;
  background: #f0e5d5;
  color: var(--text);
  font: inherit;
  text-align: center;
  cursor: pointer;
  transition: background-color 150ms ease;
}
.exercise-tabs button:enabled:not([aria-pressed="true"]):hover { background: #f6dce9; }
.exercise-tabs button:enabled:not([aria-pressed="true"]):active { background: #f2bed8; }
.exercise-tabs button[aria-pressed="true"] { background: transparent; }
.exercise-tabs button strong {
  min-height: 1.65rem;
  line-height: 1.35;
  font-size: 1rem;
}
.exercise-tabs button::before {
  content: '';
  position: absolute;
  inset: 12% 5%;
  z-index: -1;
  pointer-events: none;
  background: var(--accent);
  mask: var(--kit-green-brush) center / 100% 100% no-repeat;
  opacity: 0;
  transition: opacity 150ms ease;
}

.exercise-tabs button:enabled[aria-pressed="true"] strong { font-size: 1.2rem; }
.exercise-tabs button:enabled[aria-pressed="true"]::before { opacity: 1; }
.exercise-tabs button:focus-visible { outline: 2px solid var(--focus-outline); outline-offset: 3px; }
.exercise-tabs button:disabled { opacity: .55; cursor: default; }
.lex-modes { display: block; }
.lex-feedback { display: flex; align-items: center; gap: 8px; margin: 14px 0; }
</style>
