<template>
  <div class="admin-voice-container">
    <div class="page-header">
      <h2>Уроки грамматики</h2>
    </div>

    <section class="grammar-panel module-editor" aria-labelledby="module-editor-title">
      <h3 id="module-editor-title">Модули маршрута</h3>
      <form class="module-fields" @submit.prevent="saveModule">
        <label>Модуль
          <select class="form-input" v-model="editingModuleId">
            <option :value="null">Новый модуль</option>
            <option v-for="module in grammarModules" :key="module.id" :value="module.id">{{ module.name }}</option>
          </select>
        </label>
        <label>Название модуля
          <input class="form-input" v-model.trim="moduleName" required maxlength="120" />
        </label>
        <label>Картинка локации
          <select class="form-input" v-model="moduleLandscape">
            <option v-for="(label, image) in landscapes" :key="image" :value="image">{{ label }}</option>
          </select>
        </label>
        <button type="submit" class="btn-save" :disabled="savingModule">{{ editingModuleId ? 'Сохранить модуль' : 'Создать модуль' }}</button>
      </form>
      <div class="module-preview" :style="landscapeStyle(moduleLandscape)" aria-hidden="true"></div>
    </section>
    <p v-if="notice" class="grammar-notice" role="status">{{ notice }}</p>

    <div class="two-columns grammar-forms-row">
      <div class="grammar-panel">
        <h3>Урок</h3>
        <div class="form-group">
          <label>Название</label>
          <input type="text" v-model="lessonName" placeholder="Название урока" class="form-input" />
        </div>
        <label class="form-group">
          Модуль урока
          <select class="form-input" v-model="lessonModuleId">
            <option :value="null">Без модуля</option>
            <option v-for="module in grammarModules" :key="module.id" :value="module.id">{{ module.name }}</option>
          </select>
        </label>
        <div class="form-group slider-row">
          <label>Проходной %</label>
          <div class="slider-inner">
            <input type="range" v-model.number="passingPersent" min="0" max="100" class="slider" />
            <span class="slider-value">{{ passingPersent }}%</span>
          </div>
        </div>
        <div class="form-group">
          <label>Теория</label>
          <textarea v-model="theory" placeholder="Теория урока" class="form-textarea" rows="4"></textarea>
        </div>
        <div class="modal-footer grammar-actions">
          <button type="button" @click="addLesson" class="btn-save">Добавить</button>
          <button type="button" @click="updateLesson" class="btn-icon icon-action-btn" title="Изменить">
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-pencil.png" alt="Изменить" />
          </button>
          <button type="button" @click="removeLesson" class="btn-icon icon-action-btn" title="Удалить">
            <img class="ui-icon ui-icon--x" src="/resources/free-icon-font-trash-empty.png" alt="Удалить" />
          </button>
        </div>
      </div>

      <div class="grammar-panel">
        <h3>Упражнение</h3>
        <label class="form-group">
          Вид задания
          <select v-model="exerciseType" class="form-textarea">
            <option value="sentence">Собрать предложение</option>
            <option value="article">Вставить артикль</option>
            <option value="irregular">Поставить неправильный глагол в нужную форму</option>
            <option value="grammar-word">Вписать слово по смыслу</option>
          </select>
        </label>
        <label v-if="exerciseType !== 'sentence'" class="form-group">
          Предложение с одним пропуском (___)
          <textarea v-model="gapPrompt" placeholder="She ate ___ apple." class="form-textarea" rows="2"></textarea>
        </label>
        <div class="form-group">
          <label>{{ exerciseType === 'sentence' ? 'Английский вариант' : 'Полное предложение с правильным ответом' }}</label>
          <textarea v-model="englishSentence" placeholder="Английское написание" class="form-textarea" rows="3"></textarea>
        </div>
        <div class="form-group">
          <label>Русский вариант</label>
          <textarea v-model="russianSentence" placeholder="Русское написание" class="form-textarea" rows="3"></textarea>
        </div>
        <div class="modal-footer grammar-actions">
          <button type="button" @click="addTask" class="btn-save">Добавить</button>
          <button type="button" @click="updateTask" class="btn-icon icon-action-btn" title="Изменить">
            <img class="ui-icon ui-icon--muted" src="/resources/free-icon-font-pencil.png" alt="Изменить" />
          </button>
          <button type="button" @click="removeTask" class="btn-icon icon-action-btn" title="Удалить">
            <img class="ui-icon ui-icon--x" src="/resources/free-icon-font-trash-empty.png" alt="Удалить" />
          </button>
        </div>
      </div>
    </div>

    <div class="two-columns grammar-main">
      <div class="lessons-list">
        <h3>Список уроков</h3>
        <div class="list-container">
          <div
            v-for="lesson in lessonsView"
            :key="lesson.id"
            @click="selectedLesson = lesson"
            :class="['list-item', { active: selectedLesson?.id === lesson.id }]"
          >
            <div class="lesson-info">
              <span class="lesson-title">{{ lesson.name }}</span>
              <span class="lesson-badge">{{ lesson.passingPercent }}%</span>
            </div>
          </div>
        </div>
      </div>

      <div class="questions-panel" v-if="selectedLesson">
        <div class="questions-header">
          <h3>Задания урока</h3>
        </div>
        <div class="questions-list">
          <div
            v-for="task in tasksView"
            :key="task.id"
            @click="selectedTask = task"
            class="question-card"
            :class="{ 'task-selected': selectedTask?.id === task.id }"
          >
            <p class="question-text">{{ task.gapPrompt || task.englishSentence }}</p>
            <p class="task-ru">{{ task.russianSentence }}</p>
          </div>
          <div v-if="!tasksView.length" class="empty-questions">Заданий пока нет — добавьте первое выше.</div>
        </div>

        <div class="assign-block">
          <h4 class="assign-title">Назначение на урок</h4>
          <div class="users-assign-row">
            <div class="mini-list">
              <h5>Пользователи</h5>
              <div class="list-container list-container--tall">
                <div
                  v-for="user in allUsers"
                  :key="user.id"
                  @click="selectedUser = user"
                  :class="['list-item', { active: selectedUser?.id === user.id }]"
                >
                  <span class="lesson-title">{{ user.username }}</span>
                </div>
              </div>
            </div>

            <div class="user-buttons">
              <button type="button" @click="addUserToLesson" class="btn-icon icon-action-btn icon-action-btn--round kit-icon-plus" title="Добавить в урок" aria-label="Добавить в урок">
                <img class="ui-icon" src="/resources/free-icon-font-plus-19026018.png" alt="+" />
              </button>
              <button type="button" @click="removeUserFromLesson" class="btn-icon icon-action-btn icon-action-btn--round kit-icon-cross" title="Убрать из урока" aria-label="Убрать из урока">
                <img class="ui-icon" src="/resources/free-icon-font-window-minimize-9811153.png" alt="−" />
              </button>
            </div>

            <div class="mini-list">
              <h5>В этом уроке</h5>
              <div class="list-container list-container--tall">
                <div
                  v-for="user in lessonUsers"
                  :key="user.id"
                  @click="selectedLessonUser = user"
                  :class="['list-item', { active: selectedLessonUser?.id === user.id }]"
                >
                  <span class="lesson-title">{{ user.username }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="no-lesson-selected">Выберите урок слева, чтобы редактировать задания и назначать пользователей.</div>
    </div>


    <ConfirmWindow ref="confirmModal" />
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { landscapeStyle, landscapes } from '../../utils/grammarLandscapes.js'
import ConfirmWindow from '../windows/ConfirmWindow.vue'

// -админ: уроки грамматики
const notice = ref('')
const showError = msg => { notice.value = msg }
const showSuccess = msg => { notice.value = msg }
const grammarModules = ref([])
const editingModuleId = ref(null)
const moduleName = ref('')
const moduleLandscape = ref('les.avif')
const lessonModuleId = ref(null)
const savingModule = ref(false)

watch(editingModuleId, id => {
  const module = grammarModules.value.find(item => item.id === id)
  moduleName.value = module?.name || ''
  moduleLandscape.value = module?.landscape || 'les.avif'
})

async function loadModules() {
  const res = await fetch('/api/grammar/modules')
  if (!res.ok) throw new Error('Could not load modules')
  grammarModules.value = await res.json()
}

async function saveModule() {
  if (savingModule.value) return
  savingModule.value = true
  const id = editingModuleId.value
  try {
    const res = await fetch(id ? `/api/admin/grammar/modules/${id}` : '/api/admin/grammar/modules', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: moduleName.value, landscape: moduleLandscape.value }),
    })
    const module = await res.json()
    if (!res.ok) throw new Error(module.error)
    await loadModules()
    editingModuleId.value = module.id
    if (!id) lessonModuleId.value = module.id
    showSuccess('Модуль сохранён')
  } catch (error) {
    showError(error.message || 'Не удалось сохранить модуль')
  } finally {
    savingModule.value = false
  }
}


