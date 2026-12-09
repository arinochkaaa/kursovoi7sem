<template>
  <div v-if="visible" class="modal-overlay" @click.self="close">
    <div class="error-modal" :class="type">
      <div class="error-header">
        <span>{{ title }}</span>
        <button @click="close" class="close-btn" aria-label="Закрыть">✕</button>
      </div>
      <div class="error-body">
        <div class="type-icon" aria-hidden="true">
          <img
            v-if="type === 'success'"
            class="ui-icon ui-icon--check"
            src="/resources/free-icon-font-check-circle.png"
            alt=""
          />
          <img
            v-else-if="type === 'error'"
            class="ui-icon ui-icon--x"
            src="/resources/free-icon-font-circle-xmark.png"
            alt=""
          />
          <img
            v-else
            class="ui-icon ui-icon--muted"
            src="/resources/free-icon-font-question.png"
            alt=""
          />
        </div>
        <p>{{ message }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const visible = ref(false)
const message = ref('')
const title = ref('Сообщение')
const type = ref('error') // error, success, info

const open = (msg, opt = {}) => {
  message.value = msg
  title.value = 'Сообщение'
  type.value = opt.type || 'error'
  visible.value = true
}

const close = () => {
  visible.value = false
}

defineExpose({ open, close })
</script>

<style scoped>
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
.error-modal {
  width: 350px;
  background: white;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}
.error-header {
  padding: 14px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--modal-accent);
  color: #000;
  font-weight: bold;
}
.close-btn {
  background: none;
  border: none;
  color: #000;
  font-size: 20px;
  cursor: pointer;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.close-btn:hover {
  background: rgba(0, 0, 0, 0.12);
}
.error-body {
  padding: 24px;
  text-align: center;
  font-size: 16px;
  color: var(--text);
}
.type-icon {
  margin: 2px auto 10px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>