import { createRouter, createWebHistory } from 'vue-router'
import AuthWindow from './components/pages/AuthWindow.vue'
import UserMenuWindow from './components/pages/UserMenuWindow.vue'
import AdminMenuWindow from './components/windows/AdminMenuWindow.vue'
import RegistrationWindow from './components/pages/RegistrationWindow.vue'
import ConfirmRegistrationWindow from './components/windows/ConfirmRegistrationWindow.vue'
import ManualWindow from './components/windows/ManualWindow.vue'

const routes = [
  { path: '/', redirect: '/auth' },
  { path: '/auth', name: 'auth', component: AuthWindow },
  { path: '/register', name: 'register', component: RegistrationWindow },
  { path: '/confirm', name: 'confirm', component: ConfirmRegistrationWindow },
  { path: '/user', name: 'user', component: UserMenuWindow },
  { path: '/admin', name: 'admin', component: AdminMenuWindow },
   { path: '/voice', redirect: '/user' },
    { path: '/admin/voice', name: 'adminVoice', component: AdminMenuWindow, props: { voice: true } }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(async to => {
  if (!['user', 'admin', 'adminVoice'].includes(to.name)) return true
  try {
    const response = await fetch('/api/auth/session')
    if (!response.ok) return '/auth'
    const { user } = await response.json()
    localStorage.setItem('currentUserId', user.id)
    localStorage.setItem('user', JSON.stringify(user))
    if (to.name !== 'user' && !user.isAdmin) return '/user'
    return true
  } catch {
    return '/auth'
  }
})

export default router