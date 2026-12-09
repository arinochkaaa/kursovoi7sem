import 'dotenv/config'
import { Transaction } from 'sequelize'
import { sequelize } from '../config/database.js'
import { routeContent } from './grammar-route-content.js'
import { initModels } from '../models/index.js'

const vocabulary = [
  ['swimming pool', '/ˈswɪmɪŋ puːl/', 'бассейн', 'The hotel has a swimming pool.'],
  ['ticket', '/ˈtɪkɪt/', 'билет', 'I bought a bus ticket.'],
  ['museum', '/mjuˈziːəm/', 'музей', 'We visited a museum.'],
  ['breakfast', '/ˈbrekfəst/', 'завтрак', 'Breakfast starts at seven.'],
  ['journey', '/ˈdʒɜːni/', 'поездка', 'The journey took two hours.'],
]

const grammar = [
  ['Present Simple', 'Для привычек используем Present Simple. С he, she и it добавляем -s к глаголу.', 'She visits the museum every Sunday.', 'Она посещает музей каждое воскресенье.'],
  ['Past Simple', 'Для законченного действия в прошлом используем Past Simple. У go форма прошедшего времени — went.', 'We went to the swimming pool yesterday.', 'Мы ходили в бассейн вчера.'],
  ['Present Continuous', 'Для действия, которое происходит сейчас, используем am, is или are и глагол с окончанием -ing.', 'I am buying a ticket now.', 'Я сейчас покупаю билет.'],
  ['There is и there are', 'There is употребляется с одним предметом, there are — с несколькими.', 'There is a museum near the station.', 'Рядом с вокзалом есть музей.'],
  ['Предлоги времени', 'At ставится перед точным временем, on — перед днями недели, in — перед месяцами и годами.', 'Breakfast starts at seven on Monday.', 'В понедельник завтрак начинается в семь.'],
]

const gapLessons = [
  ['Артикли a, an и the', 'Перед единичным предметом, о котором упоминаем впервые, обычно ставим a или an. Выбор зависит от звука: a ticket, an apple. The указывает на уже известный или конкретный предмет.', 'She ate ___ apple.', 'She ate an apple.', 'Она съела яблоко.', 'article'],
  ['Неправильные глаголы в Past Simple', 'У неправильных глаголов прошедшую форму нужно запоминать. У go это went, у see — saw, у buy — bought. Yesterday часто указывает на законченное действие в прошлом.', 'Yesterday we ___ to the museum.', 'Yesterday we went to the museum.', 'Вчера мы сходили в музей. Глагол: go.', 'irregular'],
  ['Слова по смыслу: can и can’t', 'Can выражает умение или возможность, а can’t — их отсутствие. После can и can’t ставим глагол без to: I can swim.', 'She ___ swim, so she stays in the shallow end.', "She can't swim, so she stays in the shallow end.", 'Она не умеет плавать, поэтому остаётся на мелководье.', 'grammar-word'],
]

const voiceLessons = [
  ['Morning routine', 'I wake up at seven every morning. I make tea and eat breakfast. Then I walk to the bus stop and go to university.', 'What does the narrator drink?', 'Tea', 'Coffee', 'Juice', 'I wake up at seven every morning.'],
  ['A visit to the museum', 'On Saturday, Alex went to the city museum. He bought a ticket at the entrance. His favourite room was full of old photographs.', 'What was in his favourite room?', 'Old photographs', 'Musical instruments', 'New books', 'He bought a ticket at the entrance.'],
  ['At the swimming pool', 'Maria visited the swimming pool after class. She swam for half an hour. Afterwards, she met a friend and they walked home together.', 'How long did Maria swim?', 'Half an hour', 'Two hours', 'Ten minutes', 'She swam for half an hour.'],
  ['Taking the train', 'We arrived at the station early. Our train left at nine. During the journey, we looked out the window and saw green fields.', 'When did the train leave?', 'At nine', 'At seven', 'At noon', 'We arrived at the station early.'],
  ['Plans for the weekend', 'This weekend, Daniel is going to help his sister cook dinner. They will buy vegetables at the market. In the evening, their friends are coming over.', 'Where will they buy vegetables?', 'At the market', 'At the station', 'At the museum', 'Their friends are coming over.'],
]

async function ensure(model, where, defaults, transaction) {
  const existing = await model.findOne({ where, transaction })
  return existing || model.create({ ...where, ...defaults }, { transaction })
}