const lessonName = ref('')
const passingPersent = ref(50)
const theory = ref('')
const englishSentence = ref('')
const exerciseType = ref('sentence')
const gapPrompt = ref('')
const russianSentence = ref('')
const lessonsView = ref([])
const tasksView = ref([])
const selectedLesson = ref(null)
const selectedTask = ref(null)
const allUsers = ref([])
const lessonUsers = ref([])
const selectedUser = ref(null)
const selectedLessonUser = ref(null)

const currentUserId = () => localStorage.getItem('currentUserId')

const loadLessons = async () => {
  try {
    const res = await fetch('/api/admin/lessons')
    const data = await res.json()
    lessonsView.value = Array.isArray(data) ? data : []
  } catch {
    showError('Ошибка загрузки уроков')
  }
}

const loadTasks = async (lessonId) => {
  if (!lessonId) return
  try {
    const res = await fetch(`/api/lessons/${lessonId}/tasks`)
    const data = await res.json()
    tasksView.value = Array.isArray(data) ? data : []
  } catch {
    tasksView.value = []
  }
}

const loadAllUsers = async () => {
  try {
    const res = await fetch('/api/admin/users')
    const data = await res.json()
    const rows = Array.isArray(data) ? data : []
    allUsers.value = rows.filter((u) => !u.isAdmin)
  } catch {
    showError('Ошибка загрузки пользователей')
  }
}

