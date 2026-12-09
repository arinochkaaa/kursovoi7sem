<template>
  <div class="admin-voice-container">
    <div class="page-header page-header--simple"><h2>Прогресс</h2></div>
    <div class="two-columns">
      <div class="left-column">
        <div class="rating-card">
          <h3>Личная статистика</h3>
          <div class="summary-grid">
            <div class="summary-item">
              <div class="summary-label">Всего слов</div>
              <div class="summary-value">{{ summary.wordsTotal }}</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Слов за сегодня</div>
              <div class="summary-value">{{ summary.wordsToday }}</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Всего предложений</div>
              <div class="summary-value">{{ summary.tasksTotal }}</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Предложений за сегодня</div>
              <div class="summary-value">{{ summary.tasksToday }}</div>
            </div>
          </div>
        </div>

        <!-- Голосовые уроки -->
        <div class="rating-card voice-stats">
          <h3>Разговорная практика</h3>
          <div class="voice-average">
            <span class="label">Средний уровень прохождения голосовых уроков:</span>
            <strong class="kit-number" :class="getVoiceGradeClass(voiceAverage)">{{ voiceAverage }}%</strong>
          </div>
        </div>

      </div>

      <!-- Правая колонка - графики -->
      <div class="right-column">
        <div class="chart-card">
          <h3>Личная статистика по словам</h3>
          <p v-if="graphError" role="status">Не удалось загрузить график. <button type="button" class="btn-outline" @click="refreshDashboard">Повторить</button></p>
          <div class="chart-container">
            <canvas ref="lexiconChart"></canvas>
          </div>
        </div>
        <div class="chart-card">
          <h3>Личная статистика по предложениям</h3>
          <div class="chart-container">
            <canvas ref="grammarChart"></canvas>
          </div>
        </div>
      </div>
    </div>

    <!-- Модальное окно для ошибок -->
    <ErrorWindow ref="errorModal" />
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick, onUnmounted } from 'vue'
import { Chart, registerables } from 'chart.js'
import ErrorWindow from '../windows/ErrorWindow.vue'
Chart.register(...registerables)

// -главная: статистика и графики
const errorModal = ref(null)
const showError = (msg) => errorModal.value?.open(msg)

const voiceAverage = ref(0)
const summary = ref({ wordsTotal: 0, tasksTotal: 0, wordsToday: 0, tasksToday: 0 })
const wordsByDay = ref([])
const tasksByDay = ref([])
const graphLabels = ref([])
const graphError = ref(false)

const lexiconChart = ref(null)
const grammarChart = ref(null)
let lexiconChartInstance = null
let grammarChartInstance = null

const props = defineProps({ profileUserId: Number })
const currentUserId = () => props.profileUserId ?? localStorage.getItem('currentUserId')

const getVoiceGradeClass = (grade) => {
  if (grade >= 80) return 'grade-good'
  if (grade >= 50) return 'grade-middle'
  return 'grade-bad'
}

const loadSummary = async () => {
  const uid = currentUserId()
  if (!uid) return
  try {
    const res = await fetch(`/api/statistics/summary/${uid}`)
    if (!res.ok) throw new Error()
    const data = await res.json()
    summary.value = {
      wordsTotal: data.wordsTotal || 0,
      tasksTotal: data.tasksTotal || 0,
      wordsToday: data.wordsToday || 0,
      tasksToday: data.tasksToday || 0
    }
  } catch {
    summary.value = { wordsTotal: 0, tasksTotal: 0, wordsToday: 0, tasksToday: 0 }
  }
}

const loadGraph = async () => {
  const uid = currentUserId()
  if (!uid) return
  try {
    const res = await fetch(`/api/statistics/graph/${uid}`)
    if (!res.ok) throw new Error()
    const data = await res.json()
    wordsByDay.value = data.wordsByDay || []
    tasksByDay.value = data.tasksByDay || []
    graphLabels.value = data.labels || []
    graphError.value = false
  } catch {
    wordsByDay.value = []
    tasksByDay.value = []
    graphLabels.value = []
    graphError.value = true
  }
}

const loadVoiceAverage = async () => {
  const uid = currentUserId()
  if (!uid) return
  try {
    const res = await fetch(`/api/voice/average/${uid}`)
    const data = await res.json()
    voiceAverage.value = data.average || 0
  } catch {
    voiceAverage.value = 0
  }
}

