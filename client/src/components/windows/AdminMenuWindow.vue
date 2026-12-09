<template>
  <div class="student-shell paper-shell admin-workspace">
    <header class="student-header">
      <div class="student-navigation">
        <button type="button" class="study-brand" @click="currentPage = DictionariesPage" aria-label="VAVEnglish, словари">VAVEnglish</button>
        <nav class="student-tabs" aria-label="Разделы управления">
          <button v-for="section in sections" :key="section.label" type="button"
            :aria-current="currentPage === section.page ? 'page' : undefined"
            @click="currentPage = section.page">{{ section.label }}</button>
        </nav>
        <div class="student-account">
          <button type="button" @click="router.push('/user')">К обучению</button>
          <button type="button" @click="manualWindowRef?.open()">Помощь</button>
          <button type="button" @click="signOut">Выйти</button>
        </div>
      </div>
    </header>
    <main class="student-content">
      <DictionariesPage v-if="currentPage === DictionariesPage" manage-public />
      <component v-else :is="currentPage" />
    </main>
    <ManualWindow ref="manualWindowRef" />
  </div>
</template>

<script setup>
import { ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import DictionariesPage from '../pages/DictionariesPage.vue'
import AdminLessonsPage from '../pages/AdminLessonsPage.vue'
import AdminVoicePage from '../pages/AdminVoicePage.vue'
import ManualWindow from './ManualWindow.vue'
import '../../styles/student.css'
import '../../styles/paper-layout.css'
import '../../styles/admin-shell.css'

const sections = [
  { label: 'Словари', page: DictionariesPage },
  { label: 'Уроки', page: AdminLessonsPage },
  { label: 'Голосовые уроки', page: AdminVoicePage },
]
const router = useRouter()
const manualWindowRef = ref(null)
const props = defineProps({ voice: Boolean })
const currentPage = shallowRef(DictionariesPage)
watch(() => props.voice, voice => { currentPage.value = voice ? AdminVoicePage : DictionariesPage }, { immediate: true })

async function signOut() {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})

  localStorage.removeItem('rememberUser')
  localStorage.removeItem('currentUserId')
  localStorage.removeItem('user')
  router.push('/auth')
}
</script>
