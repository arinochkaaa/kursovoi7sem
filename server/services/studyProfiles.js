import { createHmac, timingSafeEqual } from 'node:crypto'
import { col, fn, Op, UniqueConstraintError } from 'sequelize'

const cookieName = 'vav_session'
const maxAge = 30 * 24 * 60 * 60 * 1000
const sign = value => createHmac('sha256', process.env.SESSION_SECRET || process.env.DB_PASSWORD)
  .update('vavenglish/session/' + value).digest('hex')

export function setStudySession(res, id, remember = false) {
  const value = id + '.' + (Date.now() + maxAge)
  res.cookie(cookieName, value + '.' + sign(value), {
    httpOnly: true, sameSite: 'lax', secure: true, ...(remember ? { maxAge } : {}),
  })
}

export function readStudySession(req) {
  const cookie = (req.get('Cookie') || '').split(/;\s*/).find(value => value.startsWith(cookieName + '='))
  const [id, expiration, signature] = (cookie?.substring(cookieName.length + 1) || '').split('.')
  if (!/^\d+$/.test(id || '') || !(Number(expiration) > Date.now()) || !/^[a-f0-9]{64}$/.test(signature || '')) return null
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id + '.' + expiration))) ? Number(id) : null
}

export const normalizeNickname = value => {
  const nickname = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return nickname !== 'admin' && /^[\p{L}\p{N}_]{3,24}$/u.test(nickname) ? nickname : null
}

const skins = {
  1: { name: 'Очки', price: 20 },
  2: { name: 'Шляпа', price: 35 },
  3: { name: 'Бабочка', price: 45 },
  4: { name: 'Берет', price: 25 },
  5: { name: 'Наушники', price: 35 },
  6: { name: 'Шарф', price: 30 },
  7: { name: 'Корона', price: 65 },
  8: { name: 'Кепка', price: 25 },
  9: { name: 'Ободок с цветком', price: 40 },
  10: { name: 'Вязаная шапка', price: 30 },
  11: { name: 'Монокль', price: 35 },
  12: { name: 'Шапочка выпускника', price: 50 },
  13: { name: 'Наушники с микрофоном', price: 45 },
  14: { name: 'Поварской колпак', price: 30 },
  15: { name: 'Бандана', price: 25 },
}
const backgrounds = {
  1: { name: 'Розовый мел', price: 30, color: 'rose' },
  2: { name: 'Голубое небо', price: 40, color: 'sky' },
  3: { name: 'Лаванда', price: 25, color: 'lavender' },
  4: { name: 'Персик', price: 25, color: 'peach' },
  5: { name: 'Мята', price: 30, color: 'mint' },
  6: { name: 'Лес', price: 45, color: 'forest' },
  7: { name: 'Берег реки', price: 50, color: 'river' },
  8: { name: 'Вишнёвый лес', price: 60, color: 'cherry' },
}

