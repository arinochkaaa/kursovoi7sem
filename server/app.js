import { mountStudyProfiles, normalizeNickname, readStudySession, setStudySession } from './services/studyProfiles.js'
import { Op } from 'sequelize'
import { saveStudyAnswer, saveVoiceProgress, saveWordProgress, syncDictionaryReward, studyStandings } from './services/studyRewards.js'
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import { initializeDatabase } from './config/database.js'
import { Database } from './database/Database.js'
import { Hash } from './services/Hash.js'
import { MailTransfer } from './services/MailTransfer.js'
import { mountConversation, mountSynthesis, mountTranscription } from './services/Conversation.js'


const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const port = process.env.PORT || 3000

app.use(cors())
app.use(express.json())
mountConversation(app, async id => {
  const lesson = await db._unitOfWork._myDbContext.VoiceLessons.findByPk(id)
  return lesson?.Text
}, id => db._unitOfWork._myDbContext.VoiceQuestions.findByPk(id))
mountSynthesis(app)
mountTranscription(app, express.raw({ type: ['audio/webm', 'audio/mp4', 'audio/ogg'], limit: '4mb' }))

const publicResourcesDir = path.join(__dirname, '..', 'client', 'public', 'resources')
app.use('/resources', express.static(publicResourcesDir))
app.use('/Resources', express.static(publicResourcesDir))

let db
mountStudyProfiles(app, () => db._unitOfWork._myDbContext, loadProfileAchievements)

const pendingEmailCodes = new Map()

function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

async function startServer() {
  try {
    await initializeDatabase()
    console.log('База данных готова')

    db = new Database()
    await db._unitOfWork._myDbContext.initialize()
    console.log('Таблицы Sequelize синхронизированы с БД')

    await db.createAdmin()
    await db.fillAchievements()
    await db.syncAchievementPhotoPaths()
    console.log('Начальные данные загружены')
    
    app.listen(port, '0.0.0.0', () => {
      console.log(`Сервер слушает 0.0.0.0:${port} (в Docker SPA открывайте через прокси: https://vavenglish/)`)
    })
  } catch (error) {
    console.error('Ошибка запуска сервера:', error)
    process.exitCode = 1
  }
}

startServer()

function toPlain(model) {
  return model && typeof model.toJSON === 'function' ? model.toJSON() : model
}

function dictionaryToClient(d) {
  const j = toPlain(d)
  return { id: j.Id, name: j.Name, creatorId: j.CreatorId, isPublic: Boolean(j.Creator?.IsAdmin) }
}

function wordToClient(w) {
  const j = toPlain(w)
  return {
    id: j.Id,
    englishSpelling: j.EnglishSpelling,
    transcription: j.Transcription || '',
    russianSpelling: j.RussianSpelling,
    description: j.Description || ''
  }
}

const gapTypes = new Set(['article', 'irregular', 'grammar-word'])

function gapAnswer(sentence, prompt) {
  const parts = prompt.split('___')
  if (parts.length !== 2) return ''
  const [before, after] = parts
  if (!sentence.startsWith(before) || !sentence.endsWith(after)) return ''
  return sentence.slice(before.length, sentence.length - after.length).trim()
}

function taskFromRequest(body) {
  const { englishSentence, russianSentence, exerciseType = 'sentence', gapPrompt } = body || {}
  if (typeof englishSentence !== 'string' || typeof russianSentence !== 'string' ||
      !englishSentence.trim() || !russianSentence.trim()) return null
  const EnglishSentence = englishSentence.trim()
  const RussianSentence = russianSentence.trim()
  const task = { EnglishSentence, RussianSentence, ExerciseType: exerciseType, GapPrompt: null }
  if (exerciseType === 'sentence') return task
  if (!gapTypes.has(exerciseType) || typeof gapPrompt !== 'string' || gapPrompt.length > 1000) return null
  task.GapPrompt = gapPrompt.trim()
  return gapAnswer(EnglishSentence, task.GapPrompt) ? task : null
}

function taskToClient(t) {
  const j = toPlain(t)
  return {
    id: j.Id,
    lessonId: j.LessonId,
    englishSentence: j.EnglishSentence,
    russianSentence: j.RussianSentence,
    exerciseType: j.ExerciseType || 'sentence',
    gapPrompt: j.GapPrompt,
    gapAnswer: j.GapPrompt ? gapAnswer(j.EnglishSentence, j.GapPrompt) : null,
  }
}

function lessonToClient(lesson) {
  const j = toPlain(lesson)
  return {
    id: j.Id,
    name: j.Name,
    moduleId: j.ModuleId ?? null,
    theory: j.Theory || '',
    passingPercent: Number(j.PassingPercent ?? 70),
    tasks: (j.Tasks || []).map(taskToClient)
  }
}

function clientLearningModeToDbString(v) {
  const n = Number(v)
  if (n === 0 || n === 1 || n === 2) return String(n)
  return '1'
}

function dbLearningModeToClient(v) {
  if (v === null || v === undefined) return 1
  const s = String(v).trim()
  if (/^[012]$/.test(s)) return parseInt(s, 10)
  if (s === 'sequential') return 0
  if (s === 'spaced') return 1
  return 1
}

app.get('/', (req, res) => {
  res.type('html').send(
    '<!DOCTYPE html><meta charset="utf-8"><title>VAVEnglish API</title>' +
    '<p>Здесь работает только REST API. Откройте приложение (SPA): ' +
    '<a href="https://vavenglish/">https://vavenglish/</a></p>' +
    '<p><a href="/api/health">/api/health</a></p>'
  )
})

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' })
})

// -регистрация
app.post('/api/auth/register', async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Укажи действующий email.' })
  }
  try {
    if (await db._unitOfWork.repositoryUser.emailExists(email)) {
      return res.status(409).json({ success: false, message: 'Пользователь уже существует' })
    }
    const previous = pendingEmailCodes.get(email)
    if (!previous || previous.expiresAt <= Date.now()) {
      pendingEmailCodes.set(email, { email, code: generateVerificationCode(), expiresAt: Date.now() + 600_000 })
    }
    res.json({ success: true, requiresConfirmation: true })
  } catch (error) {
    console.error('Ошибка регистрации:', error)
    res.status(500).json({ success: false, message: 'Ошибка сервера' })
  }
})

// -повтор кода на почту
app.post('/api/auth/resend', async (req, res) => {
  const { email } = req.body || {}
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) return res.status(400).json({ success: false, message: 'Укажите email' })

  const pending = pendingEmailCodes.get(normalizedEmail)
  if (!pending) return res.status(400).json({ success: false, message: 'Код не найден или истек' })

  if (Date.now() > pending.expiresAt) {
    pending.code = generateVerificationCode()
    pending.expiresAt = Date.now() + 10 * 60 * 1000
  }

  try {
    if (process.env.LOCAL_EMAIL_CODES === 'true') {
      console.log(`[Регистрация] Код для ${pending.email}: ${pending.code}`)
      return res.json({ success: true })
    }
    const ok = await MailTransfer.sendEmailAsync(pending.email, pending.name || pending.email, pending.code)
    if (!ok) {
      return res.status(500).json({ success: false, message: 'SMTP не настроен' })
    }
    res.json({ success: true })
  } catch (e) {
    console.warn('Не удалось отправить email:', e?.message || e)
    res.status(500).json({ success: false, message: 'Ошибка отправки email' })
  }
})

