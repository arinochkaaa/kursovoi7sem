import 'dotenv/config'
import { Transaction } from 'sequelize'
import { sequelize } from '../config/database.js'
import { initModels } from '../models/index.js'

const samples = [
  ['forestling', 24, 4], ['mint_tea', 48, 6], ['wordfox', 67, 1],
  ['mossyboots', 90, 8], ['book_owl', 112, 11], ['peachleaf', 139, 9],
  ['nightnotes', 156, 5], ['coco_trail', 185, 10], ['riveratlas', 219, 2],
  ['maple_tales', 255, 15], ['bluefern', 278, 13], ['littlescone', 315, 14],
  ['studycomet', 342, 3], ['quietpines', 379, 4], ['verbvoyager', 422, 12],
  ['sunnyphrase', 473, 8], ['cherryreader', 528, 9], ['silverotter', 589, 11],
  ['wordnavigator', 644, 13], ['lunarlexicon', 738, 10], ['storysummit', 834, 12],
  ['meadowlegend', 945, 7],
]

async function appendProgress(model, UserId, key, rows, transaction) {
  const existing = await model.findAll({ where: { UserId }, attributes: [key], transaction })
  const values = new Set(existing.map(row => String(row[key])))
  const missing = rows.filter(row => !values.has(String(row[key])))
  if (missing.length) await model.bulkCreate(missing, { transaction })
}

try {
  const db = initModels(sequelize)
  const { Users, StudyProfiles, StudyRewards } = db
  await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async transaction => {
    const order = [['Id', 'ASC']]
    const words = await db.Words.findAll({ attributes: ['Id'], order, transaction })
    const tasks = await db.Tasks.findAll({ attributes: ['Id', 'LessonId'], order: [['LessonId', 'ASC'], ...order], transaction })
    const lessons = await db.Lessons.findAll({ attributes: ['Id', 'ModuleId'], transaction })
    const taskCounts = new Map()
    const moduleByLesson = new Map(lessons.map(lesson => [lesson.Id, lesson.ModuleId]))
    for (const task of tasks) {
      const moduleId = moduleByLesson.get(task.LessonId)
      if (moduleId) taskCounts.set(moduleId, (taskCounts.get(moduleId) || 0) + 1)
    }
    const voices = await db.VoiceLessons.findAll({ attributes: ['Id'], order, transaction })
    const names = ['Алина', 'Марк', 'Софья', 'Максим', 'Анна', 'Кира', 'Илья', 'Ева', 'Артём', 'Полина', 'Дарья', 'Михаил', 'Лиза', 'Никита', 'Саша', 'Вика', 'Мила', 'Роман', 'Юля', 'Даниил', 'Лера', 'Матвей']
    for (const [index, [nickname, points, skin]] of samples.entries()) {
      const email = nickname + '@ranking-demo.invalid'
      const [user] = await Users.findOrCreate({
        where: { Email: email }, defaults: { Name: nickname, Password: 'demo-account-no-login', IsAdmin: false }, transaction,
      })
      const nicknameOwner = await StudyProfiles.findOne({ where: { Nickname: nickname }, transaction })
      const availableNickname = !nicknameOwner || nicknameOwner.UserId === user.Id ? nickname : 'demo_' + user.Id
      const UserId = user.Id
      await user.update({ Name: names[index] }, { transaction })
      await StudyProfiles.upsert({ UserId, Nickname: availableNickname, Skin: skin, Background: index % 9 }, { transaction })
      const learned = 8 + index * 6 + (index * 17) % 31
      const wordRows = Array.from({ length: Math.min(words.length, learned + 9) }, (_, i) => ({
        UserId, WordId: words[(index * 23 + i) % words.length].Id,
        ProgressCount: i < learned ? 5 + i % 4 : 1 + i % 4,
      }))
      const taskRows = tasks.slice(0, 3 + index * 9).map(task => ({ UserId, TaskId: task.Id }))
      const voiceRows = voices.slice(0, Math.floor(index * .62)).map((voice, i) => {
        const score = 61 + (index * 7 + i * 11) % 38
        return { UserId, LessonId: voice.Id, Accuracy: score, Grade: score }
      })
      const days = 3 + index
      const statistics = Array.from({ length: days }, (_, day) => ({
        UserId, Date: new Date(Date.UTC(2026, 11, 5 - day * 2 - index % 4)).toISOString().slice(0, 10),
        WordCount: Math.floor((learned * 5 + day) / days),
        TasksCount: Math.floor((taskRows.length + day) / days),
      }))
      await appendProgress(db.LexiconProgresses, UserId, 'WordId', wordRows, transaction)
      await appendProgress(db.GrammarProgresses, UserId, 'TaskId', taskRows, transaction)
      await appendProgress(db.VoiceProgress, UserId, 'LessonId', voiceRows, transaction)
      await appendProgress(db.Statistics, UserId, 'Date', statistics, transaction)
      const completedByModule = new Map()
      for (const task of tasks.slice(0, taskRows.length)) {
        const moduleId = moduleByLesson.get(task.LessonId)
        if (moduleId) completedByModule.set(moduleId, (completedByModule.get(moduleId) || 0) + 1)
      }
      for (const [TargetId, count] of completedByModule) {
        if (count === taskCounts.get(TargetId)) {
          await StudyRewards.findOrCreate({
            where: { UserId, Kind: 'module', TargetId }, defaults: { Amount: 0 }, transaction,
          })
        }
      }
      await StudyRewards.upsert({ UserId: user.Id, Kind: 'demo', TargetId: 0, Amount: points }, { transaction })
    }
  })
  console.log(`Демонстрационные участники рейтинга: ${samples.length}`)
} finally {
  await sequelize.close()
}