const renderCharts = () => {
  if (!lexiconChart.value || !grammarChart.value) return
  if (lexiconChartInstance) lexiconChartInstance.destroy()
  if (grammarChartInstance) grammarChartInstance.destroy()

  if (graphError.value) return
  const labels = [...graphLabels.value]
  let w = [...wordsByDay.value]
  let t = [...tasksByDay.value]

  while (w.length < labels.length) w.push(0)
  while (t.length < labels.length) t.push(0)

  lexiconChartInstance = new Chart(lexiconChart.value, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Правильных ответов (слова)',
        data: w.slice(0, labels.length),
        borderColor: '#EA1A86',
        backgroundColor: 'rgba(234,26,134,0.10)',
        tension: 0.4,
        fill: true
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }
  })

  grammarChartInstance = new Chart(grammarChart.value, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Правильных ответов (предложения)',
        data: t.slice(0, labels.length),
        backgroundColor: '#C3FF00',
        borderRadius: 8
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } }, scales: { y: { beginAtZero: true } } }
  })
}

const refreshDashboard = async () => {
  await Promise.all([loadSummary(), loadGraph(), loadVoiceAverage()])
  await nextTick()
  renderCharts()
}

onMounted(refreshDashboard)
onUnmounted(() => {
  lexiconChartInstance?.destroy()
  grammarChartInstance?.destroy()
})
</script>

<style scoped>
.two-columns {
  display: flex;
  gap: 24px;
}
.left-column {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.right-column {
  width: 450px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.rating-card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.08);
}
.rating-card h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 16px;
  text-align: center;
}
.rating-controls {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-bottom: 16px;
}
.rating-btn {
  padding: 6px 16px;
  background: transparent;
  border: 1px solid #000;
  border-radius: 20px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.3s;
}
.rating-btn.active {
  background: var(--active);
  color: white;
  border: 0cm;
}
.rating-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.rating-table th {
  text-align: left;
  padding: 8px;
  background: #f8f9fa;
  color: var(--muted-text);
  font-weight: 500;
}
.rating-table td {
  padding: 6px 8px;
  border-bottom: 1px solid #f0f0f0;
}
.rating-table td.center {
  text-align: center;
}

.leaderboards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}
.leaderboard-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  margin: 6px 0 10px;
}

.summary-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.summary-item {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 12px;
}
.summary-label {
  font-size: 12px;
  color: var(--muted-text);
  margin-bottom: 6px;
}
.summary-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
}
.chart-card {
  background: white;
  border-radius: 20px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.08);
}
.chart-card h3 {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 16px;
  text-align: center;
}
.chart-container {
  height: 200px;
  position: relative;
}
.achievements-section {
  margin-top: 28px;
  background: white;
  border-radius: 20px;
  padding: 22px 24px 28px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.08);
}
.achievements-section h3 {
  font-size: 17px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 8px;
  text-align: center;
}
.achievements-hint {
  font-size: 12px;
  color: #888;
  text-align: center;
  margin-bottom: 18px;
}
.achievements-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 18px;
  justify-content: center;
}
.achievement-item {
  text-align: center;
  width: 92px;
  transition: transform 0.2s, opacity 0.2s;
}
.achievement-item.locked {
  opacity: 0.42;
  filter: grayscale(1);
}
.achievement-item.unlocked {
  opacity: 1;
  filter: none;
}
.achievement-item.unlocked .achievement-icon {
  box-shadow: 0 0 0 2px rgba(0,188,212,0.45);
}
.achievement-item:hover {
  transform: translateY(-3px);
}
.achievement-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto 8px;
  background: linear-gradient(145deg, #f8f9fa, #eef1f4);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.achievement-img {
  width: 40px;
  height: 40px;
  object-fit: contain;
  display: block;
}
.achievement-name {
  font-size: 10px;
  color: #555;
  display: block;
  line-height: 1.25;
  hyphens: auto;
}
.voice-stats {
  background: #fff;
}
.voice-average {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 18px;
  margin: 15px 0;
  padding: 10px;
  background: white;
  border-radius: 40px;
}
.voice-average .label {
  font-weight: 500;
  color: #2c3e50;
}
.voice-average strong {
  font-size: 28px;
  font-weight: bold;
}
.voice-average .grade-good { color: #000; }
.voice-average .grade-middle { color: #000; }
.voice-average .grade-bad { color: #000; }
.voice-hint {
  font-size: 11px;
  color: var(--muted-text);
  text-align: center;
  margin-top: 8px;
}
.two-columns { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.left-column, .right-column { display: grid; width: auto; gap: 16px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.left-column { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); }
.rating-card h3 { text-align: left; }
.leaderboard-card { margin-top: 16px; }
@media (max-width: 740px) {
  .left-column, .right-column { grid-template-columns: minmax(0, 1fr); }
}
</style>