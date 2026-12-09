<template>
  <div class="admin-voice-container">
    <div v-if="showRouteTitle" class="app-topbar">
      <span class="app-topbar-title">Голосовые уроки</span>
    </div>
    <div class="page-header">
      <h2> Управление голосовыми уроками</h2>
      <button @click="showCreateModal" class="btn-create"> Создать урок</button>
    </div>

    <div class="two-columns">
      <!-- Левая колонка - список уроков -->
      <div class="lessons-list">
        <h3> Список уроков</h3>
        <div class="list-container">
          <div 
            v-for="lesson in lessons" 
            :key="lesson.Id"
            @click="selectLesson(lesson)"
            :class="['list-item', { active: selectedLesson?.Id === lesson.Id }]"
          >
            <div class="lesson-info">
              <span class="lesson-title">{{ lesson.Title }}</span>
              <span class="lesson-difficulty" :class="'diff-' + lesson.Difficulty">
                {{ getDifficultyText(lesson.Difficulty) }}
              </span>
            </div>
            <div class="lesson-meta">
              <span class="lesson-creator">{{ lesson.CreatorName }}</span>
              <span class="lesson-date">{{ formatDate(lesson.CreatedAt) }}</span>
            </div>
            <div class="lesson-actions">
              <button @click.stop="editLesson(lesson)" class="btn-icon icon-action-btn edit" title="Редактировать">
                <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-pencil.png" alt="Редактировать" />
              </button>
              <button @click.stop="deleteLesson(lesson.Id)" class="btn-icon icon-action-btn delete" title="Удалить">
                <img class="ui-icon ui-icon--x" src="/resources/free-icon-font-trash-empty.png" alt="Удалить" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Правая колонка - вопросы выбранного урока -->
      <div class="questions-panel" v-if="selectedLesson">
        <div class="questions-header">
          <h3> Вопросы урока: {{ selectedLesson.Title }}</h3>
          <button @click="showCreateQuestionModal" class="btn-create-small"> Добавить вопрос</button>
        </div>

        <div class="questions-list">
          <div 
            v-for="question in questions" 
            :key="question.Id"
            class="question-card"
            :class="{ 'type-dictation': Number(question.QuestionType) === 1, 'type-choice': Number(question.QuestionType) === 2 }"
          >
            <div class="question-header">
              <span class="question-type">
                {{ Number(question.QuestionType) === 1 ? ' Диктовка' : ' Выбор варианта' }}
              </span>
              <div class="question-actions">
                <button @click="editQuestion(question)" class="btn-icon-small icon-action-btn icon-action-btn--sm edit" title="Редактировать">
                  <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-pencil.png" alt="Редактировать" />
                </button>
                <button @click="deleteQuestion(question.Id)" class="btn-icon-small icon-action-btn icon-action-btn--sm delete" title="Удалить">
                  <img class="ui-icon ui-icon--x" src="/resources/free-icon-font-trash-empty.png" alt="Удалить" />
                </button>
              </div>
            </div>
            <p class="question-text">{{ question.Question }}</p>
            
            <!-- Для типа 1: показываем ответ -->
            <div v-if="Number(question.QuestionType) === 1" class="question-answer">
              <strong>Правильный ответ:</strong> {{ question.Answer }}
            </div>
            
            <!-- Для типа 2: показываем варианты -->
            <div v-if="Number(question.QuestionType) === 2" class="question-options">
              <strong>Варианты ответов:</strong>
              <ul>
                <li
                  v-for="opt in question.options"
                  :key="opt.Id"
                  :class="{ correct: isOptionCorrect(opt), wrong: !isOptionCorrect(opt) }"
                >
                  {{ opt.OptionText }}
                  <img
                    v-if="opt.IsCorrect"
                    class="ui-icon ui-icon--check"
                    src="/resources/free-icon-font-check-circle.png"
                    alt="Верно"
                  />
                </li>
              </ul>
              <p v-if="!question.options || !question.options.length" class="question-note">Варианты пока не добавлены.</p>
            </div>
          </div>
          
          <div v-if="questions.length === 0" class="empty-questions">
            Нет вопросов. Добавьте первый вопрос!
          </div>
        </div>
      </div>
      
      <div v-else class="no-lesson-selected">
        Выберите урок для управления вопросами
      </div>
    </div>

    <!-- Модальное окно создания/редактирования урока -->
    <div v-if="showLessonModal" class="modal-overlay" @click.self="closeLessonModal">
      <div class="modal-content">
        <div class="modal-header">
          <h3>{{ editingLesson ? ' Редактировать урок' : ' Создать урок' }}</h3>
          <button @click="closeLessonModal" class="close-btn" aria-label="Закрыть">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Название урока</label>
            <input v-model="lessonForm.title" type="text" class="form-input" placeholder="Введите название">
          </div>
          <div class="form-group">
            <label>Текст урока</label>
            <textarea v-model="lessonForm.text" class="form-textarea" rows="10" placeholder="Введите текст урока"></textarea>
          </div>
          <div class="form-group">
            <label>Сложность</label>
            <select v-model="lessonForm.difficulty" class="form-select">
              <option :value="1">Легкий</option>
              <option :value="2">Средний</option>
              <option :value="3">Сложный</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button @click="closeLessonModal" class="btn-cancel">Отмена</button>
          <button @click="saveLesson" class="btn-save">Сохранить</button>
        </div>
      </div>
    </div>

    <!-- Модальное окно создания/редактирования вопроса -->
    <div v-if="showQuestionModal" class="modal-overlay" @click.self="closeQuestionModal">
      <div class="modal-content modal-question">
        <div class="modal-header">
          <h3>{{ editingQuestion ? 'Редактировать вопрос' : ' Добавить вопрос' }}</h3>
          <button @click="closeQuestionModal" class="close-btn" aria-label="Закрыть">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-group">
            <label>Тип вопроса</label>
            <div class="type-selector">
              <label class="type-option">
                <input type="radio" v-model="questionForm.type" :value="1">
                <span>Диктовка</span>
              </label>
              <label class="type-option">
                <input type="radio" v-model="questionForm.type" :value="2">
                <span> Выбор варианта</span>
              </label>
            </div>
          </div>
          
          <div class="form-group">
            <label>Текст вопроса</label>
            <textarea v-model="questionForm.question" class="form-textarea" rows="3" placeholder="Введите текст вопроса"></textarea>
          </div>
          
          <!-- Для типа 1: поле для ответа -->
          <div v-if="questionForm.type === 1" class="form-group">
            <label>Правильный ответ</label>
            <input v-model="questionForm.answer" type="text" class="form-input" placeholder="Введите правильный ответ">
          </div>
          
          <!-- Для типа 2: варианты ответов -->
          <div v-if="questionForm.type === 2" class="form-group options-group">
            <label>Варианты ответов</label>
            <div
              v-for="(opt, idx) in questionForm.options"
              :key="idx"
              class="option-row"
              :class="{
                'option-row--correct-opt': opt.isCorrect,
                'option-row--neutral-opt': !opt.isCorrect && String(opt.text || '').trim()
              }"
            >
              <input v-model="opt.text" type="text" class="form-input option-input" placeholder="Вариант ответа">
              <label class="option-correct">
                <input type="checkbox" v-model="opt.isCorrect">
                Правильный
              </label>
              <button @click="removeOption(idx)" class="btn-remove-option" title="Удалить вариант" aria-label="Удалить вариант">
                <img class="ui-icon" src="/resources/free-icon-font-circle-xmark.png" alt="Удалить" />
              </button>
            </div>
            <button @click="addOption" class="btn-add-option">Добавить вариант</button>
            <div class="hint">Хотя бы один вариант должен быть правильным</div>
          </div>
        </div>
        <div class="modal-footer">
          <button @click="closeQuestionModal" class="btn-cancel">Отмена</button>
          <button @click="saveQuestion" class="btn-save">Сохранить</button>
        </div>
      </div>
    </div>

    <ErrorWindow ref="errorModal" />
    <ConfirmWindow ref="confirmModal" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import ErrorWindow from '../windows/ErrorWindow.vue'