// -подтверждение email
app.post('/api/auth/confirm', async (req, res) => {
  const { email, code } = req.body || {}
  const normalizedEmail = normalizeEmail(email)
  const codeStr = String(code || '').trim()

  if (!normalizedEmail || !codeStr) {
    return res.status(400).json({ success: false, message: 'Укажите email и код' })
  }

  const pending = pendingEmailCodes.get(normalizedEmail)
  if (!pending) return res.status(400).json({ success: false, message: 'Код не найден' })
  if (Date.now() > pending.expiresAt) return res.status(400).json({ success: false, message: 'Код истек' })
  if (pending.code !== codeStr) return res.status(400).json({ success: false, message: 'Неверный код' })

  const nickname = normalizeNickname(req.body.nickname)
  const { password } = req.body
  if (!nickname || typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return res.status(400).json({ success: false, message: 'Проверь ник и пароль.' })
  }

  try {
    const context = db._unitOfWork._myDbContext
    const user = await context.sequelize.transaction(async transaction => {
      const account = await context.Users.create({
        Name: nickname, Email: normalizedEmail, Password: Hash.hashing(password), IsAdmin: false, IdEnableLesson: 1,
      }, { transaction })
      await context.StudyProfiles.create({ UserId: account.Id, Nickname: nickname }, { transaction })
      await context.UserSettings.create({
        UserId: account.Id, CountRepeatWordForLearned: 5, CountLearningWordSimultaneously: 10,
        ModelLearningWords: '1', ModelLearningTasks: '1',
      }, { transaction })
      const route = await context.Lessons.findAll({
        where: { ModuleId: { [Op.ne]: null } }, attributes: ['Id'], transaction,
      })
      await context.LessonUsers.bulkCreate(route.map(lesson => ({ UserId: account.Id, LessonId: lesson.Id })), { transaction })
      return account
    })
    pendingEmailCodes.delete(normalizedEmail)
    setStudySession(res, user.Id)
    res.json({ success: true, user: { id: user.Id, name: user.Name, nickname, email: user.Email, isAdmin: false } })
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ success: false, message: 'Этот ник или email уже занят.' })
    }
    console.error('Ошибка подтверждения регистрации:', error)
    res.status(500).json({ success: false, message: 'Ошибка сервера' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  const { email, login = email, password, remember } = req.body || {}
  if (typeof login !== 'string' || typeof password !== 'string' || !login.trim() || !password) {
    return res.status(400).json({ success: false, message: 'Укажи ник и пароль.' })
  }
  try {
    const context = db._unitOfWork._myDbContext
    const hashedPassword = Hash.hashing(password)
    const nickname = normalizeNickname(login)
    const profile = nickname && await context.StudyProfiles.findOne({ where: { Nickname: nickname } })
    let user
    if (profile) {
      user = await context.Users.findOne({ where: { Id: profile.UserId, Password: hashedPassword } })
    } else {
      const legacy = await db._unitOfWork.repositoryUser.get(normalizeEmail(login), hashedPassword)
      const claimed = legacy && await context.StudyProfiles.findByPk(legacy.Id)
      if (legacy && (!claimed || legacy.IsAdmin)) user = legacy
    }
    if (!user) return res.status(401).json({ success: false, message: 'Неверный ник или пароль' })
    setStudySession(res, user.Id, remember === true)
    res.json({ success: true, user: { id: user.Id, name: user.Name, nickname: profile?.Nickname,
      email: user.Email, isAdmin: user.IsAdmin } })
  } catch (error) {
    console.error('Ошибка входа:', error)
    res.status(500).json({ success: false, message: 'Ошибка сервера' })
  }
})

app.get('/api/auth/session', async (req, res) => {
  const id = readStudySession(req)
  if (!id) return res.status(401).json({ success: false })
  const user = await db._unitOfWork.repositoryUser.getById(id)
  if (!user) return res.status(401).json({ success: false })
  res.json({ user: { id: user.Id, name: user.Name, email: user.Email, isAdmin: user.IsAdmin } })
})

// -профиль пользователя
app.get('/api/auth/user/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id)
    const user = await db._unitOfWork.repositoryUser.getById(userId)
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'Пользователь не найден' })
    }

    res.json({
      success: true,
      user: {
        id: user.Id,
        name: user.Name,
        email: user.Email,
        isAdmin: user.IsAdmin,
        idEnableLesson: user.IdEnableLesson
      }
    })
  } catch (error) {
    console.error('Ошибка получения пользователя:', error)
    res.status(500).json({ success: false, message: 'Ошибка сервера' })
  }
})

// -обновление профиля
app.put('/api/auth/user/:id', async (req, res) => {
  const { name, password, idEnableLesson } = req.body
  const userId = parseInt(req.params.id, 10)

  try {
    const user = await db._unitOfWork.repositoryUser.getById(userId)

    if (!user) {
      return res.status(404).json({ success: false, message: 'Пользователь не найден' })
    }

    const updates = {}
    if (name) updates.Name = name
    if (password) updates.Password = Hash.hashing(password)
    if (idEnableLesson != null && idEnableLesson !== '') {
      updates.IdEnableLesson = parseInt(String(idEnableLesson), 10)
    }
    if (Object.keys(updates).length > 0) {
      await user.update(updates)
    }

    res.json({ success: true, message: 'Данные обновлены' })
  } catch (error) {
    console.error('Ошибка обновления:', error)
    res.status(500).json({ success: false, message: 'Ошибка сервера' })
  }
})
// -словари
async function dictionaryForSession(req, res, id, write = false, transaction) {
  const userId = readStudySession(req)
  if (!userId) {
    res.status(401).json({ success: false, message: 'Войди в аккаунт заново.' })
    return null
  }
  const dict = await db._unitOfWork._myDbContext.Dictionaries.findByPk(id, {
    include: [{ association: 'Creator', attributes: ['IsAdmin'] }], transaction,
  })
  if (!dict || (dict.CreatorId !== userId && !dict.Creator?.IsAdmin)) {
    res.status(404).json({ success: false, message: 'Словарь не найден.' })
    return null
  }
  if (write && dict.CreatorId !== userId) {
    res.status(403).json({ success: false, message: 'Общий словарь доступен только для чтения.' })
    return null
  }
  return dict
}

app.get('/api/dictionaries', async (req, res) => {
  try {
    const userId = readStudySession(req)
    if (!userId) return res.status(401).json({ error: 'Войди в аккаунт заново.' })
    const dictionaries = await db._unitOfWork.repositoryDictionary.getForUserStudy(userId)
    res.json(dictionaries.map(dictionaryToClient))
  } catch (error) {
    console.error('GET /api/dictionaries:', error)
    res.status(500).json({ error: 'Не удалось загрузить словари.' })
  }
})

app.get('/api/dictionaries/:id/words', async (req, res) => {
  try {
    const dict = await dictionaryForSession(req, res, Number(req.params.id))
    if (!dict) return
    const words = await db._unitOfWork.repositoryWord.getDictionaryWords(dict.Id)
    res.json(words.map(wordToClient))
  } catch (error) {
    console.error('GET /api/dictionaries/:id/words:', error)
    res.status(500).json({ error: 'Не удалось загрузить слова.' })
  }
})

app.post('/api/dictionaries', async (req, res) => {
  const userId = readStudySession(req)
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  if (!userId) return res.status(401).json({ success: false })
  if (!name) return res.status(400).json({ success: false, message: 'Введите название словаря.' })
  try {
    const dict = await db._unitOfWork.repositoryDictionary.add({ Name: name, CreatorId: userId })
    res.json({ success: true, id: dict.Id })
  } catch (error) {
    console.error('POST /api/dictionaries:', error)
    res.status(500).json({ success: false, message: 'Не удалось создать словарь.' })
  }
})

app.put('/api/dictionaries/:id', async (req, res) => {
  try {
    const dict = await dictionaryForSession(req, res, Number(req.params.id), true)
    if (!dict) return
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
    if (!name) return res.status(400).json({ success: false, message: 'Введите название словаря.' })
    await dict.update({ Name: name })
    res.json({ success: true })
  } catch (error) {
    console.error('PUT /api/dictionaries:', error)
    res.status(500).json({ success: false, message: 'Не удалось переименовать словарь.' })
  }
})

app.delete('/api/dictionaries/:id', async (req, res) => {
  try {
    const dict = await dictionaryForSession(req, res, Number(req.params.id), true)
    if (!dict) return
    await dict.destroy()
    res.json({ success: true })
  } catch (error) {
    console.error('DELETE /api/dictionaries:', error)
    res.status(500).json({ success: false, message: 'Не удалось удалить словарь.' })
  }
})

function wordFields(body) {
  const { englishSpelling, transcription, russianSpelling, description } = body
  return { EnglishSpelling: englishSpelling, Transcription: transcription,
    RussianSpelling: russianSpelling, Description: description }
}

app.post('/api/words', async (req, res) => {
  const { sequelize, Words } = db._unitOfWork._myDbContext
  try {
    const created = await sequelize.transaction(async transaction => {
      const dict = await dictionaryForSession(req, res, Number(req.body.dictionaryId), true, transaction)
      if (!dict) return false
      const fields = wordFields(req.body)
      const [word] = await Words.findOrCreate({ where: {
        EnglishSpelling: fields.EnglishSpelling, RussianSpelling: fields.RussianSpelling,
      }, defaults: fields, transaction })
      await dict.addWord(word, { transaction })
      return true
    })
    if (created) res.json({ success: true })
  } catch (error) {
    console.error('POST /api/words:', error)
    res.status(500).json({ success: false, message: 'Не удалось добавить слово.' })
  }
})

