// -фасад бд: контекст, unit of work, начальное заполнение
import { MyDbContext } from './MyDbContext.js'
import { UnitOfWork } from './UnitOfWork.js'
import { Hash } from '../services/Hash.js'

const PHOTO_PATHS = [
  '/resources/medal.png', '/resources/medal.png', '/resources/kubok.png',
  '/resources/kubok.png', '/resources/crown.png', '/resources/crown.png',
  '/resources/like.png', '/resources/like.png', '/resources/lens.png',
  '/resources/lens.png', '/resources/skeleton.png', '/resources/skeleton.png',
  '/resources/clock.png', '/resources/sandglass.png', '/resources/atom.png'
]

// -путь к /resources для картинок достижений
function normalizeStoredAchievementPath(stored, fallbackPath) {
  let s = String(stored ?? '').trim()
  if (!s) return fallbackPath
  if (/^https?:\/\//i.test(s) || s.startsWith('data:')) return s
  if (s.startsWith('/Resources/')) return '/resources/' + s.slice('/Resources/'.length)
  if (s.startsWith('/RESOURCES/')) return '/resources/' + s.slice('/RESOURCES/'.length)
  if (s.startsWith('/resources/')) return s
  if (!s.startsWith('/')) return `/resources/${s.replace(/^\/+/, '')}`
  return s
}

const ACHIEVEMENT_NAMES = [
  '100 правильных ответов по лексикону',
  '100 правильных ответов по грамматике',
  '1000 правильных ответов по лексикону',
  '1000 правильных ответов по грамматике',
  '5000 правильных ответов по лексикону',
  '5000 правильных ответов по грамматике',
  '100 правильных ответов по лексикону за день',
  '100 правильных ответов по грамматике за день',
  '500 правильных ответов по лексикону за день',
  '500 правильных ответов по грамматике за день',
  '1000 правильных ответов по лексикону за день',
  '1000 правильных ответов по грамматике за день',
  '7 дней активности подряд',
  '15 дней активности подряд',
  '30 дней активности подряд'
]

class Database {
  constructor() {
    const context = new MyDbContext()
    this._unitOfWork = new UnitOfWork(context)
  }

  async createAdmin() {
    const emailExists = await this._unitOfWork.repositoryUser.emailExists('admin')
    
    if (!emailExists) {
      const user = {
        Name: 'admin',
        Email: 'admin',
        Password: Hash.hashing('admin'),
        IsAdmin: true,
        IdEnableLesson: 1
      }
      await this._unitOfWork.repositoryUser.add(user)
      await this._unitOfWork.save()
      console.log('admin user created')
    }
  }

  async fillAchievements() {
    const achievements = await this._unitOfWork.repositoryAchievement.getAll()
    
    if (achievements.length === 0) {
      for (let i = 0; i < ACHIEVEMENT_NAMES.length; i++) {
        await this._unitOfWork.repositoryAchievement.add({
          Name: ACHIEVEMENT_NAMES[i],
          PhotoPath: PHOTO_PATHS[i]
        })
      }
      await this._unitOfWork.save()
      console.log('achievements seeded')
    }
  }

  // -синхронизация путей картинок достижений в бд
  async syncAchievementPhotoPaths() {
    const rows = await this._unitOfWork.repositoryAchievement.getAll()
    const sorted = [...rows].sort((a, b) => (a.Id || 0) - (b.Id || 0))
    let updated = 0
    for (let i = 0; i < sorted.length; i++) {
      const row = sorted[i]
      const cur = row.PhotoPath == null ? '' : String(row.PhotoPath).trim()
      const fallback = PHOTO_PATHS[Math.min(i, PHOTO_PATHS.length - 1)] || '/resources/medal.png'
      const next = normalizeStoredAchievementPath(cur, fallback)
      if (next !== cur) {
        await row.update({ PhotoPath: next })
        updated++
      }
    }
    if (updated > 0) {
      console.log(`achievement photo paths updated: ${updated}`)
    }
  }
}

export { Database }