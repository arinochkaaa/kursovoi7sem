<template>
  <div class="admin-voice-container shared-dictionaries">
    <div class="page-header dictionary-heading">
      <h2>{{ personal ? 'Мои словари' : 'Словари' }}</h2>
      <BearPeek class="dictionary-bear" />
    </div>

    <div class="two-columns dict-layout">
      <section class="lessons-list dict-sidebar dictionary-toolbar" aria-label="Словари">
        <label class="student-field" :class="{ 'dictionary-selected': selectedDictionary }">
          Словарь
          <select v-model="selectedDictionary" :disabled="!dictionariesView.length">
            <option :value="null" disabled>Выберите словарь</option>
            <option v-for="dict in dictionariesView" :key="dict.id" :value="dict">{{ dict.name }}</option>
          </select>
        </label>

        <label v-if="selectedDictionary" class="student-field dict-word-search">
          Поиск слов
          <input v-model="wordSearch" type="search" placeholder="Английское слово или перевод" />
        </label>
        <button v-if="selectedDictionary && !managePublic" type="button" class="btn-accent dict-flashcards"
          :disabled="!wordsView.length" @click="emit('open-cards', selectedDictionary.id)">Карточки →</button>
      </section>

      <details v-if="personal || managePublic" class="dictionary-management">
        <summary>Управление словарями</summary>
        <div class="dict-sidebar-form">
          <div class="form-group">
            <label for="dictionary-name">Название словаря</label>
            <input id="dictionary-name" v-model="dictionaryName" type="text" placeholder="Название" class="form-input" />
          </div>
          <div class="form-actions-row dict-dict-actions">
            <button type="button" class="btn-create" @click="addDictionary">Создать</button>
            <div v-if="canEdit" class="lesson-actions">
              <button type="button" class="btn-icon icon-action-btn edit" title="Переименовать" @click="updateDictionary">
                <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-pencil.png" alt="Переименовать" />
              </button>
              <button type="button" class="btn-icon icon-action-btn delete" title="Удалить" @click="removeDictionary">
                <img class="ui-icon ui-icon--x" src="/resources/free-icon-font-trash-empty.png" alt="Удалить" />
              </button>
            </div>
          </div>
        </div>
      </details>

      <div class="questions-panel" v-if="selectedDictionary">
        <div class="table-scroll dictionary-table-shell">
          <table class="data-table-lg dictionary-table">
            <thead>
              <tr>
                <th>Английский</th>
                <th>Транскрипция</th>
                <th>Русский</th>
                <th>Описание</th>
                <th v-if="canEdit" scope="col">Действия</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="word in filteredWords"
                :key="word.id"
                @click="canEdit && (selectedWord = word)"
                :class="{ 'row-active': selectedWord?.id === word.id }"
              >
                <template v-if="selectedWord?.id === word.id">
                  <td><input v-model="englishSpelling" aria-label="Английское слово" class="form-input" /></td>
                  <td><input v-model="transcription" aria-label="Транскрипция" class="form-input" /></td>
                  <td><input v-model="russianSpelling" aria-label="Русский перевод" class="form-input" /></td>
                  <td><input v-model="description" aria-label="Описание" class="form-input" /></td>
                  <td class="dictionary-actions">
                    <button type="button" class="btn-accent" aria-label="Сохранить слово" @click.stop="updateWord">✓</button>
                    <button type="button" class="btn-outline" aria-label="Отменить правку" @click.stop="selectedWord = null">×</button>
                    <button type="button" class="btn-outline" aria-label="Удалить слово" @click.stop="removeWord">Удалить</button>
                  </td>
                </template>
                <template v-else>
                  <td><strong>{{ word.englishSpelling }}</strong></td>
                  <td>{{ word.transcription }}</td>
                  <td>{{ word.russianSpelling }}</td>
                  <td>{{ word.description }}</td>
                  <td v-if="canEdit"><button type="button" class="btn-outline" aria-label="Изменить слово" @click.stop="selectedWord = word">✎</button></td>
                </template>
              </tr>
            </tbody>
          </table>
          <p v-if="selectedDictionary && !wordsView.length" class="empty-questions inner">В этом словаре пока нет слов.</p>
          <p v-else-if="!filteredWords.length" class="empty-questions inner">Слова по этому запросу не найдены.</p>
        </div>

        <details v-if="canEdit && !selectedWord" class="question-card dict-form-card">
          <summary class="question-type">＋ Добавить слово</summary>
          <div class="word-fields">
            <input v-model="englishSpelling" placeholder="Английский" class="form-input" />
            <input v-model="transcription" placeholder="Транскрипция" class="form-input" />
            <input v-model="russianSpelling" placeholder="Русский перевод" class="form-input" />
            <input v-model="description" placeholder="Описание / пример" class="form-input" />
          </div>
          <button type="button" class="btn-save" @click="addWord">Добавить в словарь</button>
        </details>

        <details v-if="canEdit" class="question-card dict-form-card">
          <summary class="question-type">Импорт списка</summary>
          <p class="action-hint">
            Каждая строка через <code>|</code>: <strong>английский | транскрипция | русский | описание</strong>
            или блоками по 4 строки на одно слово.
          </p>
          <textarea
            v-model="wordsArray"
            class="form-textarea"
            rows="7"
            placeholder="hello | həˈləʊ | привет | приветствие"
          ></textarea>
          <button type="button" class="btn-save dict-import-btn" @click="addWordsArray">Добавить весь список</button>
        </details>

      </div>

      <div v-else class="no-lesson-selected">{{ personal || managePublic ? 'Выберите словарь или создайте новый.' : 'Выберите словарь.' }}</div>
    </div>

    <ErrorWindow ref="errorModal" />
    <div v-if="confirmDialog.visible" class="modal-overlay" @click.self="closeConfirm(false)">
      <div class="confirm-modal">
        <div class="confirm-header">
          <span>{{ confirmDialog.title }}</span>
          <button type="button" @click="closeConfirm(false)" class="close-btn" aria-label="Закрыть">✕</button>
        </div>
        <div class="confirm-body">
          <p>{{ confirmDialog.message }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn-cancel" @click="closeConfirm(false)">Отмена</button>
            <button type="button" class="btn-save" @click="closeConfirm(true)">Подтвердить</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import BearPeek from '../BearPeek.vue'
import { computed, ref, onMounted, watch } from 'vue'
import ErrorWindow from '../windows/ErrorWindow.vue'

// -словари
const dictionaryName = ref('')
const englishSpelling = ref('')
const transcription = ref('')
const russianSpelling = ref('')
const description = ref('')
const wordsArray = ref('')
const dictionariesView = ref([])
const wordSearch = ref('')
const wordsView = ref([])
const props = defineProps({ selectedId: Number, personal: Boolean, managePublic: Boolean })
const emit = defineEmits(['update:selectedId', 'open-cards'])
const selectedDictionary = ref(null)
const selectedWord = ref(null)
const errorModal = ref(null)
const showError = (msg) => errorModal.value?.open(msg)
const showSuccess = (msg) => errorModal.value?.open(msg, { title: 'Успех', type: 'success' })
const confirmDialog = ref({ visible: false, title: '', message: '', resolve: null })

const currentUserId = () => localStorage.getItem('currentUserId')

const canEdit = computed(() => Boolean(selectedDictionary.value &&
  (props.personal || (props.managePublic && selectedDictionary.value.creatorId === Number(currentUserId())))))

const filteredWords = computed(() => {
  const query = wordSearch.value.trim().toLowerCase()
  return query ? wordsView.value.filter(word =>
    [word.englishSpelling, word.russianSpelling, word.transcription, word.description]
      .some(value => value?.toLowerCase().includes(query)),
  ) : wordsView.value
})

const askConfirm = (title, message) =>
  new Promise((resolve) => {
    confirmDialog.value = { visible: true, title, message, resolve }
  })

const closeConfirm = (ok) => {
  const resolver = confirmDialog.value.resolve
  confirmDialog.value = { visible: false, title: '', message: '', resolve: null }
  if (typeof resolver === 'function') resolver(ok)
}

const loadDictionaries = async () => {
  const uid = currentUserId()
  if (!uid) {
    dictionariesView.value = []
    return
  }
  try {
    const res = await fetch(`/api/dictionaries?userId=${uid}`)
    const data = await res.json()
    if (!res.ok) {
      console.error('Ошибка загрузки словарей:', data)
      showError(data.error || 'Ошибка загрузки словарей')
      dictionariesView.value = []
      return
    }
    dictionariesView.value = Array.isArray(data) ? data.filter(dict => props.personal ? !dict.isPublic : dict.isPublic) : []
  } catch (error) {
    console.error('Ошибка загрузки словарей:', error)
    showError('Ошибка загрузки словарей')
    dictionariesView.value = []
  }
}

const loadWords = async (dictId) => {
  try {
    const res = await fetch(`/api/dictionaries/${dictId}/words`)
    const data = await res.json()
    if (selectedDictionary.value?.id !== dictId) return
    if (!res.ok) {
      console.error('Ошибка загрузки слов:', data)
      showError(data.error || 'Ошибка загрузки слов')
      wordsView.value = []
      return
    }
    wordsView.value = Array.isArray(data) ? data : []
  } catch (error) {
    console.error('Ошибка загрузки слов:', error)
    showError('Ошибка загрузки слов')
    wordsView.value = []
  }
}

const addDictionary = async () => {
  if (!dictionaryName.value) {
    showError('Введите название словаря')
    return
  }
  const uid = currentUserId()
  if (!uid) {
    showError('Войдите в систему')
    return
  }

  try {
    const res = await fetch('/api/dictionaries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: dictionaryName.value, creatorId: parseInt(uid, 10) })
    })
    const result = await res.json()
    
    if (result.success) {
      dictionaryName.value = ''
      await loadDictionaries()
      selectedDictionary.value = dictionariesView.value.find(dict => dict.id === result.id) || null
      showSuccess('Словарь добавлен')
    } else {
      showError(result.message || 'Ошибка добавления словаря')
    }
  } catch (error) {
    console.error('Ошибка:', error)
    showError('Ошибка сервера')
  }
}