app.put('/api/words/:id', async (req, res) => {
  const { sequelize, Words, DictionaryWords } = db._unitOfWork._myDbContext
  try {
    const updated = await sequelize.transaction(async transaction => {
      const dict = await dictionaryForSession(req, res, Number(req.body.dictionaryId), true, transaction)
      if (!dict) return false
      const word = await Words.findByPk(Number(req.params.id), { transaction })
      if (!word || !await dict.hasWord(word, { transaction })) return null
      const fields = wordFields(req.body)
      const links = await DictionaryWords.count({ where: { WordId: word.Id }, transaction })
      if (links === 1) {
        await word.update(fields, { transaction })
      } else {
        const personalWord = await Words.create(fields, { transaction })
        await dict.removeWord(word, { transaction })
        await dict.addWord(personalWord, { transaction })
      }
      return true
    })
    if (updated === null) return res.status(404).json({ success: false, message: 'Слово не найдено.' })
    if (updated) res.json({ success: true })
  } catch (error) {
    console.error('PUT /api/words:', error)
    res.status(500).json({ success: false, message: 'Не удалось изменить слово.' })
  }
})

app.delete('/api/words/:id', async (req, res) => {
  try {
    const dict = await dictionaryForSession(req, res, Number(req.query.dictionaryId), true)
    if (!dict) return
    await dict.removeWord(Number(req.params.id))
    res.json({ success: true })
  } catch (error) {
    console.error('DELETE /api/words:', error)
    res.status(500).json({ success: false, message: 'Не удалось удалить слово.' })
  }
})
// -грамматика: уроки и задания
app.get('/api/lessons', async (req, res) => {
  try {
    const userId = parseInt(req.query.userId, 10)
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ error: 'Укажите корректный userId' })
    }
    const lessons = await db._unitOfWork.repositoryLesson.getForUser(userId)
    const previousPasses = await db._unitOfWork._myDbContext.LessonUsers.findAll({
      where: { UserId: userId, PassedBeforeExpansion: true },
      attributes: ['LessonId'],
    })
    const passedIds = new Set(previousPasses.map(assignment => assignment.LessonId))
    res.json(lessons.map(lesson => ({
      ...lessonToClient(lesson),
      passedBeforeExpansion: passedIds.has(lesson.Id),
    })))
  } catch (error) {
    console.error('GET /api/lessons:', error)
    res.status(500).json({ error: error.message })
  }
})

app.get('/api/lessons/next-after/:afterId', async (req, res) => {
  try {
    const afterId = parseInt(req.params.afterId, 10)
    if (Number.isNaN(afterId)) {
      return res.status(400).json({ error: 'Некорректный id' })
    }
    const next = await db._unitOfWork.repositoryLesson.nextEnableLesson(afterId)
    if (!next) {
      return res.json(null)
    }
    const full = await db._unitOfWork.repositoryLesson.getByIdWithTasks(next.Id)
    res.json(full ? lessonToClient(full) : null)
  } catch (error) {
    console.error('GET /api/lessons/next-after:', error)
    res.status(500).json({ error: error.message })
  }
})
app.get('/api/lessons/:id/tasks', async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id);
    const tasks = await db._unitOfWork.repositoryTask.getLessonTasks(lessonId);
    res.json(tasks.map(taskToClient));
  } catch (error) {
    console.error('GET /api/lessons/:id/tasks:', error);
    res.status(500).json({ error: error.message });
  }
});
app.get('/api/lessons/:id/tasks-count', async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id)
    const tasks = await db._unitOfWork.repositoryTask.getLessonTasks(lessonId)
    res.json({ count: tasks.length })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})
app.get('/api/lessons/:lessonId/completed-count', async (req, res) => {
  try {
    const lessonId = parseInt(req.params.lessonId, 10)
    const userId = parseInt(req.query.userId, 10)
    if (!userId || Number.isNaN(userId) || Number.isNaN(lessonId)) {
      return res.status(400).json({ error: 'Некорректные параметры' })
    }
    const count = await db._unitOfWork.repositoryLesson.countComplitedTasks(lessonId, userId)
    res.json({ count })
  } catch (error) {
    console.error('GET /api/lessons/.../completed-count:', error)
    res.status(500).json({ error: error.message })
  }
})

app.post('/api/grammar/progress', async (req, res) => {
  try {
    const userId = parseInt(req.body.userId, 10)
    const taskId = parseInt(req.body.taskId, 10)
    if (!userId || !taskId || Number.isNaN(userId) || Number.isNaN(taskId)) {
      return res.status(400).json({ success: false, message: 'Некорректные данные' })
    }
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false, message: 'Войди в аккаунт заново.' })
    const result = await saveStudyAnswer(db._unitOfWork._myDbContext, userId, taskId, req.body.incorrect === true)
    if (!result) return res.status(404).json({ success: false })
    res.json(result)
  } catch (error) {
    console.error('POST /api/grammar/progress:', error)
    res.status(500).json({ success: false, message: error.message })
  }
})

async function syncWordAwards(context, id) {
  const settings = await db._unitOfWork.repositoryUserSettings.getByUserId(id)
  const threshold = settings?.CountRepeatWordForLearned ?? 5
  const learned = await context.LexiconProgresses.count({
    where: { UserId: id, ProgressCount: { [Op.gte]: threshold } },
    distinct: true, col: 'WordId',
  })
  const wordAwards = []
  for (const goal of [1, 5, 10, 25, 50, 75, 100, 150, 200, 250, 350, 500, 750, 1000, 1500, 2000]) {
    const where = { UserId: id, Kind: 'words', TargetId: goal }
    if (learned >= goal) {
      await context.StudyRewards.findOrCreate({ where, defaults: { Amount: 0 } })
      wordAwards.push(goal)
    } else if (await context.StudyRewards.findOne({ where })) {
      wordAwards.push(goal)
    }
  }
  return wordAwards
}

async function syncPracticeAwards(context, id) {
  const [tasks, voice, dates, perfect, modules] = await Promise.all([
    context.GrammarProgresses.count({ where: { UserId: id }, distinct: true, col: 'TaskId' }),
    context.VoiceProgress.count({ where: { UserId: id }, distinct: true, col: 'LessonId' }),
    context.Statistics.count({ where: { UserId: id, [Op.or]: [
      { TasksCount: { [Op.gt]: 0 } }, { WordCount: { [Op.gt]: 0 } },
    ] }, distinct: true, col: 'Date' }),
    context.StudyRewards.count({ where: { UserId: id, Kind: 'lesson', [Op.or]: [{ Points: 15 }, { Points: null, Amount: 15 }] } }),
    context.StudyRewards.count({ where: { UserId: id, Kind: 'module' } }),
  ])
  const definitions = [
    ['tasks', tasks, [1, 5, 15, 30, 50, 75, 100, 150, 200], goal => `Грамматика · ${goal} заданий`],
    ['voice', voice, [1, 3, 5, 7, 10, 14], goal => `Голосовая практика · ${goal} уроков`],
    ['days', dates, [1, 3, 7, 14, 30, 60, 100], goal => `Дни с занятиями · ${goal}`],
    ['perfect', perfect, [1, 3, 5, 10, 20, 30, 42], goal => `Уроки без ошибок · ${goal}`],
    ['modules', modules, [1, 3, 5, 7, 10, 14], goal => `Локации маршрута · ${goal}`],
  ]
  const saved = await context.StudyRewards.findAll({ where: { UserId: id, Kind: definitions.map(([kind]) => kind) } })
  const earned = new Set(saved.map(row => row.Kind + ':' + row.TargetId))
  const awards = []
  for (const [Kind, count, goals, label] of definitions) {
    for (const TargetId of goals) {
      const key = Kind + ':' + TargetId
      if (count >= TargetId && !earned.has(key)) {
        await context.StudyRewards.findOrCreate({ where: { UserId: id, Kind, TargetId }, defaults: { Amount: 0 } })
        earned.add(key)
      }
      if (earned.has(key)) awards.push({ id: key, name: label(TargetId) })
    }
  }
  return awards
}