import ConfirmWindow from '../windows/ConfirmWindow.vue'

// -админ: голосовые уроки
const route = useRoute()
const showRouteTitle = computed(() => route.path === '/admin/voice')

const defaultChoiceOptions = () => [
  { text: '', isCorrect: false },
  { text: '', isCorrect: false },
  { text: '', isCorrect: false },
  { text: '', isCorrect: false }
]

const isOptionCorrect = (opt) => {
  const v = opt?.IsCorrect ?? opt?.isCorrect
  return v === true || v === 1 || v === '1'
}

const mapApiOptionsToForm = (raw) => {
  if (!raw || !raw.length) return defaultChoiceOptions()
  const mapped = raw.map((o) => ({
    text: String(o.OptionText ?? o.text ?? '').trim(),
    isCorrect: isOptionCorrect(o)
  }))
  while (mapped.length < 2) {
    mapped.push({ text: '', isCorrect: false })
  }
  return mapped
}

const lessons = ref([])
const selectedLesson = ref(null)
const questions = ref([])

const errorModal = ref(null)
const confirmModal = ref(null)
const notify = (msg, opt = {}) => errorModal.value?.open(msg, opt)

const showLessonModal = ref(false)
const editingLesson = ref(false)
const lessonForm = ref({
  title: '',
  text: '',
  difficulty: 1
})