const updateDictionary = async () => {
  if (!selectedDictionary.value) {
    showError('Выберите словарь')
    return
  }
  if (!dictionaryName.value) {
    showError('Введите новое название')
    return
  }
  
  try {
    const res = await fetch(`/api/dictionaries/${selectedDictionary.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: dictionaryName.value })
    })
    const result = await res.json()
    
    if (result.success) {
      dictionaryName.value = ''
      await loadDictionaries()
      showSuccess('Словарь обновлён')
    } else {
      showError(result.message || 'Ошибка обновления словаря')
    }
  } catch (error) {
    console.error('Ошибка:', error)
    showError('Ошибка сервера')
  }
}

const removeDictionary = async () => {
  if (!selectedDictionary.value) {
    showError('Выберите словарь')
    return
  }

  const ok = await askConfirm('Удаление словаря', 'Удалить выбранный словарь?')
  if (ok) {
    try {
      const res = await fetch(`/api/dictionaries/${selectedDictionary.value.id}`, {
        method: 'DELETE'
      })
      const result = await res.json()
      
      if (result.success) {
        selectedDictionary.value = null
        wordsView.value = []
        await loadDictionaries()
        showSuccess('Словарь удалён')
      } else {
        showError(result.message || 'Ошибка удаления словаря')
      }
    } catch (error) {
      console.error('Ошибка:', error)
      showError('Ошибка сервера')
    }
  }
}

const addWord = async () => {
  if (!selectedDictionary.value) {
    showError('Выберите словарь')
    return
  }
  if (!englishSpelling.value || !russianSpelling.value) {
    showError('Заполните английский и русский варианты')
    return
  }
  
  try {
    const res = await fetch('/api/words', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        englishSpelling: englishSpelling.value,
        transcription: transcription.value,
        russianSpelling: russianSpelling.value,
        description: description.value,
        dictionaryId: selectedDictionary.value.id
      })
    })
    const result = await res.json()
    
    if (result.success) {
      englishSpelling.value = ''
      transcription.value = ''
      russianSpelling.value = ''
      description.value = ''
      await loadWords(selectedDictionary.value.id)
      showSuccess('Слово добавлено')
    } else {
      showError(result.message || 'Ошибка добавления слова')
    }
  } catch (error) {
    console.error('Ошибка:', error)
    showError('Ошибка сервера')
  }
}

const updateWord = async () => {
  if (!selectedWord.value) {
    showError('Выберите слово')
    return
  }
  
  try {
    const res = await fetch(`/api/words/${selectedWord.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dictionaryId: selectedDictionary.value.id,
        englishSpelling: englishSpelling.value,
        transcription: transcription.value,
        russianSpelling: russianSpelling.value,
        description: description.value
      })
    })
    const result = await res.json()
    
    if (result.success) {
      await loadWords(selectedDictionary.value.id)
      selectedWord.value = null
      showSuccess('Слово обновлено')
    } else {
      showError(result.message || 'Ошибка обновления слова')
    }
  } catch (error) {
    console.error('Ошибка:', error)
    showError('Ошибка сервера')
  }
}

