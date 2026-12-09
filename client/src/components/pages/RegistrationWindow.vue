<template>
  <div class="auth-overlay">
    <div class="reg-modal">
      <div class="modal-header">
        <span>Регистрация</span>
        <div class="window-controls">
          <button @click="minimizeWindow" class="win-btn">─</button>
          <button @click="closeWindow" class="win-btn close" aria-label="Закрыть">✕</button>
        </div>
      </div>

      <div class="modal-body">
        <div class="auth-bear"><BearFace /></div>
        <h2>Заполните все поля формы</h2>
        <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>
        
        <div class="form-row">
          <div class="form-labels">
            <label>Введите email:</label>
          </div>
          <div class="form-inputs">
            <input v-model="email" :aria-invalid="invalidFields.includes('email')" @input="clearInvalidField('email')" placeholder="example@mail.com" class="reg-input" />
          </div>
        </div>

        <div class="form-buttons">
          <button @click="openAuthWindow" class="btn btn-outline">Назад</button>
          <button @click="register" class="btn btn-accent">Зарегистрироваться</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import BearFace from '../BearFace.vue'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const email = ref('')
const errorMessage = ref('')
const invalidFields = ref([])
const clearInvalidField = (field) => { invalidFields.value = invalidFields.value.filter(value => value !== field) }

const minimizeWindow = () => {}
const closeWindow = () => { router.push('/auth') }
const openAuthWindow = () => { router.push('/auth') }

const register = async () => {
  errorMessage.value = ''
  invalidFields.value = []
  
  if (!email.value.trim()) {
    invalidFields.value = ['email']
    errorMessage.value = 'Укажи email'
    return
  }

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value.trim() })
    })
    const result = await response.json()
    
    if (result.success) {
      localStorage.setItem('pendingEmail', email.value.trim())
      router.push('/confirm')
    } else {
      errorMessage.value = result.message || 'Ошибка регистрации'
    }
  } catch (error) {
    errorMessage.value = 'Ошибка подключения к серверу'
  }
}
</script>

<style scoped>
.auth-overlay {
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

.reg-modal {
  width: 460px;
  background: white;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}

.modal-header {
  background: var(--modal-accent);
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  color: #000;
  font-size: 14px;
}

.window-controls {
  display: flex;
  gap: 8px;
}

.win-btn {
  background: none;
  border: none;
  color: #000;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 4px;
}

.win-btn:hover {
  background: rgba(0, 0, 0, 0.12);
}

.modal-body {
  padding: 24px;
}

.modal-body h2 {
  text-align: center;
  font-size: 20px;
  color: var(--text);
  margin-bottom: 24px;
}

.error-message {
  color: #f44336;
  text-align: center;
  margin-bottom: 16px;
  font-size: 14px;
}

.form-row {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.form-labels {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 120px;
}

.form-labels label {
  height: 46px;
  line-height: 46px;
  font-size: 14px;
  color: var(--muted-text);
}

.form-inputs {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
}

.reg-input {
  height: 46px;
  padding: 0 12px;
  font-size: 14px;
}

.reg-input:focus {
  outline: none;
}

.form-buttons {
  display: flex;
  gap: 15px;
  justify-content: center;
  margin-top: 20px;
}

/* кнопки берём из глобальной темы */
.auth-bear { display: grid; place-items: center; margin: 0 auto 15px; min-height: 92px; width: 104px; background: #e9f8c5; border-radius: 50%; }
</style>