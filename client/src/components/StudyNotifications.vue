<template>
  <div ref="root" class="study-notifications" @keydown.esc.stop="close">
    <button ref="bell" type="button" class="notification-bell" :aria-expanded="open"
      :aria-label="unread ? `Уведомления, новых: ${unread}` : 'Уведомления'" @click="toggle">
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
        stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      <span v-if="unread" class="unread-count" aria-hidden="true">{{ unread }}</span>
    </button>
    <section v-if="open" class="notification-panel" aria-label="История уведомлений">
      <header>
        <strong>Уведомления</strong>
        <button v-if="entries.length" type="button" class="btn-outline" @click="clear">Очистить</button>
      </header>
      <ul v-if="entries.length">
        <li v-for="entry in entries" :key="entry.id">
          <strong>{{ entry.title }}</strong>
          <span>{{ entry.text }}</span>
          <time :datetime="entry.date">{{ dateFormat.format(new Date(entry.date)) }}</time>
        </li>
      </ul>
      <p v-else>Уведомлений пока нет.</p>
    </section>
  </div>
  <Teleport to="body">
    <aside v-if="toast.length" class="notification-toast">
      <div role="status">
        <p v-for="entry in toast" :key="entry.id"><strong>{{ entry.title }}</strong> · {{ entry.text }}</p>
      </div>
      <button type="button" class="btn-outline" aria-label="Закрыть уведомление" @click="dismiss">×</button>
    </aside>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({ userId: String, snapshot: Object })
const storageKey = `vavenglish.notifications.${props.userId}`
let saved
try { saved = JSON.parse(localStorage.getItem(storageKey)) } catch {}
let previous = saved?.snapshot
const entries = ref(saved?.entries || [])
const unread = ref(saved?.unread || 0)
const toast = ref([])
const open = ref(false)
const root = ref(null)
const bell = ref(null)
const dateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' })
let toastTimer

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ snapshot: previous, entries: entries.value, unread: unread.value }))
  } catch {}
}

function dismiss() {
  clearTimeout(toastTimer)
  toast.value = []
}

watch(() => props.snapshot, current => {
  if (!current) return
  const changes = []
  const date = new Date().toISOString()
  const add = (title, text) => changes.push({ id: crypto.randomUUID(), title, text, date })
  if (previous) {
    if (current.points > previous.points) add('Начислены баллы', `+${current.points - previous.points}`)
    if (current.step > previous.step) add('Новый ранг', current.rank)
    const known = new Set(previous.awards)
    for (const award of current.awards) {
      if (!known.has(award.id)) add('Новое достижение', award.name)
    }
  }
  previous = {
    points: current.points,
    step: current.step,
    awards: [...new Set([...(previous?.awards || []), ...current.awards.map(award => award.id)])],
  }
  if (changes.length) {
    entries.value = [...changes, ...entries.value].slice(0, 100)
    if (!open.value) unread.value = Math.min(100, unread.value + changes.length)
    toast.value = [...toast.value, ...changes].slice(-4)
    clearTimeout(toastTimer)
    toastTimer = setTimeout(dismiss, 6500)
  }
  persist()
}, { immediate: true })

function toggle() {
  open.value = !open.value
  if (open.value) {
    unread.value = 0
    dismiss()
    persist()
  }
}

function clear() {
  entries.value = []
  unread.value = 0
  dismiss()
  persist()
  bell.value?.focus()
}

function close() {
  if (!open.value) return
  open.value = false
  bell.value?.focus()
}

function outside(event) {
  if (!root.value?.contains(event.target)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', outside))
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside)
  dismiss()
})
</script>

<style scoped>
.study-notifications { position: relative; }
.notification-bell { position: relative; display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%; background: #efe3d1; color: var(--text); cursor: pointer; }
.notification-bell:is(:hover, [aria-expanded="true"]) { background: #f6dce9; }
.unread-count { position: absolute; top: -5px; right: -5px; min-width: 17px; padding: 1px 3px; border-radius: 99px; background: var(--active); color: white; font-size: 11px; }
.notification-panel, .notification-toast { border: 1px solid #e8cdbb; border-radius: 18px; background: #fffaf3; color: #282520; box-shadow: 0 12px 30px rgb(52 31 19 / 16%); }
.notification-panel { position: absolute; right: 0; top: calc(100% + 10px); z-index: 20; width: min(335px, calc(100vw - 32px)); padding: 14px; }
.notification-panel header, .notification-toast { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.notification-panel ul { list-style: none; padding: 0; margin: 10px 0 0; max-height: min(52vh, 360px); overflow: auto; }
.notification-panel li { display: grid; gap: 4px; padding: 10px 2px; border-top: 1px solid #eadbce; overflow-wrap: anywhere; }
.notification-panel time { font-size: 12px; color: #64584f; }
.notification-toast { position: fixed; inset: auto 16px 16px auto; z-index: 1100; max-width: min(400px, calc(100vw - 32px)); padding: 14px; }
.notification-toast p { margin: 0; }
.notification-toast p + p { margin-top: 6px; }
</style>
