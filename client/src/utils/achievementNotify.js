// -нормализация url картинки достижения (/resources)
export function normalizeClientAchievementImageUrl(raw) {
  let p = String(raw || '').trim()
  if (!p) return ''
  if (/^https?:\/\//i.test(p) || p.startsWith('data:')) return p
  if (p.startsWith('/Resources/')) {
    p = '/resources/' + p.slice('/Resources/'.length)
  } else if (p.startsWith('/RESOURCES/')) {
    p = '/resources/' + p.slice('/RESOURCES/'.length)
  }
  if (!p.startsWith('/')) p = `/${p.replace(/^\/+/, '')}`
  return p
}

const snapKey = (uid) => `vavAchUnlocked_${uid}`

// -тосты при новых достижениях (sessionstorage)
export function notifyAchievementsFromServerList(userId, achievementsList) {
  const uid = String(userId || '')
  if (!uid || !Array.isArray(achievementsList)) return

  const key = snapKey(uid)
  let prev = null
  try {
    const raw = sessionStorage.getItem(key)
    if (raw != null) prev = new Set(JSON.parse(raw))
  } catch {
    prev = null
  }

  const nowUnlocked = achievementsList.filter((a) => a.unlocked).map((a) => a.id)

  if (prev === null) {
    sessionStorage.setItem(key, JSON.stringify(nowUnlocked))
    return
  }

  for (const a of achievementsList) {
    if (a.unlocked && !prev.has(a.id) && typeof window.showAchievementNotification === 'function') {
      window.showAchievementNotification(a.name, normalizeClientAchievementImageUrl(a.photoPath))
    }
  }

  sessionStorage.setItem(key, JSON.stringify(nowUnlocked))
}