const removeWord = async () => {
  if (!selectedWord.value) {
    showError('Выберите слово')
    return
  }

  const ok = await askConfirm('Удаление слова', 'Удалить выбранное слово из словаря?')
  if (ok) {
    try {
      const res = await fetch(`/api/words/${selectedWord.value.id}?dictionaryId=${selectedDictionary.value.id}`, {
        method: 'DELETE'
      })
      const result = await res.json()
      
      if (result.success) {
        selectedWord.value = null
        await loadWords(selectedDictionary.value.id)
        showSuccess('Слово удалено')
      } else {
        showError(result.message || 'Ошибка удаления слова')
      }
    } catch (error) {
      console.error('Ошибка:', error)
      showError('Ошибка сервера')
    }
  }
}

// -массовый импорт (| или блоки по 3/4 строки)
const parseBulkImportRows = (text) => {
  const rawLines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (!rawLines.length) return { error: 'Введите хотя бы одну строку' }

  const everyLineHasPipe = rawLines.every((line) => line.includes('|'))

  if (everyLineHasPipe) {
    const rows = []
    for (const line of rawLines) {
      const parts = line.split('|').map((p) => p.trim())
      const meaningful = parts.filter((p) => p.length > 0)
      if (meaningful.length < 2) {
        return { error: `Строка с «|» должна содержать минимум два поля: ${line}` }
      }
      if (parts.length === 2) {
        rows.push({
          englishSpelling: parts[0],
          transcription: '',
          russianSpelling: parts[1],
          description: ''
        })
      } else if (parts.length === 3) {
        rows.push({
          englishSpelling: parts[0],
          transcription: parts[1],
          russianSpelling: parts[2],
          description: ''
        })
      } else {
        const [englishSpelling, transcription, russianSpelling, ...rest] = parts
        rows.push({
          englishSpelling,
          transcription,
          russianSpelling,
          description: rest.join(' | ').trim()
        })
      }
    }
    return { rows }
  }

  if (rawLines.length % 4 === 0) {
    const rows = []
    for (let i = 0; i < rawLines.length; i += 4) {
      rows.push({
        englishSpelling: rawLines[i],
        transcription: rawLines[i + 1],
        russianSpelling: rawLines[i + 2],
        description: rawLines[i + 3]
      })
    }
    return { rows }
  }

  if (rawLines.length % 3 === 0) {
    const rows = []
    for (let i = 0; i < rawLines.length; i += 3) {
      rows.push({
        englishSpelling: rawLines[i],
        transcription: rawLines[i + 1],
        russianSpelling: rawLines[i + 2],
        description: ''
      })
    }
    return { rows }
  }

  return {
    error:
      'Без символа «|» в каждой строке число строк должно делиться на 4 (английский, транскрипция, русский, описание) или на 3 (без описания). Если везде есть «|», допустимы форматы: англ | рус; англ | транскр | рус; или 4 и более полей через |.'
  }
}

