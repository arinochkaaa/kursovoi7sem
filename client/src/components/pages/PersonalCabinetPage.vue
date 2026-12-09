<template>
  <div class="admin-voice-container">
    <div class="page-header page-header--simple">
      <h2>{{ section === 'learning' ? 'Настройки обучения' : 'Личный кабинет' }}</h2>
    </div>
    <div class="cabinet-content">
      <!-- Левая колонка - настройки -->
      <div v-if="section === 'learning'" class="settings-card">

        
        <div class="setting-row">
          <label>Способ изучения лексикона:</label>
          <select v-model="modeLearningWords" @change="updateUserSettings" class="select-field">
            <option :value="0">Перевод на русский</option>
            <option :value="1">Перевод на английский</option>
            <option :value="2">Комбинировать</option>
          </select>
        </div>

        <div class="setting-row">
          <label>Способ изучения грамматики:</label>
          <select v-model="modeLearningTasks" @change="updateUserSettings" class="select-field">
            <option :value="0">Перевод на русский</option>
            <option :value="1">Перевод на английский</option>
            <option :value="2">Комбинировать</option>
          </select>
        </div>

        <div class="setting-row">
          <label>Правильных ответов для заучивания:</label>
          <div class="slider-wrapper">
            <input type="range" v-model.number="countRepeatWordForLearned" min="2" max="15" class="slider" @change="updateUserSettings" />
            <span class="slider-value">{{ countRepeatWordForLearned }}</span>
          </div>
        </div>

        <div class="setting-row">
          <label>Слов изучаемых одновременно:</label>
          <div class="slider-wrapper">
            <input type="range" v-model.number="countLearningWordSimultaneously" min="10" max="60" class="slider" @change="updateUserSettings" />
            <span class="slider-value">{{ countLearningWordSimultaneously }}</span>
          </div>
        </div>

        <div class="setting-row">
          <label for="daily-word-goal">Дневная цель по словам</label>
          <input id="daily-word-goal" v-model.number="dailyWordGoal" type="number" min="1" step="1" max="2147483647" class="select-field" />
        </div>

        <button @click="updateUserSettings" class="btn-save settings-save">Сохранить</button>
      </div>

      <!-- Правая колонка -->
      <div v-else class="right-column">
        <!-- Личная информация -->
        <div class="info-card">
          <h3>Личная информация</h3>
          <div class="info-row">
            <span class="info-label">Имя:</span>
            <span class="info-value">{{ name }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Электронная почта:</span>
            <span class="info-value">{{ email }}</span>
          </div>
        </div>

        <div class="edit-card"><slot name="nickname" /></div>

        <!-- Изменение имени -->
        <div class="edit-card">
          <h3>Изменить имя</h3>
          <div class="edit-row">
            <input v-model="newName" placeholder="От 2 до 20 символов" class="edit-input" />
            <button @click="updateName" class="btn-edit">Изменить</button>
          </div>
        </div>

        <!-- Изменение пароля -->
        <div class="edit-card">
          <h3>Изменить пароль</h3>
          <div class="edit-row">
            <input v-model="password" type="password" placeholder="От 8 до 24 символов" class="edit-input" />
            <button @click="updatePassword" class="btn-edit">Изменить</button>
          </div>
        </div>
      </div>
    </div>

    <ErrorWindow ref="errorModal" />
  </div>
</template>

<script setup>
defineProps({ section: { type: String, default: 'account' } })
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ErrorWindow from '../windows/ErrorWindow.vue'

// -личный кабинет
const router = useRouter()
const errorModal = ref(null)
const notify = (msg, opt = {}) => errorModal.value?.open(msg, opt)

const name = ref('')
const email = ref('')
const newName = ref('')
const password = ref('')

const modeLearningWords = ref(1)
const modeLearningTasks = ref(1)
const dailyWordGoal = ref(50)
const countRepeatWordForLearned = ref(5)
const countLearningWordSimultaneously = ref(30)

const loadUserData = async () => {
  const userId = localStorage.getItem('currentUserId')
  if (!userId) {
    router.push('/auth')
    return
  }
  
  try {
    const response = await fetch(`/api/auth/user/${userId}`)
    const result = await response.json()
    
    if (result.success) {
      name.value = result.user.name
      email.value = result.user.email
    }

    const settingsRes = await fetch(`/api/auth/user/${userId}/settings`)
    const settingsResult = await settingsRes.json()
    if (settingsResult.success) {
      modeLearningWords.value = settingsResult.settings.modeLearningWords ?? 1
      dailyWordGoal.value = settingsResult.settings.dailyWordGoal ?? 50
      modeLearningTasks.value = settingsResult.settings.modeLearningTasks ?? 1
      countRepeatWordForLearned.value = settingsResult.settings.countRepeatWordForLearned ?? 5
      countLearningWordSimultaneously.value = settingsResult.settings.countLearningWordSimultaneously ?? 30
    }
  } catch (error) {
    console.error('Ошибка загрузки данных:', error)
    notify('Ошибка загрузки данных пользователя', { title: 'Ошибка', type: 'error' })
  }
}

const updateName = async () => {
  if (!newName.value) {
    notify('Введите новое имя', { title: 'Внимание', type: 'info' })
    return
  }
  
  const userId = localStorage.getItem('currentUserId')
  
  try {
    const response = await fetch(`/api/auth/user/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.value })
    })
    const result = await response.json()
    
    if (result.success) {
      name.value = newName.value
      newName.value = ''
      const user = JSON.parse(localStorage.getItem('user') || '{}')
      user.name = name.value
      localStorage.setItem('user', JSON.stringify(user))
      notify('Имя успешно изменено', { title: 'Успех', type: 'success' })
    } else {
      notify(result.message || 'Ошибка изменения имени', { title: 'Ошибка', type: 'error' })
    }
  } catch (error) {
    console.error('Ошибка:', error)
    notify('Ошибка сервера', { title: 'Ошибка', type: 'error' })
  }
}

const updatePassword = async () => {
  if (!password.value || password.value.length < 8) {
    notify('Пароль должен быть не менее 8 символов', { title: 'Внимание', type: 'info' })
    return
  }
  
  const userId = localStorage.getItem('currentUserId')
  
  try {
    const response = await fetch(`/api/auth/user/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value })
    })
    const result = await response.json()
    
    if (result.success) {
      password.value = ''
      notify('Пароль успешно изменён', { title: 'Успех', type: 'success' })
    } else {
      notify(result.message || 'Ошибка изменения пароля', { title: 'Ошибка', type: 'error' })
    }
  } catch (error) {
    console.error('Ошибка:', error)
    notify('Ошибка сервера', { title: 'Ошибка', type: 'error' })
  }
}