async function seed() {
  const { Users, Dictionaries, Words, DictionaryWords, Lessons, LessonUsers, Tasks, GrammarModules,
    VoiceLessons, VoiceQuestions, VoiceQuestionOptions } = initModels(sequelize)
  await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async transaction => {
    const admin = await Users.findOne({ where: { IsAdmin: true }, order: [['Id', 'ASC']], transaction })
    if (!admin) throw new Error('Сначала запустите приложение, чтобы создать администратора.')
    const users = await Users.findAll({ attributes: ['Id'], transaction })
    if (process.argv.includes('--grammar-route')) {
      for (const [Name, Landscape, lessons] of routeContent) {
        const module = await ensure(GrammarModules, { Landscape }, { Name }, transaction)
        for (const [name, Theory, EnglishSentence, RussianSentence] of lessons) {
          const lesson = await ensure(Lessons, { Name: `Демо · ${name}` }, {
            ModuleId: module.Id, Theory, PassingPercent: 70,
          }, transaction)
          await ensure(Tasks, { LessonId: lesson.Id, EnglishSentence }, { RussianSentence }, transaction)
          for (const user of users) {
            await ensure(LessonUsers, { LessonId: lesson.Id, UserId: user.Id }, {}, transaction)
          }
        }
      }
      console.log(`Дополнено локаций: ${routeContent.length}.`)
      return
    }
    if (process.argv.includes('--grammar-gaps')) {
      for (const [name, Theory, GapPrompt, EnglishSentence, RussianSentence, ExerciseType] of gapLessons) {
        const lesson = await ensure(Lessons, { Name: `Демо · ${name}` }, { Theory, PassingPercent: 70 }, transaction)
        await ensure(Tasks, { LessonId: lesson.Id, EnglishSentence }, { RussianSentence, ExerciseType, GapPrompt }, transaction)
        for (const user of users) {
          await ensure(LessonUsers, { LessonId: lesson.Id, UserId: user.Id }, {}, transaction)
        }
      }
      console.log(`Добавлены примеры для ${gapLessons.length} видов заданий.`)
      return
    }
    const dict = await ensure(Dictionaries, { Name: 'Демо · Поездки и повседневные дела', CreatorId: admin.Id }, {}, transaction)

    for (const [EnglishSpelling, Transcription, RussianSpelling, Description] of vocabulary) {
      const word = await ensure(Words, { EnglishSpelling, RussianSpelling }, { Transcription, Description }, transaction)
      await ensure(DictionaryWords, { DictionaryId: dict.Id, WordId: word.Id }, {}, transaction)
    }

    for (const [name, Theory, EnglishSentence, RussianSentence] of grammar) {
      const lesson = await ensure(Lessons, { Name: `Демо · ${name}` }, { Theory, PassingPercent: 70 }, transaction)
      await ensure(Tasks, { LessonId: lesson.Id, EnglishSentence }, { RussianSentence }, transaction)
      for (const user of users) {
        await ensure(LessonUsers, { LessonId: lesson.Id, UserId: user.Id }, {}, transaction)
      }
    }

    for (const [title, Text, Question, correct, wrong1, wrong2, Answer] of voiceLessons) {
      const lesson = await ensure(VoiceLessons, { Title: `Демо · ${title}`, CreatedBy: admin.Id }, { Text, Difficulty: 1 }, transaction)
      const dictation = await ensure(VoiceQuestions, { LessonId: lesson.Id, QuestionType: '1', Answer }, { Question: Answer }, transaction)
      if (dictation.Question === 'Repeat the sentence in English.') {
        await dictation.update({ Question: Answer }, { transaction })
      }
      const choice = await ensure(VoiceQuestions, { LessonId: lesson.Id, QuestionType: '2', Question }, {}, transaction)
      for (const [OptionText, IsCorrect] of [[wrong1, false], [correct, true], [wrong2, false]]) {
        await ensure(VoiceQuestionOptions, { QuestionId: choice.Id, OptionText }, { IsCorrect }, transaction)
      }
    }

    console.log(`Демо: ${vocabulary.length} слов, ${grammar.length} уроков грамматики, ${voiceLessons.length} голосовых уроков. Назначено аккаунтам: ${users.length}.`)
  })
}

try {
  await seed()
} finally {
  await sequelize.close()
}