const loadLessonUsers = async (lessonId) => {
  if (!lessonId) return
  try {
    const res = await fetch(`/api/admin/lessons/${lessonId}/users`)
    const data = await res.json()
    lessonUsers.value = Array.isArray(data) ? data : []
  } catch {
    lessonUsers.value = []
  }
}

const addLesson = async () => {
  if (!lessonName.value.trim()) return showError('Введите название урока')
  try {
    const res = await fetch('/api/admin/lessons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: lessonName.value, theory: theory.value, passingPercent: passingPersent.value, moduleId: lessonModuleId.value })
    })
    const data = await res.json()
    if (data.success) {
      await loadLessons()
      lessonName.value = ''
      theory.value = ''
      passingPersent.value = 50
      showSuccess('Урок добавлен')
    } else {
      showError(data.message || 'Ошибка')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const updateLesson = async () => {
  if (!selectedLesson.value) return showError('Выберите урок')
  try {
    const res = await fetch(`/api/admin/lessons/${selectedLesson.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: lessonName.value, theory: theory.value, passingPercent: passingPersent.value, moduleId: lessonModuleId.value })
    })
    const data = await res.json()
    if (data.success) {
      await loadLessons()
      selectedLesson.value = null
      lessonName.value = ''
      theory.value = ''
      passingPersent.value = 50
      showSuccess('Урок обновлён')
    } else {
      showError('Ошибка обновления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const removeLesson = async () => {
  if (!selectedLesson.value) return showError('Выберите урок')
  const ok = await confirmModal.value?.confirm('Удалить урок? Все задания также будут удалены.', { title: 'Подтверждение' })
  if (!ok) return
  try {
    const res = await fetch(`/api/admin/lessons/${selectedLesson.value.id}`, { method: 'DELETE' })
    const data = await res.json()
    if (data.success) {
      await loadLessons()
      selectedLesson.value = null
      tasksView.value = []
      lessonName.value = ''
      theory.value = ''
      passingPersent.value = 50
      showSuccess('Урок удалён')
    } else {
      showError('Ошибка удаления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

function taskFields() {
  return {
    englishSentence: englishSentence.value,
    russianSentence: russianSentence.value,
    exerciseType: exerciseType.value,
    gapPrompt: gapPrompt.value,
  }
}

const addTask = async () => {
  if (!selectedLesson.value) return showError('Выберите урок')
  if (!englishSentence.value.trim() || !russianSentence.value.trim()) return showError('Заполните оба поля')
  try {
    const res = await fetch('/api/admin/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonId: selectedLesson.value.id, ...taskFields() })
    })
    const data = await res.json()
    if (data.success) {
      await loadTasks(selectedLesson.value.id)
      englishSentence.value = ''
      russianSentence.value = ''
      exerciseType.value = 'sentence'
      gapPrompt.value = ''
      showSuccess('Задание добавлено')
    } else {
      showError(res.status === 400 ? 'Проверьте, что пропуск ровно один и остальной текст совпадает с полным предложением.' : 'Ошибка добавления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const updateTask = async () => {
  if (!selectedTask.value) return showError('Выберите задание')
  try {
    const res = await fetch(`/api/admin/tasks/${selectedTask.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(taskFields())
    })
    const data = await res.json()
    if (data.success) {
      await loadTasks(selectedLesson.value.id)
      selectedTask.value = null
      englishSentence.value = ''
      russianSentence.value = ''
      exerciseType.value = 'sentence'
      gapPrompt.value = ''
      showSuccess('Задание обновлено')
    } else {
      showError(res.status === 400 ? 'Проверьте, что пропуск ровно один и остальной текст совпадает с полным предложением.' : 'Ошибка обновления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const removeTask = async () => {
  if (!selectedTask.value) return showError('Выберите задание')
  const ok = await confirmModal.value?.confirm('Удалить задание?', { title: 'Подтверждение' })
  if (!ok) return
  try {
    const res = await fetch(`/api/admin/tasks/${selectedTask.value.id}`, { method: 'DELETE' })
    const data = await res.json()
    if (data.success) {
      await loadTasks(selectedLesson.value.id)
      selectedTask.value = null
      englishSentence.value = ''
      russianSentence.value = ''
      exerciseType.value = 'sentence'
      gapPrompt.value = ''
      showSuccess('Задание удалено')
    } else {
      showError('Ошибка удаления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const addUserToLesson = async () => {
  if (!selectedLesson.value) return showError('Выберите урок')
  if (!selectedUser.value) return showError('Выберите пользователя')
  try {
    const res = await fetch(`/api/admin/lessons/${selectedLesson.value.id}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: selectedUser.value.id })
    })
    const data = await res.json()
    if (data.success) {
      await loadLessonUsers(selectedLesson.value.id)
      selectedUser.value = null
      showSuccess('Пользователь добавлен')
    } else {
      showError('Ошибка добавления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

const removeUserFromLesson = async () => {
  if (!selectedLesson.value) return showError('Выберите урок')
  if (!selectedLessonUser.value) return showError('Выберите пользователя')
  try {
    const res = await fetch(`/api/admin/lessons/${selectedLesson.value.id}/users`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: selectedLessonUser.value.id })
    })
    const data = await res.json()
    if (data.success) {
      await loadLessonUsers(selectedLesson.value.id)
      selectedLessonUser.value = null
      showSuccess('Пользователь удалён')
    } else {
      showError('Ошибка удаления')
    }
  } catch {
    showError('Ошибка сервера')
  }
}

watch(selectedLesson, async (newLesson) => {
  lessonModuleId.value = newLesson?.moduleId ?? null
  if (newLesson) {
    lessonName.value = newLesson.name
    theory.value = newLesson.theory || ''
    passingPersent.value = newLesson.passingPercent
    await loadTasks(newLesson.id)
    await loadLessonUsers(newLesson.id)
  } else {
    lessonName.value = ''
    theory.value = ''
    passingPersent.value = 50
    tasksView.value = []
    lessonUsers.value = []
  }
})

watch(selectedTask, (newTask) => {
  if (newTask) {
    exerciseType.value = newTask.exerciseType || 'sentence'
    gapPrompt.value = newTask.gapPrompt || ''
    englishSentence.value = newTask.englishSentence
    russianSentence.value = newTask.russianSentence
  } else {
    englishSentence.value = ''
    russianSentence.value = ''
  }
})

onMounted(() => {
  void loadModules().catch(() => showError('Не удалось загрузить модули'))
  loadLessons()
  loadAllUsers()
})
</script>

<style scoped>
.admin-voice-container {
  padding: 24px;
  background: transparent;
  min-height: 100vh;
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

.two-columns {
  display: flex;
  gap: 24px;
}

.grammar-forms-row {
  margin-bottom: 24px;
  align-items: stretch;
}

.grammar-panel {
  flex: 1;
  background: #fff;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.grammar-panel h3 {
  margin: 0 0 16px;
  color: var(--text);
  font-size: 1.1rem;
}

.form-group {
  margin-bottom: 14px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-weight: 500;
  color: var(--text);
  font-size: 14px;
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

.slider-row .slider-inner {
  display: flex;
  align-items: center;
  gap: 12px;
}

.slider {
  flex: 1;
  min-width: 120px;
}

.slider-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--active);
  min-width: 44px;
}

.grammar-actions {
  border-top: 1px solid var(--border);
  padding: 16px 0 0;
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
}

.btn-save {
  background: var(--accent);
  color: #000;
  border: none;
  padding: 8px 20px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
}

.btn-save:active {
  background: var(--accent-press);
}

.btn-cancel {
  background: transparent;
  border: 1px solid #000;
  color: #000;
  padding: 8px 20px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
}

.btn-cancel:active {
  background: var(--active);
  color: #fff;
  border-color: transparent;
}

.grammar-main {
  align-items: flex-start;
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

.list-container {
  max-height: min(70vh, 560px);
  overflow-y: auto;
}

.list-container--tall {
  max-height: 220px;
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
  gap: 8px;
}

.lesson-title {
  font-weight: 600;
  color: var(--text);
}

.lesson-badge {
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  background: var(--level-easy);
  color: #000;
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
}

.questions-list {
  max-height: 38vh;
  overflow-y: auto;
  margin-bottom: 24px;
}

.question-card {
  background: #f8f9fa;
  border-radius: 16px;
  padding: 14px 16px;
  margin-bottom: 12px;
  border-left: 4px solid var(--accent);
  cursor: pointer;
}

.question-card.task-selected {
  outline: 2px solid var(--focus-outline);
  background: var(--item-hover);
}

.question-text {
  font-size: 14px;
  margin: 0 0 8px;
  color: var(--text);
}

.task-ru {
  font-size: 13px;
  margin: 0;
  color: var(--muted-text);
}

.empty-questions,
.no-lesson-selected {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  color: #888;
  text-align: center;
  padding: 16px;
}

.assign-block {
  border-top: 1px solid var(--border);
  padding-top: 16px;
}

.assign-title {
  margin: 0 0 12px;
  font-size: 15px;
  color: var(--text);
}

.users-assign-row {
  display: flex;
  gap: 16px;
  align-items: stretch;
}

.mini-list {
  flex: 1;
  min-width: 0;
}

.mini-list h5 {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--muted-text);
  font-weight: 600;
}

.user-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-self: center;
}

.btn-icon {
  width: 40px;
  height: 40px;
  padding: 0;
  flex: 0 0 auto;
}

@media (max-width: 1100px) {
  .grammar-forms-row,
  .grammar-main {
    flex-direction: column;
  }

  .lessons-list {
    width: 100%;
  }
}
.module-editor { margin-bottom: 20px; }
.module-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr)); gap: 12px; align-items: end; }
.module-fields label { display: grid; gap: 6px; min-width: 0; }
.module-preview { margin-top: 12px; height: min(17vw, 125px); min-height: 65px; border-radius: 12px; background: var(--landscape, none) center / cover; }
.grammar-notice { margin: 0 0 16px; }
</style>