const showQuestionModal = ref(false)
const editingQuestion = ref(false)
// -id вопроса для put/delete
const editingQuestionId = ref(null)
const questionForm = ref({
  type: 1,
  question: '',
  answer: '',
  options: defaultChoiceOptions()
})

const currentUserId = localStorage.getItem('currentUserId')

const getDifficultyText = (diff) => {
  if (diff === 1) return 'Легкий'
  if (diff === 2) return 'Средний'
  return 'Сложный'
}

const formatDate = (dateStr) => {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return date.toLocaleDateString('ru-RU')
}

const loadLessons = async () => {
  try {
    const res = await fetch('/api/admin/voice/lessons')
    lessons.value = await res.json()
  } catch (error) {
    console.error('Ошибка загрузки уроков:', error)
  }
}

const loadQuestions = async (lessonId) => {
  try {
    const res = await fetch(`/api/admin/voice/lessons/${lessonId}/questions`)
    const data = await res.json()
    
    for (const q of data) {
      if (Number(q.QuestionType) === 2) {
        const optRes = await fetch(`/api/admin/voice/questions/${q.Id}/options`)
        q.options = await optRes.json()
      }
    }
    questions.value = data
  } catch (error) {
    console.error('Ошибка загрузки вопросов:', error)
  }
}

const selectLesson = async (lesson) => {
  selectedLesson.value = lesson
  await loadQuestions(lesson.Id)
}

const showCreateModal = () => {
  editingLesson.value = false
  lessonForm.value = { title: '', text: '', difficulty: 1 }
  showLessonModal.value = true
}

const editLesson = (lesson) => {
  editingLesson.value = true
  lessonForm.value = {
    title: lesson.Title,
    text: lesson.Text,
    difficulty: lesson.Difficulty
  }
  showLessonModal.value = true
}

