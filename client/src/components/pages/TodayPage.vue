<template>
  <section class="today-page">
    <h1 class="paper-title">Сегодня</h1>
    <section class="today-continue paper-card">
      <img class="today-book" src="/resources/today/book.png" alt="" />
      <div>
        <p class="today-label">{{ recent ? 'Последняя тренировка' : 'Начать занятие' }}</p>
        <h2>{{ recent?.title || 'Практика английского' }}</h2>
      </div>
      <button type="button" class="btn btn-accent" @click="$emit('open', recent?.section || 'lexicon', true)">
        {{ recent ? 'Продолжить урок' : 'Начать тренировку' }} <span aria-hidden="true">→</span>
      </button>
      <img class="today-strokes" src="/resources/today/strokes.png" alt="" />
    </section>

    <div class="today-practices">
      <button v-for="item in practices" :key="item.id" type="button" class="paper-card practice-card"
        @click="$emit('open', item.id)">
        <img :src="item.icon" alt="" />
        <strong>{{ item.title }}</strong>
        <span class="practice-arrow" aria-hidden="true">→</span>
      </button>
    </div>

    <section class="today-progress paper-card" aria-label="Дневная цель и общий прогресс">
      <button type="button" class="today-chart-link" aria-label="Открыть прогресс" @click="$emit('open', 'progress')">
        <img src="/resources/today/chart.png" alt="" />
      </button>
      <button type="button" class="today-repeat" @click="$emit('open', 'lexicon')">
        <span>Цель на сегодня <strong class="kit-number">{{ stats.wordsToday ?? 0 }} / {{ dailyWordGoal }}</strong></span>
        <progress :value="Math.min(stats.wordsToday ?? 0, dailyWordGoal)" :max="dailyWordGoal" aria-label="Прогресс дневной цели"></progress>
      </button>
      <div class="today-metric"><strong class="kit-number">{{ stats.wordsTotal ?? '—' }}</strong><span>слов повторено всего</span></div>
      <div class="today-metric"><strong class="kit-number">{{ stats.tasksTotal ?? '—' }}</strong><span>заданий всего</span></div>
      <div class="today-metric"><strong class="kit-number">{{ voiceAverage == null ? '—' : voiceAverage + '%' }}</strong><span>голосовая практика за всё время</span></div>
    </section>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'

defineProps({ recent: Object })
defineEmits(['open'])
const stats = ref({})
const voiceAverage = ref(null)
const dailyWordGoal = ref(50)
const practices = [
  { id: 'lexicon', title: 'Лексика', icon: '/resources/today/lexicon.png' },
  { id: 'grammar', title: 'Грамматика', icon: '/resources/today/grammar.png' },
]

async function read(path) {
  const response = await fetch(path)
  return response.ok ? response.json() : null
}

onMounted(async () => {
  const userId = localStorage.getItem('currentUserId')
  if (!userId) return
  const uid = encodeURIComponent(userId)
  const showStats = read(`/api/statistics/summary/${uid}`).then(data => { if (data) stats.value = data })
  const showVoiceAverage = read(`/api/voice/average/${uid}`).then(data => {
    if (Number.isFinite(data?.average)) voiceAverage.value = data.average
  })
  const showGoal = read(`/api/auth/user/${uid}/settings`).then(data => {
    dailyWordGoal.value = data?.settings?.dailyWordGoal ?? 50
  })
  await Promise.allSettled([showStats, showVoiceAverage, showGoal])
})
</script>