async function loadProfileAchievements(context, userId) {
  const [unlocked, wordAwards, practiceAwards, rewards] = await Promise.all([
    syncUnlockedAchievements(userId),
    syncWordAwards(context, userId),
    syncPracticeAwards(context, userId),
    context.StudyRewards.findAll({ where: { UserId: userId, Kind: 'module' } }),
  ])
  const locations = await context.GrammarModules.findAll({ where: { Id: rewards.map(row => row.TargetId) } })
  return { unlocked: unlocked.filter(award => award.unlocked), wordAwards, practiceAwards, locations: locations.map(row => row.Name) }
}

app.get('/api/study/standings', async (req, res) => {
  try {
    const context = db._unitOfWork._myDbContext
    const rows = await studyStandings(context)
    const id = readStudySession(req) || 0
    const index = rows.findIndex(row => row.id === id)
    const rewards = await context.StudyRewards.findAll({ where: { UserId: id || 0, Kind: 'module' } })
    const modules = await context.GrammarModules.findAll({ where: { Id: rewards.map(row => row.TargetId) } })
    const wordAwards = id > 0 ? await syncWordAwards(context, id) : []
    const friendships = id ? await context.StudyFriends.findAll({
      where: { Accepted: true, [Op.or]: [{ FirstId: id }, { SecondId: id }] },
    }) : []
    const friendIds = new Set([id, ...friendships.map(row => row.FirstId === id ? row.SecondId : row.FirstId)])
    const ranked = rows.map(({ id, name, points, skin, demo }, index) => ({ id, name, points, skin, demo, position: index + 1 }))
    res.json({
      top: ranked.slice(0, 25),
      friendRanking: ranked.filter(row => friendIds.has(row.id)).slice(0, 25),
      self: index === -1 ? null : { ...rows[index], position: index + 1 },
      modules: modules.map(module => module.Name),
      wordAwards,
      practiceAwards: id > 0 ? await syncPracticeAwards(context, id) : [],
    })
  } catch (error) {
    console.error('Ошибка загрузки рейтинга:', error)
    res.status(500).json({ error: 'Не удалось загрузить рейтинг' })
  }
})

// -статистика
app.post('/api/statistics/increment-task', async (req, res) => {
  try {
    const userId = parseInt(req.body.userId, 10)
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ success: false })
    }
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
    await db._unitOfWork.repositoryStatistics.incrementToday(userId, 'task')
    res.json({ success: true })
  } catch (error) {
    console.error('POST /api/statistics/increment-task:', error)
    res.status(500).json({ success: false })
  }
})

app.post('/api/statistics/increment-word', async (req, res) => {
  try {
    const userId = parseInt(req.body.userId, 10)
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ success: false })
    }
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
    await db._unitOfWork.repositoryStatistics.incrementToday(userId, 'word')
    res.json({ success: true })
  } catch (error) {
    console.error('POST /api/statistics/increment-word:', error)
    res.status(500).json({ success: false })
  }
})

app.get('/api/statistics/graph/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId, 10)
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ error: 'Некорректный userId' })
    }
    res.json(await db._unitOfWork.repositoryStatistics.graph(userId))
  } catch (error) {
    console.error('GET /api/statistics/graph:', error)
    res.status(500).json({ error: error.message })
  }
})

app.get('/api/statistics/summary/:userId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId, 10)
    if (!userId || Number.isNaN(userId)) {
      return res.status(400).json({ error: 'Некорректный userId' })
    }
    const [
      wordsTotal,
      tasksTotal,
      wordsToday,
      tasksToday
    ] = await Promise.all([
      db._unitOfWork.repositoryStatistics.wordsCountSum(userId),
      db._unitOfWork.repositoryStatistics.tasksCountSum(userId),
      db._unitOfWork.repositoryStatistics.wordsCountTodaySum(userId),
      db._unitOfWork.repositoryStatistics.tasksCountTodaySum(userId)
    ])
    res.json({
      wordsTotal: wordsTotal || 0,
      tasksTotal: tasksTotal || 0,
      wordsToday: wordsToday || 0,
      tasksToday: tasksToday || 0
    })
  } catch (error) {
    console.error('GET /api/statistics/summary:', error)
    res.status(500).json({ error: error.message })
  }
})

app.get('/api/statistics/leaderboard', async (req, res) => {
  try {
    const type = req.query.type === 'tasks' ? 'tasks' : 'words'
    const period = ['day', 'week', 'all'].includes(req.query.period)
      ? req.query.period
      : 'week'
    const rows = await db._unitOfWork.repositoryStatistics.getAll()
    const filtered = filterStatisticsByPeriod(rows, period)
    const grouped = new Map()
    for (const s of filtered) {
      const uid = s.UserId
      if (uid == null) continue
      if (!grouped.has(uid)) {
        grouped.set(uid, { count: 0, sum: 0 })
      }
      const g = grouped.get(uid)
      g.count++
      g.sum += type === 'tasks' ? (s.TasksCount || 0) : (s.WordCount || 0)
    }
    const out = []
    for (const [uid, data] of grouped) {
      const user = await db._unitOfWork.repositoryUser.getById(uid)
      out.push({
        name: user?.Name || '—',
        count: data.sum,
        perDay: data.count ? +(data.sum / data.count).toFixed(2) : 0
      })
    }
    out.sort((a, b) => b.count - a.count)
    res.json(out)
  } catch (error) {
    console.error('GET /api/statistics/leaderboard:', error)
    res.status(500).json({ error: error.message })
  }
})

// -достижения

function normalizeServerAchievementPhotoPath(p) {
  let s = String(p || '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s) || s.startsWith('data:')) return s
  if (s.startsWith('/Resources/')) s = '/resources/' + s.slice('/Resources/'.length)
  else if (s.startsWith('/RESOURCES/')) s = '/resources/' + s.slice('/RESOURCES/'.length)
  if (!s.startsWith('/')) s = `/${s.replace(/^\/+/, '')}`
  return s
}

function achievementToClientRow(achievement, unlocked) {
  const j = toPlain(achievement)
  const rawPhoto = j.PhotoPath ?? j.photoPath ?? ''
  return {
    id: j.Id,
    name: j.Name,
    photoPath: normalizeServerAchievementPhotoPath(rawPhoto),
    unlocked: !!unlocked
  }
}

async function syncUnlockedAchievements(userId) {
  const context = db._unitOfWork._myDbContext
  const [achievements, stats, saved] = await Promise.all([
    context.Achievements.findAll({ order: [['Id', 'ASC']] }),
    context.Statistics.findAll({ where: { UserId: userId }, raw: true }),
    context.UserAchievements.findAll({ where: { UserId: userId }, raw: true }),
  ])
  const unlocked = new Set(saved.map(row => row.AchievementId))
  const days = new Map()
  let words = 0
  let tasks = 0
  for (const stat of stats) {
    const day = days.get(stat.Date) || { words: 0, tasks: 0 }
    day.words += Number(stat.WordCount) || 0
    day.tasks += Number(stat.TasksCount) || 0
    days.set(stat.Date, day)
    words += Number(stat.WordCount) || 0
    tasks += Number(stat.TasksCount) || 0
  }

  let peakWords = 0
  let peakTasks = 0
  let longest = 0
  let streak = 0
  let previous
  for (const [date, day] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    peakWords = Math.max(peakWords, day.words)
    peakTasks = Math.max(peakTasks, day.tasks)
    const time = Date.parse(date)
    streak = time - previous === 86_400_000 ? streak + 1 : 1
    longest = Math.max(longest, streak)
    previous = time
  }
  const flags = [
    ...[100, 1000, 5000].flatMap(goal => [words >= goal, tasks >= goal]),
    ...[100, 500, 1000].flatMap(goal => [peakWords >= goal, peakTasks >= goal]),
    ...[7, 15, 30].map(goal => longest >= goal),
  ]

  for (const [index, achievement] of achievements.entries()) {
    if (!flags[index] || unlocked.has(achievement.Id)) continue
    await context.UserAchievements.findOrCreate({
      where: { UserId: userId, AchievementId: achievement.Id },
    })
    unlocked.add(achievement.Id)
  }
  return achievements.map(row => achievementToClientRow(row, unlocked.has(row.Id)))
}

app.post('/api/achievements/check', async (req, res) => {
  const userId = Number(req.body.userId)
  const previousIds = new Set(Array.isArray(req.body.previousUnlockedIds) ? req.body.previousUnlockedIds : [])
  if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: 'Некорректный userId' })
  try {
    const rows = await syncUnlockedAchievements(userId)
    return res.json({ newUnlocked: rows.filter(row => row.unlocked && !previousIds.has(row.id)) })
  } catch (error) {
    return res.status(500).json({ error: error.message })
  }
})

