import 'dotenv/config'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Op, Transaction } from 'sequelize'
import { sequelize } from '../config/database.js'
import { initModels } from '../models/index.js'

const data = async file => readFile(new URL(`./curriculum/${file}`, import.meta.url), 'utf8')
const lines = value => value.trim().split(/\r?\n/)
const unique = values => new Set(values).size === values.length
const wordKey = (english, russian) => JSON.stringify([english.toLowerCase(), russian.toLowerCase()])
const textParts = value => value.match(/[^.!?]+[.!?]+/g)?.map(s => s.trim()) || []
const demo = title => `Демо · ${title}`
const cleanTitle = title => title.replace(/^Демо · /, '')

const dictionaries = JSON.parse(await data('vocabulary.json'))
const gapAnswers = lines(await data('gaps.txt'))
const grammar = lines(await data('grammar.txt')).map((line, index) => {
  const [name, rawTheory, ...examples] = line.split('|')
  const Theory = rawTheory.split('~').map((part, i) => i % 2 === 0 ? part + '\n' : part + '\n\n').join('').trim()
  const tasks = examples.map((example, taskIndex) => {
    const [EnglishSentence, RussianSentence] = example.split('=')
    if (taskIndex > 0) return { EnglishSentence, RussianSentence }
    const answer = gapAnswers[index]
    const location = EnglishSentence.indexOf(answer)
    assert.ok(location !== -1, `Missing ${answer} in ${EnglishSentence}`)
    const ExerciseType = name === 'Артикли a, an и the' ? 'article'
      : name === 'Неправильные глаголы в Past Simple' ? 'irregular' : 'grammar-word'
    const GapPrompt = EnglishSentence.slice(0, location) + '___' + EnglishSentence.slice(location + answer.length)
    return { EnglishSentence, RussianSentence, ExerciseType, GapPrompt }
  })
  return { name, Theory, tasks }
})
const listening = lines(await data('listening.txt')).map(line => {
  const [level, Title, Text, ...items] = line.split('|')
  const questions = items.map(item => {
    const [Question, choices] = item.split('=')
    return { Question, options: choices.split(';') }
  })
  return { Title, Text, Difficulty: Number(level), sentences: textParts(Text), questions }
})

assert.equal(dictionaries.length, 45)
assert.ok(unique(dictionaries.map(item => item.name)))
for (const { words } of dictionaries) {
  assert.equal(words.length, 50)
  assert.ok(unique(words.map(([word]) => word)))
  assert.ok(words.every(([en, ru, ipa]) => en && ru && en.length <= 100 && ru.length <= 100 && ipa.length <= 100))
}
assert.equal(grammar.length, 42)
assert.ok(unique(grammar.map(item => item.name)))
assert.ok(grammar.every(item => item.Theory.length >= 500 && item.tasks.length === 4 &&
  unique(item.tasks.map(task => task.EnglishSentence)) && item.tasks.every(task => task.EnglishSentence && task.RussianSentence)))
assert.equal(listening.length, 20)
assert.ok(unique(listening.map(item => item.Title)))
assert.deepEqual([1, 2, 3].map(level => listening.filter(item => item.Difficulty === level).length), [7, 7, 6])
assert.ok(listening.every(item => item.sentences.length >= 10 && item.sentences.length <= 15 &&
  item.questions.length === 2 && item.questions.every(q => q.Question && q.options.length === 3 && unique(q.options))))

async function insertInBatches(model, values, transaction) {
  for (let i = 0; i < values.length; i += 200) {
    await model.bulkCreate(values.slice(i, i + 200), { transaction })
  }
}

async function importVocabulary(models, adminId, transaction) {
  const { Dictionaries, Words, DictionaryWords } = models
  const needed = new Map()
  for (const { words } of dictionaries) {
    for (const [EnglishSpelling, RussianSpelling, Transcription] of words) {
      const key = wordKey(EnglishSpelling, RussianSpelling)
      needed.set(key, { EnglishSpelling, RussianSpelling, Transcription })
    }
  }
  const indexedWords = async () => new Map((await Words.findAll({
    attributes: ['Id', 'EnglishSpelling', 'RussianSpelling'], order: [['Id', 'DESC']], transaction,
  })).map(word => [wordKey(word.EnglishSpelling, word.RussianSpelling), word.Id]))
  let ids = await indexedWords()
  await insertInBatches(Words, [...needed].filter(([key]) => !ids.has(key)).map(([, row]) => row), transaction)
  ids = await indexedWords()
  for (const { name, words } of dictionaries) {
    const [dictionary] = await Dictionaries.findOrCreate({ where: { Name: name, CreatorId: adminId }, transaction })
    const links = await DictionaryWords.findAll({ where: { DictionaryId: dictionary.Id }, transaction })
    const linked = new Set(links.map(link => link.WordId))
    const desired = words.map(([english, russian]) => {
      const id = ids.get(wordKey(english, russian))
      assert.ok(id)
      return id
    })
    await insertInBatches(DictionaryWords, desired.filter(id => !linked.has(id)).map(WordId => ({
      WordId, DictionaryId: dictionary.Id,
    })), transaction)
    assert.equal(await DictionaryWords.count({ where: { DictionaryId: dictionary.Id }, transaction }), 50, name)
  }
  await Dictionaries.update({ Name: 'Поездки и повседневные дела' }, {
    where: { Name: demo('Поездки и повседневные дела'), CreatorId: adminId }, transaction,
  })
}