const updateUserSettings = async () => {
  const userId = localStorage.getItem('currentUserId')
  
  if (!Number.isInteger(dailyWordGoal.value) || dailyWordGoal.value < 1 || dailyWordGoal.value > 2147483647) {
    notify('Введите целое положительное число для дневной цели.', { type: 'error' })
    return
  }

  try {
    const response = await fetch(`/api/auth/user/${userId}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dailyWordGoal: dailyWordGoal.value,
        modeLearningWords: modeLearningWords.value,
        modeLearningTasks: modeLearningTasks.value,
        countRepeatWordForLearned: countRepeatWordForLearned.value,
        countLearningWordSimultaneously: countLearningWordSimultaneously.value
      })
    })
    const result = await response.json()
    
    if (result.success) {
      notify('Настройки сохранены', { title: 'Успех', type: 'success' })
    } else {
      notify('Ошибка сохранения настроек', { title: 'Ошибка', type: 'error' })
    }
  } catch (error) {
    console.error('Ошибка:', error)
    notify('Ошибка сервера', { title: 'Ошибка', type: 'error' })
  }
}

onMounted(() => {
  loadUserData()
})
</script>

<style scoped>
.two-columns {
  display: flex;
  gap: 24px;
  margin-bottom: 24px;
}

.settings-card {
  flex: 1;
  background: white;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.settings-card h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--active);
}

.setting-row {
  margin-bottom: 20px;
}

.setting-row label {
  display: block;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.select-field {
  width: 100%;
  padding: 10px 12px;
  border: var(--field-border-width) solid var(--field-border);
  border-radius: 10px;
  font-size: 14px;
  background: white;
}

.slider-wrapper {
  display: flex;
  align-items: center;
  gap: 15px;
}

.slider {
  flex: 1;
}

.slider-value {
  min-width: 35px;
  text-align: center;
  font-weight: 600;
  color: var(--text);
}

.settings-card .settings-save { width: auto; align-self: flex-start; justify-self: start; }
.btn-save {
  width: 100%;
  padding: 12px;
  background: var(--accent);
  color: #000;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  margin-top: 10px;
}

.right-column {
  width: 360px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.info-card, .edit-card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
}

.info-card h3, .edit-card h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--active);
}

.info-row {
  display: flex;
  margin-bottom: 12px;
}

.info-label {
  width: 120px;
  font-size: 14px;
  color: #666;
}

.info-value {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
}

.edit-row {
  display: flex;
  gap: 10px;
}

.edit-input {
  flex: 1;
  padding: 10px;
  border: var(--field-border-width) solid var(--field-border);
  border-radius: 8px;
  font-size: 14px;
}

.btn-edit {
  padding: 10px 20px;
  background: transparent;
  color: #000;
  border: 1px solid var(--outline);
  border-radius: 8px;
  cursor: pointer;
}
.two-columns { display: grid; grid-template-columns: minmax(0, .95fr) minmax(0, 1.3fr); align-items: start; gap: 16px; }
.right-column { width: auto; grid-column: 1; grid-row: 1; min-width: 0; gap: 14px; }
.settings-card { grid-column: 2; grid-row: 1; min-width: 0; }
.edit-input, .info-value { min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 760px) {
  .two-columns { grid-template-columns: minmax(0, 1fr); }
  .settings-card { grid-column: 1; grid-row: 2; }
}
</style>