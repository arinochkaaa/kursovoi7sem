<template>
  <div class="admin-voice-container shared-dictionaries">
    <div class="page-header dictionary-heading">
      <h2>Словари</h2>
      <BearPeek class="dictionary-bear" />
    </div>

    <section class="lookup-toolbar dictionary-toolbar student-filters">
      <label class="student-field" :class="{ 'dictionary-selected': selectedDictionary }">
        Словарь
        <select v-model="selectedDictionary" :disabled="!dictionaries.length">
          <option :value="null" disabled>Выберите словарь</option>
          <option v-for="dict in dictionaries" :key="dict.id" :value="dict">{{ dict.name }}</option>
        </select>
      </label>
      <label class="student-field">
        Поиск слов
        <input v-model="wordSearch" type="search" placeholder="Слово, перевод или описание" :disabled="!selectedDictionary" />
      </label>
      <button v-if="selectedDictionary" type="button" class="btn-accent dict-flashcards"
        :disabled="!words.length" @click="emit('open-cards', selectedDictionary.id)">Карточки →</button>
    </section>

    <section v-if="selectedDictionary" class="lookup-table-panel">
      <div class="lookup-table-head">
        <h3 class="admin-section-heading">{{ selectedDictionary.name }}</h3>
        <p class="lookup-sub">Выучено <span class="kit-number">{{ learnedCount }} из {{ words.length }}</span> слов</p>
        <p v-if="dictionaryReward" class="lookup-sub" role="status">
          <DiamondIcon /> {{ dictionaryReward.diamonds ? 'Вы заработали' : 'Награда получена' }} · {{ dictionaryReward.earned }} {{ dictionaryReward.earned === 1 ? 'алмаз' : 'алмазов' }}
        </p>
        <progress class="lookup-progress" :value="learnedCount" :max="words.length || 1" aria-label="Прогресс словаря"></progress>
      </div>
      <div class="lookup-scroll dictionary-table-shell">
        <table class="lookup-table dictionary-table">
          <thead>
            <tr>
              <th>Английский</th>
              <th>Транскрипция</th>
              <th>Русский</th>
              <th>Описание</th>
              <th class="col-narrow">Верно подряд</th>
              <th class="col-narrow">Выучено</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="word in filteredWords" :key="word.id">
              <td>{{ word.english }}</td>
              <td>{{ word.transcription }}</td>
              <td>{{ word.russian }}</td>
              <td>{{ word.description }}</td>
              <td class="center kit-number">{{ word.streak }}</td>
              <td class="center">
                <AnswerMark :correct="word.isLearned" :label="word.isLearned ? 'Выучено' : 'Не выучено'" />
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="selectedDictionary && !words.length" class="lookup-empty">В словаре пока нет слов.</p>
        <p v-else-if="!filteredWords.length" class="lookup-empty">Слова по этому запросу не найдены.</p>
      </div>
    </section>

    <details v-if="dictionaries.length" class="lookup-actions voice-panel">
      <summary class="admin-section-heading">Сброс прогресса</summary>
      <div class="lookup-btn-row">
        <button type="button" @click="confirmClearDictionary" class="btn-cancel" :disabled="!selectedDictionary">Сбросить выбранный словарь</button>
        <button type="button" @click="clearAllDictionariesSuccess" class="btn-cancel">Сбросить все словари</button>
      </div>
    </details>
    <p v-if="!dictionaries.length" class="lookup-empty">Словарей пока нет.</p>

    <ErrorWindow ref="errorModal" />
    <ConfirmWindow ref="confirmModal" />
  </div>
</template>

<script setup>
import BearPeek from '../BearPeek.vue'
import AnswerMark from '../AnswerMark.vue'
import DiamondIcon from '../DiamondIcon.vue'
import { computed, ref, watch, onMounted } from 'vue'
import ErrorWindow from '../windows/ErrorWindow.vue'
import ConfirmWindow from '../windows/ConfirmWindow.vue'

// -прогресс по словам
const errorModal = ref(null)
const confirmModal = ref(null)
const showError = (msg) => errorModal.value?.open(msg)
const showSuccess = (msg) => errorModal.value?.open(msg, { title: 'Успех', type: 'success' })

const words = ref([])
const dictionaries = ref([])
const wordSearch = ref('')
const props = defineProps({ selectedId: Number })
const emit = defineEmits(['update:selectedId', 'open-cards', 'rewards-updated'])
const selectedDictionary = ref(null)
const repeatNeeded = ref(5)
const dictionaryReward = ref(null)

const currentUserId = () => localStorage.getItem('currentUserId')

const learnedCount = computed(() => words.value.filter(word => word.isLearned).length)
const filteredWords = computed(() => {
  const query = wordSearch.value.trim().toLowerCase()
  return query ? words.value.filter(word =>
    [word.english, word.russian, word.transcription, word.description]
      .some(value => value?.toLowerCase().includes(query)),
  ) : words.value
})

const loadSettings = async (uid) => {
  try {
    const res = await fetch(`/api/auth/user/${uid}/settings`)
    const data = await res.json()
    if (data.success && data.settings) {
      repeatNeeded.value = data.settings.countRepeatWordForLearned ?? 5
    }
  } catch {
    repeatNeeded.value = 5
  }
}