const addWordsArray = async () => {
  if (!selectedDictionary.value) {
    showError('Выберите словарь')
    return
  }
  if (!wordsArray.value) {
    showError('Введите список слов')
    return
  }

  try {
    const parsed = parseBulkImportRows(wordsArray.value)
    if (parsed.error) {
      showError(parsed.error)
      return
    }
    const rows = parsed.rows
    const dictId = selectedDictionary.value.id

    for (const w of rows) {
      if (!String(w.englishSpelling || '').trim() || !String(w.russianSpelling || '').trim()) {
        showError('У каждого слова должны быть непустые поля «английский» и «русский».')
        return
      }
      const res = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          englishSpelling: w.englishSpelling,
          transcription: w.transcription ?? '',
          russianSpelling: w.russianSpelling,
          description: w.description ?? '',
          dictionaryId: dictId
        })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data.success === false) {
        showError(data.message || `Ошибка добавления: ${w.englishSpelling}`)
        return
      }
    }
    wordsArray.value = ''
    await loadWords(dictId)
    showSuccess('Слова добавлены')
  } catch (error) {
    console.error('Ошибка:', error)
    showError('Ошибка сервера')
  }
}

watch(selectedDictionary, dictionary => emit('update:selectedId', dictionary?.id || null))

watch(selectedDictionary, async (newDict, oldDict) => {
  if (newDict?.id !== oldDict?.id) {
    wordSearch.value = ''
    selectedWord.value = null
    wordsView.value = []
    englishSpelling.value = ''
    russianSpelling.value = ''
    transcription.value = ''
    description.value = ''
  }
  if (newDict) {
    dictionaryName.value = newDict.name
    await loadWords(newDict.id)
  } else {
    wordsView.value = []
    dictionaryName.value = ''
  }
})

