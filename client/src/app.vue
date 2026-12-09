<template>
  <div id="app">
    <router-view />
    <SpeechBear />
    <AchievementNotification ref="achievementNotification" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import SpeechBear from './components/SpeechBear.vue'
import AchievementNotification from './components/windows/AchievementNotification.vue'
import { normalizeClientAchievementImageUrl } from './utils/achievementNotify.js'

const achievementNotification = ref(null)

const openAchievementToast = (name, imagePath) => {
  achievementNotification.value?.show(name, normalizeClientAchievementImageUrl(imagePath))
}

const onShowAchievementEvent = (e) => {
  const d = e.detail || {}
  openAchievementToast(d.name, d.imagePath)
}

onMounted(() => {
  window.showAchievementNotification = (name, imagePath) => {
    openAchievementToast(name, imagePath)
  }
  window.addEventListener('show-achievement', onShowAchievementEvent)
})

onUnmounted(() => {
  window.removeEventListener('show-achievement', onShowAchievementEvent)
  try {
    delete window.showAchievementNotification
  } catch {
    window.showAchievementNotification = undefined
  }
})
</script>
<style>
#app {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
</style>