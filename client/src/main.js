// -точка входа vue
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './app.vue'
import router from './router'
import './theme.css'
import './styles/admin-shell.css'
import './styles/ui-kit.css'

const pinia = createPinia()
const app = createApp(App)

app.use(pinia)
app.use(router)
app.mount('#app')

window.showAchievement = (name, imagePath) => {
  const event = new CustomEvent('show-achievement', { detail: { name, imagePath } })
  window.dispatchEvent(event)
}