watch(selectedWord, (newWord) => {
  if (newWord) {
    englishSpelling.value = newWord.englishSpelling
    transcription.value = newWord.transcription || ''
    russianSpelling.value = newWord.russianSpelling
    description.value = newWord.description || ''
  } else {
    englishSpelling.value = ''
    transcription.value = ''
    russianSpelling.value = ''
    description.value = ''
  }
})

onMounted(async () => {
  await loadDictionaries()
  selectedDictionary.value = dictionariesView.value.find(item => item.id === props.selectedId) || dictionariesView.value[0] || null
})
</script>


<style scoped>
.two-columns {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

.dict-layout {
  align-items: stretch;
}

.lessons-list {
  width: 400px;
  flex-shrink: 0;
  background: #fff;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.lessons-list h3 {
  margin: 0 0 16px;
  color: var(--text);
}

.dictionary-search {
  position: relative;
  margin-bottom: 14px;
}

.dictionary-search::before {
  content: '';
  position: absolute;
  left: 13px;
  top: 50%;
  width: 12px;
  height: 12px;
  border: 2px solid var(--muted-text);
  border-radius: 50%;
  transform: translateY(-58%);
  opacity: 0.55;
  pointer-events: none;
}

.dictionary-search::after {
  content: '';
  position: absolute;
  left: 25px;
  top: 25px;
  width: 8px;
  height: 2px;
  background: var(--muted-text);
  transform: rotate(45deg);
  opacity: 0.55;
  pointer-events: none;
}

.dictionary-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  width: 17px;
  height: 17px;
  transform: translateY(-50%);
  opacity: 0.65;
  pointer-events: none;
}

.dictionary-search-input {
  width: 100%;
  height: 40px;
  padding: 9px 12px 9px 38px;
  border: var(--field-border-width) solid var(--field-border);
  border-radius: 12px;
  font-size: 14px;
  box-sizing: border-box;
  outline: none;
}

.dictionary-search-input:focus {
  border-color: var(--field-border);
}

.list-container {
  max-height: 360px;
  overflow-y: auto;
}

.dict-list-scroll {
  height: 360px;
  padding-right: 4px;
}

.list-item {
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 12px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}

.list-item:hover {
  background: var(--item-hover);
}

.list-item.active {
  border-color: transparent;
  background: var(--item-hover);
}

.lesson-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lesson-title {
  font-weight: 600;
  color: var(--text);
}

.empty-questions {
  font-size: 13px;
  color: #888;
  text-align: center;
  margin: 12px 0;
}

.empty-questions.inner {
  padding: 20px;
}

.dict-sidebar-form {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.dict-sidebar-form h4 {
  margin: 0 0 10px;
  font-size: 14px;
  color: var(--text);
}

.form-group {
  margin-bottom: 12px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
}

.form-input,
.form-textarea {
  width: 100%;
  padding: 10px 12px;
  border: var(--field-border-width) solid var(--field-border);
  border-radius: 8px;
  font-size: 14px;
  box-sizing: border-box;
}

.form-textarea {
  resize: vertical;
  font-family: inherit;
}

.dict-inline-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  border: none;
  padding: 0;
  margin: 0;
}


.dict-dict-actions {
  margin-top: 12px;
}

.questions-panel {
  flex: 1;
  background: #fff;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  min-width: 0;
}

.questions-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.questions-header h3 {
  margin: 0;
  color: var(--text);
  font-size: 1.05rem;
}

