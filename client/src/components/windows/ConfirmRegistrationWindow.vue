<template>
  <div class="confirm-overlay">
    <div class="confirm-modal">
      <div class="modal-header">
        <span class="hdr-brand">Подтверждение регистрации</span>
        <button @click="closeWindow" class="close-btn" aria-label="Закрыть">✕</button>
      </div>
      <div class="modal-body">
        <div class="auth-bear"><BearFace :cover-eyes="passwordFocused" /></div>
        <p>Введите код подтверждения</p>
        <input
          v-model="confirmKey"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="8"
          placeholder="Код"
          class="confirm-input"
        />
        <label>Ник<input v-model.trim="nickname" autocomplete="username" maxlength="24" class="confirm-input" /></label>
        <label>Пароль<input v-model="password" autocomplete="new-password" type="password" @focus="passwordFocused = true" @blur="passwordFocused = false" class="confirm-input" /></label>
        <button @click="confirm" class="btn btn-accent btn-confirm">Подтвердить</button>
        <button @click="resend" class="btn btn-outline btn-resend">Отправить код снова</button>
      </div>
    </div>
    <ErrorWindow ref="errorModal" />
  </div>
</template>

<script setup>
import BearFace from '../BearFace.vue'
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import ErrorWindow from './ErrorWindow.vue'

const router = useRouter()
const confirmKey = ref('')
const nickname = ref('')
const password = ref('')
const passwordFocused = ref(false)
const errorModal = ref(null)

const showError = (msg) => errorModal.value?.open(msg)

const getPendingEmail = () => localStorage.getItem('pendingEmail')

const closeWindow = () => { router.push('/auth') }

const resend = async () => {
  const email = getPendingEmail()
  if (!email) {
    showError('Email не найден для подтверждения')
    return
  }
  try {
    const res = await fetch('/api/auth/resend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      showError(data.message || 'Не удалось отправить код')
      return
    }
  } catch (e) {
    showError('Ошибка сети при отправке кода')
  }
}

const confirm = async () => {
  const email = getPendingEmail()
  if (!email) return showError('Email не найден для подтверждения')
  const code = String(confirmKey.value || '').trim()
  if (!code) return showError('Введите код подтверждения')
  if (!nickname.value || password.value.length < 8) return showError('Укажи ник и пароль от восьми символов.')

  try {
    const res = await fetch('/api/auth/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code, nickname: nickname.value, password: password.value })
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) {
      showError(data.message || 'Код неверный или истёк')
      return
    }

    localStorage.setItem('currentUserId', data.user.id)
    localStorage.setItem('user', JSON.stringify(data.user))
    localStorage.removeItem('pendingEmail')
    localStorage.removeItem('pendingUser')

    router.push(data.user.isAdmin ? '/admin' : '/user')
  } catch (e) {
    showError('Ошибка сети при подтверждении')
  }
}

onMounted(() => {
  // -повторная отправка кода при открытии
  void resend()
})
</script>

<style scoped>
.confirm-overlay {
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

.confirm-modal {
  width: 300px;
  background: white;
  border-radius: 20px;
  overflow: hidden;
}

.hdr-brand {
  font-weight: 600;
  font-size: 14px;
}

.modal-header {
  background: var(--modal-accent);
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  color: #000;
}

.close-btn {
  background: none;
  border: none;
  color: #000;
  cursor: pointer;
  font-size: 16px;
}

.modal-body {
  padding: 20px;
  text-align: center;
}

.confirm-input {
  width: 100%;
  margin: 15px 0;
  text-align: center;
  font-size: 20px;
  letter-spacing: 10px;
  font-weight: 700;
}

.btn-confirm,
.btn-resend {
  width: 100%;
}
.btn-resend {
  margin-top: 10px;
}
.auth-bear { display: grid; place-items: center; margin: 0 auto 15px; min-height: 92px; width: 104px; background: #e9f8c5; border-radius: 50%; }
</style>