app.get('/api/achievements/user/:userId', async (req, res) => {
  const userId = Number(req.params.userId)
  if (!Number.isSafeInteger(userId) || userId < 1) return res.status(400).json({ error: 'Некорректный userId' })
  try {
    return res.json(await syncUnlockedAchievements(userId))
  } catch (error) {
    console.error('GET /api/achievements/user:', error)
    return res.status(500).json({ error: error.message })
  }
})

// -лексикон: прогресс

app.get('/api/lexicon/progress/:userId/:dictionaryId', async (req, res) => {
  try {
    const userId = parseInt(req.params.userId, 10)
    const dictionaryId = parseInt(req.params.dictionaryId, 10)
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
    if (!await dictionaryForSession(req, res, dictionaryId)) return
    const words = await db._unitOfWork.repositoryWord.getDictionaryWords(dictionaryId)
    const wordIds = words.map((w) => w.Id)
    const progresses = await db._unitOfWork.repositoryLexiconProgress.findByUserAndWordIds(userId, wordIds)
    const settingsRow = await db._unitOfWork.repositoryUserSettings.getByUserId(userId)
    const learnedThreshold = settingsRow?.CountRepeatWordForLearned ?? 5
    const list = progresses.map((p) => {
      const j = toPlain(p)
      const progressCount = j.ProgressCount ?? 0
      return {
        wordId: j.WordId,
        progressCount,
        isLearned: progressCount >= learnedThreshold,
      }
    })
    res.json(list)
  } catch (error) {
    console.error('GET /api/lexicon/progress:', error)
    res.status(500).json({ error: error.message })
  }
})

app.post('/api/lexicon/dictionaries/:id/reward', async (req, res) => {
  try {
    const dict = await dictionaryForSession(req, res, Number(req.params.id))
    if (!dict) return
    if (!dict.Creator?.IsAdmin) return res.json({ diamonds: 0, earned: 0 })
    const context = db._unitOfWork._myDbContext
    res.json(await syncDictionaryReward(context, readStudySession(req), dict.Id))
  } catch (error) {
    console.error('Dictionary reward:', error)
    res.status(500).json({ error: 'Не удалось проверить награду.' })
  }
})

app.post('/api/lexicon/clear-dictionary', async (req, res) => {
  try {
    const userId = parseInt(req.body.userId, 10)
    const dictionaryId = parseInt(req.body.dictionaryId, 10)
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
    if (!await dictionaryForSession(req, res, dictionaryId)) return
    if (!userId || !dictionaryId) {
      return res.status(400).json({ success: false })
    }
    await db._unitOfWork.repositoryLexiconProgress.clearDictionarySuccess(userId, dictionaryId)
    res.json({ success: true })
  } catch (error) {
    console.error('POST /api/lexicon/clear-dictionary:', error)
    res.status(500).json({ success: false })
  }
})

app.post('/api/lexicon/clear-all', async (req, res) => {
  try {
    const userId = parseInt(req.body.userId, 10)
    if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
    if (!userId) {
      return res.status(400).json({ success: false })
    }
    await db._unitOfWork.repositoryLexiconProgress.clearAllDictionariesSuccess(userId)
    res.json({ success: true })
  } catch (error) {
    console.error('POST /api/lexicon/clear-all:', error)
    res.status(500).json({ success: false })
  }
})
// -голосовой чат
app.get('/api/voice/lessons', async (req, res) => {
  try {
    const [lessons] = await db._unitOfWork._myDbContext.sequelize.query(
      'SELECT Id, Title, Difficulty FROM VoiceLessons ORDER BY Difficulty, Id'
    )
    res.json(lessons)
  } catch (error) {
    console.error('GET /api/voice/lessons:', error)
    res.status(500).json({ error: error.message })
  }
})

app.get('/api/voice/lesson/:id', async (req, res) => {
  try {
    const lessonId = parseInt(req.params.id)
    
    const [lesson] = await db._unitOfWork._myDbContext.sequelize.query(
      `SELECT Id, Title, Text FROM VoiceLessons WHERE Id = ${lessonId}`
    )
    
    const [questions] = await db._unitOfWork._myDbContext.sequelize.query(
      `SELECT TOP 5 Id, Question, QuestionType 
       FROM VoiceQuestions 
       WHERE LessonId = ${lessonId} 
       ORDER BY NEWID()`
    )
    
    for (const q of questions) {
      if (Number(q.QuestionType) === 2) {
        const [options] = await db._unitOfWork._myDbContext.sequelize.query(
          `SELECT Id, OptionText, IsCorrect FROM VoiceQuestionOptions WHERE QuestionId = ${q.Id}`
        )
        q.options = options
      }
    }
    
    res.json({ lesson: lesson[0], questions })
  } catch (error) {
    console.error('GET /api/voice/lesson/:id:', error)
    res.status(500).json({ error: error.message })
  }
})

// -диктовка: текст и сравнение
function cleanText(text) {
  if (!text) return ''
  return String(text)
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function splitIntoSentences(text) {
  const normalized = normalizeText(text)
  const sentences = []
  const regex = /[^.!?]+[.!?]+/g
  let match
  
  while ((match = regex.exec(normalized)) !== null) {
    sentences.push({
      original: match[0].trim(),
      cleaned: match[0].trim().toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ''),
      startIndex: match.index,
      endIndex: regex.lastIndex
    })
  }
  
  if (sentences.length === 0 && normalized.trim()) {
    sentences.push({
      original: normalized.trim(),
      cleaned: normalized.trim().toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ''),
      startIndex: 0,
      endIndex: normalized.length
    })
  }
  
  return sentences
}

function splitUserByOriginalWordCounts(originalSentences, userText) {
  const userWords = cleanText(userText).split(/\s+/).filter(Boolean)
  if (!userWords.length) return []

  let cursor = 0
  const out = []

  const overlapScore = (origWords, candWords) => {
    if (!origWords.length || !candWords.length) return 0
    let matches = 0
    const used = new Array(candWords.length).fill(false)
    for (const w of origWords) {
      for (let i = 0; i < candWords.length; i++) {
        if (!used[i] && candWords[i] === w) {
          used[i] = true
          matches++
          break
        }
      }
    }
    return matches / Math.max(origWords.length, candWords.length)
  }

  for (let i = 0; i < originalSentences.length; i++) {
    const origWords = cleanText(originalSentences[i].original).split(/\s+/).filter(Boolean)
    const expected = Math.max(1, origWords.length)
    const remaining = userWords.length - cursor
    if (remaining <= 0) break

    const reserveForNext = Math.max(0, originalSentences.length - i - 1)
    const maxForCurrent = Math.max(1, remaining - reserveForNext)
    const minLen = Math.min(maxForCurrent, Math.max(1, expected - 2))
    const maxLen = Math.min(maxForCurrent, Math.max(minLen, expected + 3))

    let best = null
    for (let shift = 0; shift <= 2; shift++) {
      const start = cursor + shift
      if (start >= userWords.length) continue
      const remFromStart = userWords.length - start
      if (remFromStart <= 0) continue
      const localMaxLen = Math.min(maxLen, remFromStart)
      const localMinLen = Math.min(minLen, localMaxLen)
      for (let len = localMinLen; len <= localMaxLen; len++) {
        const cand = userWords.slice(start, start + len)
        const score = overlapScore(origWords, cand)
        if (!best || score > best.score) {
          best = { start, len, score, cand }
        }
      }
    }

    let chunkWords = []
    if (best && best.score >= 0.18) {
      chunkWords = best.cand
      cursor = best.start + best.len
    } else {
      const take = Math.min(expected, maxForCurrent)
      chunkWords = userWords.slice(cursor, cursor + take)
      cursor += take
    }

    const chunk = chunkWords.join(' ').trim()
    if (!chunk) continue

    out.push({
      original: chunk,
      cleaned: chunk,
      startIndex: 0,
      endIndex: 0
    })
  }

  if (cursor < userWords.length) {
    const tail = userWords.slice(cursor).join(' ').trim()
    if (tail) {
      if (out.length) {
        out[out.length - 1].original = `${out[out.length - 1].original} ${tail}`.trim()
        out[out.length - 1].cleaned = out[out.length - 1].original
      } else {
        out.push({ original: tail, cleaned: tail, startIndex: 0, endIndex: 0 })
      }
    }
  }

  return out
}