async function savePreviousPasses({ GrammarProgresses, LessonUsers }, lesson, existing, transaction) {
  if (!existing.length || existing.length >= 5) return
  const responses = await GrammarProgresses.findAll({
    where: { TaskId: { [Op.in]: existing.map(task => task.Id) } },
    attributes: ['UserId', 'TaskId'], transaction,
  })
  const completed = new Map()
  for (const response of responses) {
    if (!completed.has(response.UserId)) completed.set(response.UserId, new Set())
    completed.get(response.UserId).add(response.TaskId)
  }
  for (const [UserId, tasks] of completed) {
    const percent = Math.round(tasks.size * 100 / existing.length)
    if (percent < Number(lesson.PassingPercent ?? 70)) continue
    const [assignment] = await LessonUsers.findOrCreate({
      where: { LessonId: lesson.Id, UserId }, defaults: { PassedBeforeExpansion: true }, transaction,
    })
    if (!assignment.PassedBeforeExpansion) await assignment.update({ PassedBeforeExpansion: true }, { transaction })
  }
}

async function importGrammar(models, transaction) {
  const { Lessons, Tasks } = models
  for (const { name, Theory, tasks } of grammar) {
    const lesson = await Lessons.findOne({
      where: { Name: { [Op.in]: [demo(name), name] } }, order: [['Id', 'ASC']], transaction,
    })
    assert.ok(lesson, `Lesson not found: ${name}`)
    await lesson.update({ Name: cleanTitle(lesson.Name), Theory }, { transaction })
    const existing = await Tasks.findAll({ where: { LessonId: lesson.Id }, transaction })
    await savePreviousPasses(models, lesson, existing, transaction)
    const sentences = new Set(existing.map(task => task.EnglishSentence))
    await insertInBatches(Tasks, tasks.filter(task => !sentences.has(task.EnglishSentence))
      .map(task => ({ ...task, LessonId: lesson.Id })), transaction)
    assert.equal(await Tasks.count({ where: { LessonId: lesson.Id }, transaction }), 5, name)
  }
}

async function importListening(models, adminId, transaction) {
  const { VoiceLessons, VoiceQuestions, VoiceQuestionOptions } = models
  for (const [index, item] of listening.entries()) {
    const { Title, Text, Difficulty, sentences, questions } = item
    const values = { Title, Text, Difficulty }
    const existing = await VoiceLessons.findOne({
      where: { Title: { [Op.in]: [Title, demo(Title)] }, CreatedBy: adminId }, order: [['Id', 'ASC']], transaction,
    })
    const lesson = existing ? await existing.update(values, { transaction })
      : await VoiceLessons.create({ ...values, CreatedBy: adminId }, { transaction })
    const current = await VoiceQuestions.findAll({ where: { LessonId: lesson.Id }, order: [['Id', 'ASC']], transaction })

    const planned = [
      { Question: sentences[2], Answer: sentences[2], QuestionType: '1' },
      { Question: sentences[6], Answer: sentences[6], QuestionType: '1' },
      ...questions.map(({ Question, options }) => ({ Question, Answer: options[0], QuestionType: '2', options })),
    ]
    const byType = type => current.filter(question => question.QuestionType === type)
    const previous = { '1': byType('1'), '2': byType('2') }
    for (const [questionIndex, { options, ...fields }] of planned.entries()) {
      const stored = previous[fields.QuestionType].shift()
      const question = stored ? await stored.update(fields, { transaction })
        : await VoiceQuestions.create({ ...fields, LessonId: lesson.Id }, { transaction })
      if (!options) continue
      const old = await VoiceQuestionOptions.findAll({ where: { QuestionId: question.Id }, order: [['Id', 'ASC']], transaction })
      const offset = (index + questionIndex) % options.length
      for (let i = 0; i < options.length; i++) {
        const OptionText = options[(i + offset) % options.length]
        const data = { OptionText, IsCorrect: OptionText === fields.Answer }
        if (old[i]) await old[i].update(data, { transaction })
        else await VoiceQuestionOptions.create({ ...data, QuestionId: question.Id }, { transaction })
      }
      assert.equal(await VoiceQuestionOptions.count({ where: { QuestionId: question.Id }, transaction }), 3, question.Question)
    }
    assert.equal(await VoiceQuestions.count({ where: { LessonId: lesson.Id }, transaction }), 4, Title)
  }
}

if (process.argv.includes('--check')) {
  console.log('Материалы проверены: 42 урока грамматики, 45 словарей, 20 голосовых уроков.')
  await sequelize.close()
} else {
  try {
    const models = initModels(sequelize)
    await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async transaction => {
      const admin = await models.Users.findOne({ where: { IsAdmin: true }, order: [['Id', 'ASC']], transaction })
      assert.ok(admin, 'Администратор не найден')
      await importGrammar(models, transaction)
      await importVocabulary(models, admin.Id, transaction)
      await importListening(models, admin.Id, transaction)
    })
    console.log('Импорт завершён: 42 урока по 5 заданий, 45 новых словарей по 50 слов, 20 голосовых уроков по 4 упражнения.')
  } finally {
    await sequelize.close()
  }
}
