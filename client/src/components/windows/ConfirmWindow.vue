<template>
  <div v-if="visible" class="modal-overlay" @click.self="resolve(false)">
    <div class="confirm-modal" role="dialog" aria-modal="true">
      <div class="confirm-header">
        <span class="title">{{ title }}</span>
        <button type="button" class="close-btn" aria-label="Закрыть" @click="resolve(false)">✕</button>
      </div>
      <div class="confirm-body">
        <p class="message">{{ message }}</p>
        <div class="actions">
          <button type="button" class="btn btn-outline" @click="resolve(false)">
            {{ cancelText }}
          </button>
          <button type="button" class="btn btn-accent" @click="resolve(true)">
            {{ okText }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const visible = ref(false)
const title = ref('Подтверждение')
const message = ref('')
const okText = ref('Подтвердить')
const cancelText = ref('Отмена')
let resolver = null

const confirm = (msg, opt = {}) =>
  new Promise((resolve) => {
    title.value = opt.title || 'Подтверждение'
    message.value = msg
    okText.value = opt.okText || 'Подтвердить'
    cancelText.value = opt.cancelText || 'Отмена'
    resolver = resolve
    visible.value = true
  })

const resolve = (ok) => {
  visible.value = false
  const r = resolver
  resolver = null
  if (typeof r === 'function') r(!!ok)
}

defineExpose({ confirm })
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2200;
}
.confirm-modal {
  width: 420px;
  max-width: calc(100vw - 32px);
  background: #fff;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}
.confirm-header {
  background: var(--modal-accent);
  color: #000;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 700;
}
.close-btn {
  background: none;
  border: none;
  color: #000;
  cursor: pointer;
  font-size: 18px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
}
.confirm-body {
  padding: 18px 16px 16px;
}
.message {
  margin: 0 0 16px;
  color: var(--text);
  line-height: 1.4;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>