function alignSentences(originals, users) {
  const alignment = []
  
  let userIndex = 0

  const calculateSimilarity = (orig, user) => {
    if (!orig || !user) return 0
    if (orig.cleaned === user.cleaned) return 100

    const wordsOrig = orig.cleaned.split(/\s+/).filter(Boolean)
    const wordsUser = user.cleaned.split(/\s+/).filter(Boolean)
    if (!wordsOrig.length && !wordsUser.length) return 100
    if (!wordsOrig.length || !wordsUser.length) return 0

    let matches = 0
    for (const w of wordsUser) {
      if (wordsOrig.includes(w)) matches++
    }
    const jaccard = (matches / Math.max(wordsOrig.length, wordsUser.length)) * 100

    const maxLen = Math.max(orig.cleaned.length, user.cleaned.length, 1)
    const lev = levenshteinDistance(orig.cleaned, user.cleaned)
    const levRatio = (1 - lev / maxLen) * 100

    return Math.min(100, Math.max(jaccard, levRatio * 0.95))
  }

  for (let i = 0; i < originals.length; i++) {
    let bestMatch = null
    let bestScore = 0
    let bestIndex = -1

    const windowEnd = Math.min(users.length, userIndex + 6)
    for (let j = userIndex; j < windowEnd; j++) {
      const score = calculateSimilarity(originals[i], users[j])
      if (score > bestScore) {
        bestScore = score
        bestMatch = users[j]
        bestIndex = j
      }
      if (score > 92) break
    }

    if (bestMatch && bestScore > 32) {
      alignment.push({
        original: originals[i],
        user: bestMatch,
        similarity: Math.round(bestScore),
      })
      userIndex = bestIndex + 1
    } else {
      alignment.push({
        original: originals[i],
        user: null,
        similarity: 0,
      })
      if (userIndex < users.length) userIndex += 1
    }
  }

  for (let j = userIndex; j < users.length; j++) {
    alignment.push({
      original: null,
      user: users[j],
      similarity: 0
    })
  }

  return alignment
}

function findDetailedErrors(originalText, userText) {
  const errors = []

  if (!userText) {
    const words = originalText.split(/\s+/)
    return words.map((w, i) => ({
      position: i + 1,
      wrong: '[пропущено]',
      correct: w,
      type: 'missing'
    }))
  }

  const clean = (w) =>
    String(w || '')
      .toLowerCase()
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}']/gu, '')

  const origWords = originalText.split(/\s+/).map(clean)
  const userWords = userText.split(/\s+/).map(clean)

  let i = 0
  let j = 0

  while (i < origWords.length || j < userWords.length) {
    const orig = origWords[i]
    const usr = userWords[j]

    if (orig === usr) {
      i++
      j++
      continue
    }

    if (orig && userWords[j + 1] === orig) {
      errors.push({
        position: i + 1,
        wrong: '[пропущено]',
        correct: orig,
        type: 'missing'
      })
      i++
      continue
    }

    if (usr && origWords[i + 1] === usr) {
      errors.push({
        position: i + 1,
        wrong: usr,
        correct: '[лишнее слово]',
        type: 'extra'
      })
      j++
      continue
    }

    if (orig && usr) {
      const distance = levenshteinDistance(orig, usr)
      const isTypo = distance <= 2

      errors.push({
        position: i + 1,
        wrong: usr,
        correct: orig,
        type: isTypo ? 'typo' : 'word'
      })

      i++
      j++
      continue
    }

    if (orig) {
      errors.push({
        position: i + 1,
        wrong: '[пропущено]',
        correct: orig,
        type: 'missing'
      })
      i++
    } else if (usr) {
      errors.push({
        position: j + 1,
        wrong: usr,
        correct: '[лишнее слово]',
        type: 'extra'
      })
      j++
    }
  }

  return errors
}
function deduplicateSentences(sentences) {
  const seen = new Set()
  return sentences.filter(s => {
    if (seen.has(s.cleaned)) return false
    seen.add(s.cleaned)
    return true
  })
}
function normalizeText(text) {
  if (!text) return ''
  return String(text)
    .toLowerCase()
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/([.!?])\s*/g, '$1 ')
    .replace(/\s+([.!?])/g, '$1')
    .replace(/[^\p{L}\p{N}\s.!?]/gu, '')
    .trim()
}
function levenshteinDistance(a, b) {
  const matrix = []
  for (let i = 0; i <= b.length; i++) matrix[i] = [i]
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i-1) === a.charAt(j-1)) {
        matrix[i][j] = matrix[i-1][j-1]
      } else {
        matrix[i][j] = Math.min(matrix[i-1][j-1] + 1, matrix[i][j-1] + 1, matrix[i-1][j] + 1)
      }
    }
  }
  return matrix[b.length][a.length]
}

function averageSimilarity(sentenceResults) {
  if (!sentenceResults.length) return 0
  const sum = sentenceResults.reduce((acc, row) => acc + (Number(row.similarity) || 0), 0)
  return Math.round(sum / sentenceResults.length)
}

app.post('/api/voice/check-dictation', async (req, res) => {
  const { originalText, userText } = req.body

  const originalSentences = splitIntoSentences(originalText)
  const rawUserSentences = splitIntoSentences(userText || '')
  let userSentences = deduplicateSentences(rawUserSentences)

  const userWordsCount = cleanText(userText || '').split(/\s+/).filter(Boolean).length
  if (originalSentences.length > 1 && userWordsCount >= 4 && userSentences.length <= 1) {
    userSentences = splitUserByOriginalWordCounts(originalSentences, userText || '')
  }

  const alignment = alignSentences(originalSentences, userSentences)
  
  let correctSentences = 0
  const sentenceResults = []
  
  for (const item of alignment) {
    if (!item.original) {
      sentenceResults.push({
        original: '[лишнее предложение]',
        user: item.user.original,
        correct: false,
        similarity: 0,
        errors: [{
          position: 1,
          wrong: item.user.original,
          correct: '[нет в оригинале]',
          type: 'extra'
        }]
      })
      continue
    }
    
    const isCorrect = item.user && item.similarity >= 72
    if (isCorrect) correctSentences++
    
    const errors = item.user 
      ? findDetailedErrors(item.original.original, item.user.original)
      : findDetailedErrors(item.original.original, '')
    
    sentenceResults.push({
      original: item.original.original,
      user: item.user?.original || '[пропущено]',
      correct: isCorrect,
      similarity: item.similarity,
      errors
    })
  }
  
  const accuracy = averageSimilarity(sentenceResults)

  const grammarErrors = []
  for (let i = 0; i < originalSentences.length; i++) {
    const orig = originalSentences[i].original
    const user = userSentences[i]?.original || ''
    
    if (!user) continue
    
    const origFirstChar = orig.charAt(0)
    const userFirstChar = user.charAt(0)
    if (origFirstChar === origFirstChar.toUpperCase() && 
        userFirstChar !== userFirstChar.toUpperCase() && userFirstChar) {
      grammarErrors.push({
        type: 'capitalization',
        message: `Предложение ${i+1} должно начинаться с заглавной буквы`,
        position: i + 1
      })
    }
    
    const origLastChar = orig.charAt(orig.length - 1)
    const userLastChar = user.charAt(user.length - 1)
    if (origLastChar.match(/[.!?]/) && userLastChar !== origLastChar && userLastChar) {
      grammarErrors.push({
        type: 'punctuation',
        message: `В конце предложения ${i+1} должен быть знак "${origLastChar}"`,
        position: i + 1
      })
    }
  }

  res.json({ 
    accuracy, 
    totalSentences: originalSentences.length,
    correctSentences,
    sentenceResults,
    grammarErrors
  })
})