const loadDictionaries = async () => {
  const uid = currentUserId()
  if (!uid) return
  try {
    const res = await fetch(`/api/dictionaries?userId=${uid}`)
    dictionaries.value = await res.json()
  } catch {
    showError('Не удалось загрузить словари')
  }
}

const loadWordsAndProgress = async () => {
  const dict = selectedDictionary.value
  const uid = currentUserId()
  if (!dict || !uid) {
    words.value = []
    return
  }
  try {
    const [wRes, pRes] = await Promise.all([
      fetch(`/api/dictionaries/${dict.id}/words`),
      fetch(`/api/lexicon/progress/${uid}/${dict.id}`)
    ])
    const rawWords = await wRes.json()
    const progress = await pRes.json()
    if (selectedDictionary.value?.id !== dict.id) return
    const pmap = {}
    for (const p of progress) pmap[p.wordId] = p
    words.value = rawWords.map(w => {
      const streak = pmap[w.id]?.progressCount ?? 0
      return {
      id: w.id,
      english: w.englishSpelling,
      transcription: w.transcription || '',
      russian: w.russianSpelling,
      description: w.description || '',
      streak,
      isLearned: pmap[w.id]?.isLearned ?? streak >= repeatNeeded.value
      }
    })
    if (dict.isPublic) {
      const response = await fetch(`/api/lexicon/dictionaries/${dict.id}/reward`, { method: 'POST' })
      if (!response.ok) throw new Error('Не удалось проверить награду')
      const reward = await response.json()
      if (reward.diamonds) emit('rewards-updated')
      if (selectedDictionary.value?.id === dict.id && reward.earned) dictionaryReward.value = reward
    }
  } catch {
    showError('Ошибка загрузки слов')
  }
}

const confirmClearDictionary = async () => {
  if (!selectedDictionary.value) return
  const confirmed = await confirmModal.value?.confirm('Сбросить прогресс выбранного словаря?', { title: 'Подтверждение' })
  if (confirmed) await clearDictionarySuccess()
}

const clearDictionarySuccess = async () => {
  const dict = selectedDictionary.value
  const uid = currentUserId()
  if (!dict || !uid) {
    showError('Выберите словарь')
    return
  }
  try {
    const res = await fetch('/api/lexicon/clear-dictionary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: parseInt(uid), dictionaryId: dict.id })
    })
    const data = await res.json()
    if (data.success) {
      await loadWordsAndProgress()
      showSuccess('Прогресс словаря сброшен')
    } else {
      showError('Ошибка сброса')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const clearAllDictionariesSuccess = async () => {
  const uid = currentUserId()
  if (!uid) {
    showError('Войдите в систему')
    return
  }
  const ok = await confirmModal.value?.confirm('Сбросить прогресс по всем словарям?', { title: 'Подтверждение' })
  if (!ok) return
  try {
    const res = await fetch('/api/lexicon/clear-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: parseInt(uid) })
    })
    const data = await res.json()
    if (data.success) {
      await loadWordsAndProgress()
      showSuccess('Прогресс всех словарей сброшен')
    } else {
      showError('Ошибка сброса')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

watch(selectedDictionary, dictionary => emit('update:selectedId', dictionary?.id || null))

watch(selectedDictionary, () => {
  wordSearch.value = ''
  words.value = []
  dictionaryReward.value = null
  void loadWordsAndProgress()
})
onMounted(async () => {
  const uid = currentUserId()
  if (!uid) return
  await loadSettings(uid)
  await loadDictionaries()
  selectedDictionary.value = dictionaries.value.find(item => item.id === props.selectedId) || dictionaries.value[0] || null
})
</script>

<style scoped>
.lookup-toolbar { padding: 16px; }
.lookup-progress { display: block; max-width: 260px; width: 100%; margin-top: 10px; accent-color: var(--accent-press); }
.lookup-actions summary { cursor: pointer; margin-bottom: 12px; }
.lookup-table-head {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--active);
}

.lookup-sub {
  margin: 8px 0 0;
  font-size: 0.95rem;
  color: var(--text);
}

.lookup-sub.muted {
  color: var(--muted-text);
}

.lookup-scroll {
  overflow: auto;
  max-height: min(65vh, 620px);
  border-radius: 14px;
  border: 1px solid #ececee;
}

.lookup-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 1rem;
}

.lookup-table th {
  text-align: left;
  padding: 14px 16px;
  background: var(--accent-disabled, #e3f7b0);
  font-weight: 700;
  position: sticky;
  top: 0;
  z-index: 1;
  border-bottom: 2px solid #e0e0e4;
  color: var(--text);
}

.lookup-table td {
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f2;
  color: #333;
  vertical-align: top;
}

.lookup-table tr:hover td {
  background: #f9fafb;
}

.lookup-table .center {
  text-align: center;
}

.col-narrow {
  width: 120px;
}

.lookup-empty {
  padding: 28px;
  text-align: center;
  color: var(--muted-text);
  margin: 0;
}

.lookup-empty--small {
  padding: 12px 0 0;
  font-size: 13px;
}

.lookup-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.lookup-btn-row .btn-save,
.lookup-btn-row .btn-cancel {
  flex: 1;
  min-width: 200px;
}
</style>