const saveLesson = async () => {
  if (!lessonForm.value.title || !lessonForm.value.text) {
    notify('Заполните все поля', { title: 'Внимание', type: 'info' })
    return
  }
  
  try {
    if (editingLesson.value) {
      await fetch(`/api/admin/voice/lessons/${selectedLesson.value.Id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lessonForm.value.title,
          text: lessonForm.value.text,
          difficulty: lessonForm.value.difficulty
        })
      })
    } else {
      await fetch('/api/admin/voice/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lessonForm.value.title,
          text: lessonForm.value.text,
          difficulty: lessonForm.value.difficulty,
          createdBy: parseInt(currentUserId)
        })
      })
    }
    await loadLessons()
    closeLessonModal()
  } catch (error) {
    console.error('Ошибка сохранения урока:', error)
    notify('Ошибка сохранения', { title: 'Ошибка', type: 'error' })
  }
}

const deleteLesson = async (id) => {
  const ok = await confirmModal.value?.confirm('Удалить урок? Все вопросы также будут удалены.', { title: 'Подтверждение' })
  if (!ok) return
  
  try {
    await fetch(`/api/admin/voice/lessons/${id}`, { method: 'DELETE' })
    if (selectedLesson.value?.Id === id) {
      selectedLesson.value = null
      questions.value = []
    }
    await loadLessons()
  } catch (error) {
    console.error('Ошибка удаления:', error)
  }
}

const closeLessonModal = () => {
  showLessonModal.value = false
  editingLesson.value = false
}

const showCreateQuestionModal = () => {
  editingQuestion.value = false
  editingQuestionId.value = null
  questionForm.value = {
    type: 1,
    question: '',
    answer: '',
    options: defaultChoiceOptions()
  }
  showQuestionModal.value = true
}

const editQuestion = (question) => {
  editingQuestion.value = true
  editingQuestionId.value = question.Id
  questionForm.value = {
    type: Number(question.QuestionType),
    question: question.Question,
    answer: question.Answer || '',
    options:
      Number(question.QuestionType) === 2
        ? mapApiOptionsToForm(question.options)
        : defaultChoiceOptions()
  }
  if (questionForm.value.type === 2 && questionForm.value.options.length === 0) {
    questionForm.value.options = defaultChoiceOptions()
  }
  showQuestionModal.value = true
}

const addOption = () => {
  questionForm.value.options.push({ text: '', isCorrect: false })
}

const removeOption = (index) => {
  if (questionForm.value.options.length > 2) {
    questionForm.value.options.splice(index, 1)
  } else {
    notify('Должно быть минимум 2 варианта', { title: 'Внимание', type: 'info' })
  }
}

const saveQuestion = async () => {
  if (!questionForm.value.question) {
    notify('Введите текст вопроса', { title: 'Внимание', type: 'info' })
    return
  }
  
  if (questionForm.value.type === 1 && !questionForm.value.answer) {
    notify('Введите правильный ответ', { title: 'Внимание', type: 'info' })
    return
  }
  
  if (questionForm.value.type === 2) {
    const hasCorrect = questionForm.value.options.some(opt => opt.isCorrect)
    const hasEmpty = questionForm.value.options.some((opt) => !String(opt.text ?? '').trim())
    if (!hasCorrect) {
      notify('Выберите хотя бы один правильный вариант', { title: 'Внимание', type: 'info' })
      return
    }
    if (hasEmpty) {
      notify('Заполните все варианты ответов', { title: 'Внимание', type: 'info' })
      return
    }
  }
  
  try {
    if (questionForm.value.type === 1) {
      if (editingQuestion.value && editingQuestionId.value != null) {
        await fetch(`/api/admin/voice/questions/${editingQuestionId.value}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: questionForm.value.question,
            answer: questionForm.value.answer,
            questionType: 1
          })
        })
      } else {
        await fetch('/api/admin/voice/questions/dictation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lessonId: selectedLesson.value.Id,
            question: questionForm.value.question,
            answer: questionForm.value.answer
          })
        })
      }
    } else {
      if (editingQuestion.value && editingQuestionId.value != null) {
        await fetch(`/api/admin/voice/questions/${editingQuestionId.value}`, {
          method: 'DELETE'
        })
      }

      await fetch('/api/admin/voice/questions/choice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonId: selectedLesson.value.Id,
          question: questionForm.value.question,
          options: questionForm.value.options
        })
      })
    }
    
    await loadQuestions(selectedLesson.value.Id)
    closeQuestionModal()
  } catch (error) {
    console.error('Ошибка сохранения вопроса:', error)
    notify('Ошибка сохранения', { title: 'Ошибка', type: 'error' })
  }
}

const deleteQuestion = async (id) => {
  const ok = await confirmModal.value?.confirm('Удалить вопрос?', { title: 'Подтверждение' })
  if (!ok) return
  
  try {
    await fetch(`/api/admin/voice/questions/${id}`, { method: 'DELETE' })
    await loadQuestions(selectedLesson.value.Id)
  } catch (error) {
    console.error('Ошибка удаления:', error)
  }
}

const closeQuestionModal = () => {
  showQuestionModal.value = false
  editingQuestion.value = false
  editingQuestionId.value = null
}

onMounted(() => {
  loadLessons()
})
</script>

<style scoped>
.admin-voice-container {
  padding: 24px;
  background: transparent;
  min-height: 100vh;
}