// -голос: проверка ответов
app.post('/api/voice/check-choice', async (req, res) => {
  const { optionId } = req.body

  try {
    const [option] = await db._unitOfWork._myDbContext.sequelize.query(
      `SELECT IsCorrect FROM VoiceQuestionOptions WHERE Id = ${optionId}`
    )
    
    const isCorrect = option[0]?.IsCorrect === true || option[0]?.IsCorrect === 1

    res.json({ correct: isCorrect })
  } catch (error) {
    console.error('Ошибка в /api/voice/check-choice:', error)
    res.status(500).json({ correct: false, error: error.message })
  }
})
// -голос: сохранение прогресса
app.post('/api/voice/save-progress', async (req, res) => {
  const { userId, lessonId, accuracy, grade } = req.body
  if (!Number.isSafeInteger(userId) || !Number.isSafeInteger(lessonId) || userId < 1 || lessonId < 1 ||
      ![accuracy, grade].every(value => Number.isInteger(value) && value >= 0 && value <= 100)) {
    return res.status(400).json({ success: false })
  }
  if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
  try {
    const result = await saveVoiceProgress(db._unitOfWork._myDbContext, userId, lessonId, accuracy, grade)
    if (!result) return res.status(404).json({ success: false })
    res.json({ success: true, ...result })
  } catch (error) {
    console.error('Ошибка сохранения прогресса:', error)
    res.status(500).json({ success: false })
  }
})
// -админ: голосовые уроки
app.get('/api/admin/voice/lessons', async (req, res) => {
  try {
    const [lessons] = await db._unitOfWork._myDbContext.sequelize.query(
      'SELECT l.*, u.Name as CreatorName FROM VoiceLessons l JOIN Users u ON l.CreatedBy = u.Id ORDER BY l.Id DESC'
    )
    res.json(lessons)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.post('/api/admin/voice/lessons', async (req, res) => {
  const { title, text, difficulty, createdBy } = req.body
  
  await db._unitOfWork._myDbContext.sequelize.query(
    `INSERT INTO VoiceLessons (Title, Text, Difficulty, CreatedBy) 
     VALUES ('${title.replace(/'/g, "''")}', '${text.replace(/'/g, "''")}', ${difficulty}, ${createdBy})`
  )
  
  res.json({ success: true })
})
app.get('/api/admin/voice/questions/:id/options', async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const [options] = await db._unitOfWork._myDbContext.sequelize.query(
      `SELECT Id, OptionText, IsCorrect FROM VoiceQuestionOptions WHERE QuestionId = ${id}`
    );
    res.json(options);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
app.put('/api/admin/voice/lessons/:id', async (req, res) => {
  const { title, text, difficulty } = req.body
  const id = parseInt(req.params.id)
  
  await db._unitOfWork._myDbContext.sequelize.query(
    `UPDATE VoiceLessons SET Title = '${title.replace(/'/g, "''")}', Text = '${text.replace(/'/g, "''")}', Difficulty = ${difficulty} WHERE Id = ${id}`
  )
  
  res.json({ success: true })
})

app.delete('/api/admin/voice/lessons/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  
  await db._unitOfWork._myDbContext.sequelize.query(
    `DELETE FROM VoiceLessons WHERE Id = ${id}`
  )
  
  res.json({ success: true })
})

// -админ: вопросы к уроку
app.get('/api/admin/voice/lessons/:id/questions', async (req, res) => {
  const lessonId = parseInt(req.params.id)
  
  const [questions] = await db._unitOfWork._myDbContext.sequelize.query(
    `SELECT q.*, 
      (SELECT COUNT(*) FROM VoiceQuestionOptions WHERE QuestionId = q.Id) as OptionsCount
     FROM VoiceQuestions q WHERE q.LessonId = ${lessonId}`
  )

  for (const q of questions) {
    if (Number(q.QuestionType) === 2) {
      const [options] = await db._unitOfWork._myDbContext.sequelize.query(
        `SELECT Id, OptionText, IsCorrect FROM VoiceQuestionOptions WHERE QuestionId = ${q.Id}`
      )
      q.options = options
    }
  }
  
  res.json(questions)
})

app.post('/api/admin/voice/questions/dictation', async (req, res) => {
  const { lessonId, question, answer } = req.body
  
  await db._unitOfWork._myDbContext.sequelize.query(
    `INSERT INTO VoiceQuestions (LessonId, Question, Answer, QuestionType) 
     VALUES (${lessonId}, '${question.replace(/'/g, "''")}', '${answer.replace(/'/g, "''")}', 1)`
  )
  
  res.json({ success: true })
})

app.post('/api/admin/voice/questions/choice', async (req, res) => {
  const { lessonId, question, options } = req.body
  
  const [result] = await db._unitOfWork._myDbContext.sequelize.query(
    `INSERT INTO VoiceQuestions (LessonId, Question, QuestionType) 
     OUTPUT INSERTED.Id
     VALUES (${lessonId}, '${question.replace(/'/g, "''")}', 2)`
  )
  
  const questionId = result[0].Id
  
  for (const opt of options) {
    if (opt.text.trim()) {
      await db._unitOfWork._myDbContext.sequelize.query(
        `INSERT INTO VoiceQuestionOptions (QuestionId, OptionText, IsCorrect) 
         VALUES (${questionId}, '${opt.text.replace(/'/g, "''")}', ${opt.isCorrect ? 1 : 0})`
      )
    }
  }
  
  res.json({ success: true })
})

app.put('/api/admin/voice/questions/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  const { question, answer, questionType } = req.body
  
  if (questionType === 1) {
    await db._unitOfWork._myDbContext.sequelize.query(
      `UPDATE VoiceQuestions SET Question = '${question.replace(/'/g, "''")}', Answer = '${answer.replace(/'/g, "''")}' WHERE Id = ${id}`
    )
  }
  
  res.json({ success: true })
})

app.delete('/api/admin/voice/questions/:id', async (req, res) => {
  const id = parseInt(req.params.id)

  await db._unitOfWork._myDbContext.sequelize.query(
    `DELETE FROM VoiceQuestionOptions WHERE QuestionId = ${id}`
  )

  await db._unitOfWork._myDbContext.sequelize.query(
    `DELETE FROM VoiceQuestions WHERE Id = ${id}`
  )
  
  res.json({ success: true })
})
// -админ: уроки грамматики
const grammarModules = () => db._unitOfWork._myDbContext.GrammarModules
const grammarModuleToClient = module => ({ id: module.Id, name: module.Name, landscape: module.Landscape })

app.get('/api/grammar/modules', async (req, res) => {
  try {
    const modules = await grammarModules().findAll({ order: [['Id', 'ASC']] })
    res.json(modules.map(grammarModuleToClient))
  } catch {
    res.status(500).json({ error: 'Не удалось загрузить модули.' })
  }
})

app.post('/api/admin/grammar/modules', saveGrammarModule)
app.put('/api/admin/grammar/modules/:id', saveGrammarModule)

async function saveGrammarModule(req, res) {
  const { name, landscape } = req.body || {}
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
      typeof landscape !== 'string' || !/^[a-z_]+\.(avif|png|jpe?g)$/.test(landscape)) {
    return res.status(400).json({ error: 'Укажи название и фон модуля.' })
  }
  try {
    const values = { Name: name.trim(), Landscape: landscape }
    if (!req.params.id) {
      return res.status(201).json(grammarModuleToClient(await grammarModules().create(values)))
    }
    const module = await grammarModules().findByPk(req.params.id)
    if (!module) return res.status(404).json({ error: 'Модуль не найден.' })
    await module.update(values)
    res.json(grammarModuleToClient(module))
  } catch {
    res.status(500).json({ error: 'Не удалось сохранить модуль.' })
  }
}

async function resolveModuleId(input) {
  if (input == null || input === '') return null
  if (!Number.isSafeInteger(input) || input < 1) return undefined
  return (await grammarModules().findByPk(input))?.Id
}

app.get('/api/admin/lessons', async (req, res) => {
  try {
    const lessons = await db._unitOfWork.repositoryLesson.getAll()
    res.json(lessons.map(lessonToClient))
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.post('/api/admin/lessons', async (req, res) => {
  const { name, theory, passingPercent, moduleId } = req.body
  try {
    const ModuleId = await resolveModuleId(moduleId)
    if (ModuleId === undefined) return res.status(400).json({ success: false, message: 'Модуль не найден.' })
    await db._unitOfWork.repositoryLesson.add({ Name: name, Theory: theory, PassingPercent: passingPercent, ModuleId })
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message })
  }
})

app.put('/api/admin/lessons/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  const { name, theory, passingPercent, moduleId } = req.body
  try {
    const lesson = await db._unitOfWork.repositoryLesson.getById(id)
    if (!lesson) return res.status(404).json({ success: false })
    const ModuleId = moduleId === undefined ? lesson.ModuleId : await resolveModuleId(moduleId)
    if (ModuleId === undefined) return res.status(400).json({ success: false, message: 'Модуль не найден.' })
    await lesson.update({ Name: name, Theory: theory, PassingPercent: passingPercent, ModuleId })
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

app.delete('/api/admin/lessons/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  try {
    const lesson = await db._unitOfWork.repositoryLesson.getById(id)
    if (!lesson) return res.status(404).json({ success: false })
    await db._unitOfWork.repositoryTask.removeRange(lesson.Tasks)
    await db._unitOfWork.repositoryLesson.remove(lesson)
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

// -админ: задания урока
app.post('/api/admin/tasks', async (req, res) => {
  const { lessonId } = req.body || {}
  const task = taskFromRequest(req.body)
  if (!task) return res.status(400).json({ success: false })
  try {
    await db._unitOfWork.repositoryTask.add({ LessonId: lessonId, ...task })
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

app.put('/api/admin/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  const changes = taskFromRequest(req.body)
  if (!changes) return res.status(400).json({ success: false })
  try {
    const task = await db._unitOfWork.repositoryTask.getById(id)
    if (!task) return res.status(404).json({ success: false })
    await task.update(changes)
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

app.delete('/api/admin/tasks/:id', async (req, res) => {
  const id = parseInt(req.params.id)
  try {
    const task = await db._unitOfWork.repositoryTask.getById(id)
    if (!task) return res.status(404).json({ success: false })
    await db._unitOfWork.repositoryTask.remove(task)
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

// -админ: пользователи и назначения
app.get('/api/admin/users', async (req, res) => {
  try {
    const users = await db._unitOfWork.repositoryUser.getAll()
    const rows = users
      .filter((u) => !u.IsAdmin)
      .map((u) => ({ id: u.Id, username: u.Name, email: u.Email, isAdmin: u.IsAdmin }))
    res.json(rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.get('/api/admin/lessons/:id/users', async (req, res) => {
  const lessonId = parseInt(req.params.id)
  try {
    const lesson = await db._unitOfWork.repositoryLesson.getById(lessonId)
    const users = lesson ? lesson.Users : []
    res.json(users.map(u => ({ id: u.Id, username: u.Name })))
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

app.post('/api/admin/lessons/:id/users', async (req, res) => {
  const lessonId = parseInt(req.params.id)
  const { userId } = req.body
  try {
    const lesson = await db._unitOfWork.repositoryLesson.getById(lessonId)
    const user = await db._unitOfWork.repositoryUser.getById(userId)
    if (!lesson || !user) return res.status(404).json({ success: false })
    await lesson.addUser(user)
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

app.delete('/api/admin/lessons/:id/users', async (req, res) => {
  const lessonId = parseInt(req.params.id)
  const { userId } = req.body
  try {
    const lesson = await db._unitOfWork.repositoryLesson.getById(lessonId)
    const user = await db._unitOfWork.repositoryUser.getById(userId)
    if (!lesson || !user) return res.status(404).json({ success: false })
    await lesson.removeUser(user)
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ success: false })
  }
})

// -голос: средний балл
app.get('/api/voice/average/:userId', async (req, res) => {
  const userId = parseInt(req.params.userId)
  try {
    const [result] = await db._unitOfWork._myDbContext.sequelize.query(
      `SELECT AVG(CAST(Grade AS FLOAT)) as avgGrade FROM VoiceProgress WHERE UserId = ${userId}`
    )
    const avg = result[0]?.avgGrade ? Math.round(result[0].avgGrade) : 0
    res.json({ average: avg })
  } catch (error) {
    console.error('Ошибка получения среднего балла:', error)
    res.status(500).json({ average: 0 })
  }
})

// -лексикон: шаг прогресса слова
app.post('/api/lexicon/update-progress', async (req, res) => {
  const userId = readStudySession(req)
  const wordId = Number(req.body.wordId)
  if (!userId) return res.status(401).json({ success: false })
  if (!Number.isSafeInteger(wordId) || wordId < 1) return res.status(400).json({ success: false })
  try {
    const context = db._unitOfWork._myDbContext
    const result = await saveWordProgress(context, userId, wordId)
    if (!result) return res.status(404).json({ success: false })
    if (result.justLearned) {
      await syncWordAwards(context, userId).catch(error => console.error('Word achievements:', error))
    }
    res.json({ success: true, ...result })
  } catch (error) {
    console.error('POST /api/lexicon/update-progress:', error)
    res.status(500).json({ success: false })
  }
})

// -статистика: фильтр по периоду
function filterStatisticsByPeriod(statRows, period) {
  const plain = statRows.map((s) => toPlain(s));
  const now = new Date();
  const toLocalKey = (value) => {
    const d = new Date(value)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }
  if (period === 'day') {
    const todayStr = toLocalKey(now)
    return plain.filter((s) => {
      const dStr = toLocalKey(s.Date)
      return dStr === todayStr;
    });
  }
   if (period === 'week') {
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return plain.filter((s) => new Date(s.Date) >= weekAgo);
  }
  return plain;
}
// -настройки обучения
app.get('/api/auth/user/:id/settings', async (req, res) => {
  try {
    const userId = parseInt(req.params.id)

    const [settings] = await db._unitOfWork._myDbContext.sequelize.query(
      'SELECT * FROM UserSettings WHERE UserId = :userId',
      { replacements: { userId } }
    )

    if (settings && settings.length > 0) {
      const row = settings[0]
      res.json({
        success: true,
        settings: {
          modeLearningWords: dbLearningModeToClient(row.ModelLearningWords),
          modeLearningTasks: dbLearningModeToClient(row.ModelLearningTasks),
          countRepeatWordForLearned: row.CountRepeatWordForLearned,
          countLearningWordSimultaneously: row.CountLearningWordSimultaneously,
          dailyWordGoal: row.DailyWordGoal ?? 50,
        },
      })
    } else {
      res.json({
        success: true,
        settings: {
          modeLearningWords: 1,
          modeLearningTasks: 1,
          countRepeatWordForLearned: 5,
          countLearningWordSimultaneously: 10,
          dailyWordGoal: 50,
        },
      })
    }
  } catch (error) {
    console.error('Ошибка получения настроек:', error)
    res.status(500).json({ success: false })
  }
})

app.put('/api/auth/user/:id/settings', async (req, res) => {
  const { modeLearningWords, modeLearningTasks, countRepeatWordForLearned, countLearningWordSimultaneously, dailyWordGoal } = req.body
  const userId = parseInt(req.params.id, 10)

  if (readStudySession(req) !== userId) return res.status(401).json({ success: false })
  if (dailyWordGoal !== undefined && (!Number.isInteger(dailyWordGoal) || dailyWordGoal < 1 || dailyWordGoal > 2147483647)) {
    return res.status(400).json({ success: false, error: 'Введите целое положительное число для дневной цели.' })
  }

  try {
    let settings = await db._unitOfWork.repositoryUserSettings.getByUserId(userId)

    const mlw = clientLearningModeToDbString(modeLearningWords)
    const mlt = clientLearningModeToDbString(modeLearningTasks)
    const cr = Number(countRepeatWordForLearned) || 5
    const cs = Number(countLearningWordSimultaneously) || 10

    if (!settings) {
      await db._unitOfWork.repositoryUserSettings.add({
        UserId: userId,
        CountRepeatWordForLearned: cr,
        CountLearningWordSimultaneously: cs,
        DailyWordGoal: dailyWordGoal ?? 50,
        ModelLearningWords: mlw,
        ModelLearningTasks: mlt,
      })
    } else {
      await db._unitOfWork._myDbContext.sequelize.query(
        `UPDATE UserSettings
         SET ModelLearningWords = :mlw,
             ModelLearningTasks = :mlt,
             CountRepeatWordForLearned = :cr,
             CountLearningWordSimultaneously = :cs,
             DailyWordGoal = COALESCE(:dailyWordGoal, DailyWordGoal)
         WHERE UserId = :userId`,
        { replacements: { mlw, mlt, cr, cs, userId, dailyWordGoal: dailyWordGoal ?? null } }
      )
    }
    
    await db._unitOfWork.save()
    res.json({ success: true })
  } catch (error) {
    console.error('Ошибка сохранения настроек:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})