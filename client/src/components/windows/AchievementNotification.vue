<template>
  <Transition name="slide-fade">
    <div v-if="visible" class="achievement-toast">
      <div class="achievement-toast-content">
        <div class="achievement-toast-icon">
          <img 
            :src="achievementImage" 
            :alt="achievementName"
            @error="useFallbackIcon"
          />
        </div>
        <div class="achievement-toast-text">
          <div class="achievement-toast-title">Поздравляем!</div>
          <div class="achievement-toast-sub">Вы получили достижение</div>
          <div class="achievement-toast-name">{{ achievementName }}</div>
        </div>
        <button @click="close" class="achievement-toast-close">
          <img class="ui-icon" src="/resources/free-icon-font-circle-xmark.png" alt="close" />
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref } from 'vue'
import { normalizeClientAchievementImageUrl } from '../../utils/achievementNotify.js'

const visible = ref(false)
let timeoutId = null

const achievementName = ref('')
const achievementImage = ref('')

const fallbackIcon = '/resources/free-icon-font-medal.png'

const useFallbackIcon = () => {
  achievementImage.value = fallbackIcon
}

const show = (name, imagePath) => {
  if (timeoutId) clearTimeout(timeoutId)

  achievementName.value = name
  const src = normalizeClientAchievementImageUrl(imagePath)
  achievementImage.value = src || fallbackIcon
  
  visible.value = true
  
  timeoutId = setTimeout(() => {
    visible.value = false
  }, 5500)
}

const close = () => {
  if (timeoutId) clearTimeout(timeoutId)
  visible.value = false
}

defineExpose({ show, close })
</script>

<style scoped>
.achievement-toast {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 20000;
  max-width: 320px;
}

.achievement-toast-content {
  display: flex;
  align-items: center;
  gap: 14px;
  background: white;
  border-radius: 16px;
  padding: 14px 16px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  border-left: 4px solid var(--field-border);
}

.achievement-toast-icon {
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #f8f9fa, #eef1f4);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.achievement-toast-icon img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.achievement-toast-text {
  flex: 1;
}

.achievement-toast-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--active, #ea1a86);
  margin-bottom: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.achievement-toast-sub {
  font-size: 12px;
  color: var(--muted-text);
  margin-bottom: 6px;
}

.achievement-toast-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  line-height: 1.3;
}

.achievement-toast-close {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.6;
  transition: opacity 0.2s;
  flex-shrink: 0;
}

.achievement-toast-close:hover {
  opacity: 1;
}

.achievement-toast-close img {
  width: 18px;
  height: 18px;
}

.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease;
}

.slide-fade-enter-from {
  transform: translateX(100%);
  opacity: 0;
}

.slide-fade-leave-to {
  transform: translateX(100%);
  opacity: 0;
}
</style>