.app-topbar {
  padding: 12px 20px;
  margin: -24px -24px 16px;
  border-bottom: 1px solid var(--border, #e0e0e0);
}

.app-topbar-title {
  color: var(--text);
  font-size: 14px;
  font-weight: 600;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.page-header h2 {
  color: var(--text);
  margin: 0;
}

.btn-create {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 10px 20px;
  border-radius: 25px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.btn-create:hover {
  background: var(--accent);
  transform: none;
}
.btn-create:active {
  background: var(--accent-press);
}

.two-columns {
  display: flex;
  gap: 24px;
}

.lessons-list {
  width: 400px;
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.lessons-list h3 {
  margin-bottom: 16px;
  color: var(--text);
}

.list-container {
  max-height: 70vh;
  overflow-y: auto;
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
  transform: none;
}

.list-item.active {
  border-color: transparent;
  background: var(--item-hover);
}

.lesson-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.lesson-title {
  font-weight: 600;
  color: var(--text);
}

.lesson-difficulty {
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
}

.diff-1 { background: var(--level-easy); color: #000; }
.diff-2 { background: var(--level-medium); color: #000; }
.diff-3 { background: var(--level-hard); color: #000; }

.lesson-meta {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: var(--muted-text);
  margin-bottom: 8px;
}

.lesson-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}


.questions-panel {
  flex: 1;
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.questions-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.btn-create-small {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  cursor: pointer;
}
.btn-create-small:active { background: var(--accent-press); }

.questions-list {
  max-height: 65vh;
  overflow-y: auto;
}

.question-card {
  background: #f8f9fa;
  border-radius: 16px;
  padding: 16px;
  margin-bottom: 16px;
  border-left: 4px solid;
}

.question-card.type-dictation { border-left-color: var(--accent); }
.question-card.type-choice { border-left-color: var(--accent); }

.question-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.question-type {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 12px;
  background: #e0e0e0;
}

.question-text {
  font-size: 14px;
  margin-bottom: 12px;
  color: #2c3e50;
}

.question-answer {
  font-size: 13px;
  color: var(--text);
  background: rgba(0, 0, 0, 0.04);
  border: 1px solid var(--border, #e0e0e0);
  border-radius: 10px;
  padding: 8px 10px;
}

.question-options ul {
  margin-top: 8px;
  padding-left: 20px;
}

.question-options li {
  font-size: 13px;
  padding: 2px 0;
}

.question-options li.correct {
  color: var(--text);
  font-weight: 600;
  background: rgba(0, 0, 0, 0.04);
  padding: 4px 8px;
  margin: 4px 0;
  border-radius: 8px;
  list-style-position: inside;
  border: 1px solid var(--border, #e0e0e0);
}

.question-options li.wrong {
  color: var(--text);
  font-weight: 500;
  background: rgba(0, 0, 0, 0.05);
  padding: 4px 8px;
  margin: 4px 0;
  border-radius: 8px;
  list-style-position: inside;
  border: 1px solid var(--border, #e0e0e0);
}

.question-note {
  margin: 8px 0 0;
  color: var(--muted-text);
  font-size: 12px;
}

.option-row--correct-opt {
  background: rgba(76, 175, 80, 0.12);
  border-radius: 10px;
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px solid rgba(76, 175, 80, 0.35);
}

.option-row--neutral-opt {
  background: rgba(0, 0, 0, 0.04);
  border-radius: 10px;
  padding: 8px 10px;
  margin-bottom: 8px;
  border: 1px solid var(--border, #e0e0e0);
}


.no-lesson-selected, .empty-questions {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #888;
  text-align: center;
}


.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  border-radius: 20px;
  width: 600px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-question {
  width: 700px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: var(--modal-accent);
  color: #000;
  border-bottom: 1px solid var(--border);
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  cursor: pointer;
}

.modal-body {
  padding: 20px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-weight: 500;
  color: var(--text);
}

.form-input, .form-select, .form-textarea {
  width: 100%;
  padding: 10px 12px;
  border: var(--field-border-width) solid var(--field-border);
  border-radius: 8px;
  font-size: 14px;
}
.type-option input[type='radio'] {
  accent-color: var(--active);
}

.form-textarea {
  resize: vertical;
  font-family: inherit;
}

.type-selector {
  display: flex;
  gap: 20px;
}

.type-option {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.option-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.option-input {
  flex: 1;
}

.option-correct {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.btn-remove-option {
  background: transparent;
  border: none;
  width: 28px;
  height: 28px;
  border-radius: 14px;
  cursor: pointer;
}
.btn-remove-option:active {
  background: var(--active);
}
.btn-remove-option:active .ui-icon {
  filter: brightness(0) invert(1);
}

.btn-add-option {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  margin-top: 8px;
}
.btn-add-option:active { background: var(--accent-press); }

.hint {
  font-size: 11px;
  color: #888;
  margin-top: 8px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--border);
}

.btn-cancel {
  background: transparent;
  border: 1px solid #000;
  color: #000;
  padding: 8px 20px;
  border-radius: 8px;
  cursor: pointer;
}
.btn-cancel:active { background: var(--active); color: #fff; border-color: transparent; }

.btn-save {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 8px 20px;
  border-radius: 8px;
  cursor: pointer;
}
.btn-save:active { background: var(--accent-press); }
</style>