export function mountStudyProfiles(app, context, profileAchievements) {
  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(cookieName, { httpOnly: true, sameSite: 'lax', secure: true })
    res.json({ success: true })
  })

  function signedIn(handler) {
    return async (req, res) => {
      const id = readStudySession(req)
      if (!id) return res.status(401).json({ error: 'Войди в аккаунт заново.' })
      try {
        return await handler(req, res, id, context())
      } catch (error) {
        if (error instanceof UniqueConstraintError) return res.status(409).json({ error: 'Это имя уже занято.' })
        console.error('Ошибка профиля:', error)
        return res.status(500).json({ error: 'Не удалось сохранить данные профиля.' })
      }
    }
  }

  app.put('/api/study/nickname', signedIn(async (req, res, id, db) => {
    const nickname = normalizeNickname(req.body.nickname)
    if (!nickname) return res.status(400).json({ error: 'От 3 до 24 букв, цифр или знаков подчёркивания.' })
    const [profile] = await db.StudyProfiles.findOrCreate({ where: { UserId: id }, defaults: { Nickname: nickname } })
    if (profile.Nickname !== nickname) await profile.update({ Nickname: nickname })
    res.json({ nickname })
  }))

  app.get('/api/study/profile', signedIn(async (req, res, id, db) => {
    const [profile, items, connections] = await Promise.all([
      db.StudyProfiles.findByPk(id),
      db.StudyRewards.findAll({ where: { UserId: id, Kind: ['skin', 'background'] } }),
      db.StudyFriends.findAll({ where: { [Op.or]: [{ FirstId: id }, { SecondId: id }] } }),
    ])
    const friends = []
    for (const connection of connections) {
      const other = connection.FirstId === id ? connection.SecondId : connection.FirstId
      const friend = await db.StudyProfiles.findByPk(other)
      if (friend) friends.push({
        id: other, nickname: friend.Nickname, skin: friend.Skin, accepted: connection.Accepted,
        incoming: connection.RequestedBy !== id,
      })
    }
    res.json({ nickname: profile?.Nickname || '', skin: profile?.Skin || 0, owned: items.filter(item => item.Kind === 'skin').map(item => item.TargetId),
      background: profile?.Background || 0, ownedBackgrounds: items.filter(item => item.Kind === 'background').map(item => item.TargetId),
      skins, backgrounds, friends })
  }))

  app.put(['/api/study/skin', '/api/study/background'], signedIn(async (req, res, id, db) => {
    const isBackground = req.path.endsWith('/background')
    const kind = isBackground ? 'background' : 'skin'
    const catalog = isBackground ? backgrounds : skins
    const skin = Number(req.body[kind])
    if (!Number.isInteger(skin) || (skin !== 0 && !Object.hasOwn(catalog, skin))) {
      return res.status(400).json({ error: 'Такого предмета нет.' })
    }
    const result = await db.sequelize.transaction(async transaction => {
      await db.sequelize.query(`
        DECLARE @result int;
        EXEC @result = sp_getapplock @Resource = :resource, @LockMode = 'Exclusive', @LockTimeout = 5000;
        IF @result < 0 THROW 50001, 'Could not lock profile', 1;
      `, { replacements: { resource: 'study-' + id }, transaction })
      const profile = await db.StudyProfiles.findByPk(id, { transaction })
      if (!profile) return 'Сначала выбери ник.'
      if (skin) {
        const where = { UserId: id, Kind: kind, TargetId: skin }
        if (!await db.StudyRewards.findOne({ where, transaction })) {
          const balance = await db.StudyRewards.sum('Amount', {
            where: { UserId: id, Kind: ['lesson', 'module', 'voice', 'dictionary', 'skin', 'background'] }, transaction,
          })
          if ((balance || 0) < catalog[skin].price) return 'Пока не хватает алмазов.'
          await db.StudyRewards.create({ ...where, Amount: -catalog[skin].price }, { transaction })
        }
      }
      await profile.update(isBackground ? { Background: skin } : { Skin: skin }, { transaction })
      return null
    })
    if (result) return res.status(400).json({ error: result })
    res.json({ [kind]: skin })
  }))

  app.get('/api/study/friends/search', signedIn(async (req, res, id, db) => {
    const prefix = typeof req.query.q === 'string' ? req.query.q.trim().replace(/^@/, '').toLowerCase() : ''
    if (!/^[\p{L}\p{N}_]{2,24}$/u.test(prefix)) return res.json([])
    const profiles = await db.StudyProfiles.findAll({
      where: { UserId: { [Op.ne]: id }, Nickname: { [Op.like]: prefix.replace(/_/g, '[_]') + '%' } },
      attributes: ['Nickname', 'Skin'],
      order: [['Nickname', 'ASC']],
      limit: 8,
    })
    res.json(profiles.map(profile => ({ nickname: profile.Nickname, skin: profile.Skin })))
  }))

  app.post('/api/study/friends', signedIn(async (req, res, id, db) => {
    const nickname = normalizeNickname(req.body.nickname)
    const target = nickname && await db.StudyProfiles.findOne({ where: { Nickname: nickname } })
    if (!target || target.UserId === id) return res.status(404).json({ error: 'Друг с таким ником не найден.' })
    if (!await db.StudyProfiles.findByPk(id)) return res.status(400).json({ error: 'Сначала выбери ник.' })
    const where = { FirstId: Math.min(id, target.UserId), SecondId: Math.max(id, target.UserId) }
    if (req.body.accept === true) {
      const [updated] = await db.StudyFriends.update({ Accepted: true }, { where: { ...where, RequestedBy: target.UserId } })
      if (!updated) return res.status(409).json({ error: 'Эта заявка уже отменена.' })
      return res.json({ success: true, accepted: true, nickname: target.Nickname })
    }
    const [connection] = await db.StudyFriends.findOrCreate({ where, defaults: { RequestedBy: id } })
    let accepted = Boolean(connection.Accepted)
    if (connection.RequestedBy !== id && !accepted) {
      const [updated] = await db.StudyFriends.update({ Accepted: true }, { where: { ...where, RequestedBy: target.UserId } })
      if (!updated) return res.status(409).json({ error: 'Эта заявка уже отменена.' })
      accepted = true
    }
    res.json({ success: true, accepted, nickname: target.Nickname })
  }))

  app.delete('/api/study/friends/:id', signedIn(async (req, res, id, db) => {
    const target = Number(req.params.id)
    if (!Number.isSafeInteger(target) || target <= 0 || target === id) return res.sendStatus(400)
    const removed = await db.StudyFriends.destroy({
      where: { FirstId: Math.min(id, target), SecondId: Math.max(id, target), RequestedBy: id, Accepted: false },
    })
    if (!removed) return res.status(409).json({ error: 'Эта заявка уже обработана.' })
    res.json({ success: true })
  }))

  app.get('/api/study/friends/:id', signedIn(async (req, res, id, db) => {
    const target = Number(req.params.id)
    if (!Number.isSafeInteger(target) || target <= 0) return res.sendStatus(404)
    const friendship = await db.StudyFriends.findOne({
      where: { FirstId: Math.min(id, target), SecondId: Math.max(id, target), Accepted: true },
    })
    const account = await db.Users.findByPk(target, { attributes: ['Name', 'Email'] })
    if (!account || (!friendship && !account.Email.endsWith('@ranking-demo.invalid'))) return res.sendStatus(404)
    const [profile, exercises, modules, points, words, voiceLessons] = await Promise.all([
      db.StudyProfiles.findByPk(target),
      db.GrammarProgresses.count({ where: { UserId: target }, distinct: true, col: 'TaskId' }),
      db.StudyRewards.count({ where: { UserId: target, Kind: 'module' } }),
      db.StudyRewards.findOne({
        attributes: [[fn('SUM', fn('COALESCE', col('Points'), col('Amount'))), 'total']],
        where: { UserId: target, Kind: ['lesson', 'module', 'voice', 'dictionary', 'demo'] },
        raw: true,
      }),
      db.LexiconProgresses.count({ where: { UserId: target, ProgressCount: { [Op.gte]: 5 } }, distinct: true, col: 'WordId' }),
      db.VoiceProgress.count({ where: { UserId: target }, distinct: true, col: 'LessonId' }),
    ])
    if (!profile) return res.sendStatus(404)
    const achievements = await profileAchievements(db, target)
    res.json({ id: target, nickname: profile.Nickname, name: account.Name, skin: profile.Skin, ...achievements,
      background: backgrounds[profile.Background]?.color || 'lime', exercises, modules, words, voiceLessons, points: points?.total ?? 0 })
  }))
}