.word-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted-text);
  background: #f4f4f5;
  padding: 4px 12px;
  border-radius: 999px;
}

.question-card {
  background: #f8f9fa;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 16px;
  border-left: 4px solid var(--accent);
}

.question-type {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 12px;
  background: #e0e0e0;
  display: inline-block;
  margin-bottom: 10px;
}

.action-hint {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--muted-text);
  line-height: 1.45;
}

.word-fields {
  display: grid;
  gap: 10px;
  margin-bottom: 8px;
}

@media (min-width: 720px) {
  .word-fields {
    grid-template-columns: 1fr 1fr;
  }
}

.dict-form-card .modal-footer {
  border: none;
  padding: 12px 0 0;
  margin: 0;
}

.dict-import-btn {
  margin-top: 10px;
}

.table-scroll {
  margin-top: 8px;
  overflow: auto;
  max-height: min(48vh, 520px);
  border-radius: 12px;
  border: 1px solid #ececee;
}

.data-table-lg {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.data-table-lg th {
  text-align: left;
  padding: 12px 14px;
  background: #f4f4f6;
  font-weight: 700;
  color: var(--text);
  border-bottom: 2px solid #e0e0e4;
  position: sticky;
  top: 0;
  z-index: 1;
}

.data-table-lg td {
  padding: 10px 14px;
  border-bottom: 1px solid #f0f0f2;
  cursor: pointer;
  vertical-align: top;
}

.data-table-lg tbody tr:hover td {
  background: #f9fafb;
}

.data-table-lg tbody tr.row-active td {
  background: var(--item-hover);
}

.no-lesson-selected {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 280px;
  color: #888;
  text-align: center;
  padding: 24px;
  background: #fff;
  border-radius: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.confirm-modal {
  width: 380px;
  max-width: 90vw;
  background: white;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}

.confirm-header {
  padding: 14px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--modal-accent);
  color: #000;
  font-weight: 600;
}

.confirm-body {
  padding: 20px;
}

.confirm-body p {
  margin: 0 0 16px;
  color: var(--text);
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.close-btn {
  background: none;
  border: none;
  color: #000;
  font-size: 18px;
  cursor: pointer;
}

@media (max-width: 960px) {
  .dict-layout {
    flex-direction: column;
  }

  .lessons-list {
    width: 100%;
  }
}
.dict-word-search { margin-bottom: 14px; }
.dict-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; }
.dict-layout .dict-sidebar {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px 20px;
}
.dict-sidebar > .student-field { flex: 1 1 220px; min-width: 0; }
.dict-sidebar .dict-sidebar-form {
  display: flex;
  align-items: flex-end;
  flex: 1 1 360px;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0;
  padding: 0;
  border: 0;
}
.dict-sidebar-form .form-group { flex: 1 1 170px; margin: 0; }
.dict-sidebar-form .form-actions-row { margin: 0; }
.dict-flashcards { flex-shrink: 0; }
.dict-layout .dict-sidebar, .dict-layout .questions-panel { width: auto; min-width: 0; }
.dict-form-card { margin-top: 14px; }
.dict-form-card summary { cursor: pointer; }

.dictionary-heading { display: flex; align-items: end; justify-content: space-between; padding-inline: 8px; }
.dictionary-heading h2 { font-size: clamp(36px, 5vw, 72px); }
.dictionary-bear { margin-right: clamp(8px, 5vw, 74px); }
.dict-layout .dict-sidebar { background: #faefdd; border: 1px solid #e6d3b8; box-shadow: none; }
.dict-sidebar .dict-word-search { margin: 0; }
.dictionary-management { padding: 2px 12px; }
.dictionary-management summary { cursor: pointer; }
.dictionary-management .dict-sidebar-form { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; padding: 12px 0; }
.dict-layout .questions-panel { background: transparent; padding: 0; box-shadow: none; }
.table-scroll { border: 1px solid #e6d3b8; border-radius: 17px; }
.data-table-lg th { background: #f5e8d5; }
.data-table-lg td { background: #fbf5eb; }
.data-table-lg .row-active td { background: #fbe4eb; }
.dictionary-actions { white-space: nowrap; }
.dictionary-actions button { padding: 6px 9px; margin-right: 4px; }
</style>