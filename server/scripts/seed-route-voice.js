import 'dotenv/config'
import { sequelize } from '../config/database.js'
import { initModels } from '../models/index.js'

// Each passage practises the grammar taught in the corresponding location.
const lessons = [
  ['Лес', 'Тропа после дождя', 1, 'Maya walks in the forest every Saturday. She usually takes the path near the stream. Last Saturday, she found a fallen branch across it. She walked around the branch and took a photo. Today, she is showing the photo to a park worker. He is marking a safer path on his map.', 'What did Maya find last Saturday?', 'A fallen branch', 'A lost map', 'A broken bridge'],
  ['Болото', 'Утро у настила', 1, 'There is a wooden path through the marsh. There are two benches near the start. At eight on Monday, Lena meets a guide by a gate. The guide hands her a map. The map shows a pond near the path. In autumn, there is often mist over the pond.', 'When does Lena meet the guide?', 'At eight on Monday', 'At noon on Sunday', 'At nine on Friday'],
  ['Поляна', 'Пикник на поляне', 1, 'Yesterday we went to a meadow and brought some bread. We saw a rabbit near the trees. Today I can see the same clearing from the hill, but I cannot see the rabbit. My friend is carrying a heavy basket. Could you help her with it? We can eat under that tree.', 'What did they see yesterday?', 'A rabbit', 'A horse', 'A fox'],
  ['Берег реки', 'По тропе вдоль реки', 1, 'Stand next to the sign at the entrance. Walk along the river until you reach a bridge. There is a boat under the bridge. Go across the bridge and turn left. Put your bag on the bench, but do not leave it there when you swim. Stay in the marked area.', 'Where is the boat?', 'Under the bridge', 'Next to the sign', 'On the bench'],
  ['Холмы', 'Две тропы', 1, 'The path on the left is shorter than the one on the right. The path on the right is quieter, but it is not as wide as the other path. The highest point is behind the old oak. From there, the small hill looks as green as the valley. The easiest descent follows a fence.', 'Which path is quieter?', 'The right path', 'The left path', 'The path behind the fence'],
  ['Горы', 'Правила у перевала', 2, 'Hikers must stay on the marked trail. The guide has to check the weather before the group leaves. You should carry water even on a cool day. You do not have to bring a helmet for the lower trail, but you must not enter the climbing area without one. If you feel tired, you should tell the guide.', 'What must hikers do?', 'Stay on the marked trail', 'Climb without a helmet', 'Carry the guide’s bag'],
  ['Озеро', 'Лодки и запасы', 2, 'There are three boats by the lake, but there is not much space in the smallest one. How many bags can we take? We have some towels and two bottles of water. Do we have any spare cups? The guide says we can choose any boat that has enough seats.', 'What do they already have?', 'Some towels and water', 'Four spare boats', 'No bottles'],
  ['Пустыня', 'План перед жарой', 2, 'We are going to leave before sunrise because we planned a long walk. Look at those clouds of dust. It is going to be windy. If the wind gets stronger, we will wait at the shelter. I will tell the rest of the group about the change.', 'What will the group do if the wind gets stronger?', 'Wait at the shelter', 'Leave at noon', 'Walk faster'],
  ['Саванна', 'Наблюдение за животными', 2, 'Our guide usually starts early. We often sit quietly near a waterhole. Today a group of zebras approached slowly. How often do they come here? The guide says they sometimes arrive before sunrise, but their habits change when water is scarce. We record what we see carefully.', 'How did the zebras approach?', 'Slowly', 'Noisily', 'Very quickly'],
  ['Вишнёвый лес', 'Цветущие вишни', 2, 'Have you ever visited a forest during cherry blossom season? I have been here twice, but I have never seen so many flowers. The trees have just started to bloom on the northern slope. Our friends have already reached the clearing. We have not taken any photos yet.', 'What have the speakers not done yet?', 'Taken photos', 'Visited the forest', 'Reached the northern slope'],
  ['Остров', 'Чей это рюкзак?', 2, 'Our guide showed us a map and pointed to our tents. She asked me to carry her bag, and I handed it to her at the beach. Another bag was lying beside mine. A visitor thought it was theirs, but the label showed that it was ours. The guide returned their bag to them later.', 'Whose bag was beside the narrator’s?', 'The narrator’s group’s bag', 'The visitor’s bag', 'The guide’s bag'],
  ['Арктика', 'Ветер у станции', 3, 'We were checking the equipment while the weather team was recording the wind. I was fastening a cable when the alarm sounded. While my colleague was calling the station, I was looking for the loose connection. When the signal returned, we noted the time. The wind was still blowing hard when we finished.', 'What was the narrator doing when the alarm sounded?', 'Fastening a cable', 'Calling the station', 'Recording the wind'],
  ['Ледяная пещера', 'Как устроен вход', 3, 'The entrance is closed when the ice becomes unstable. The main passage was discovered by a local survey team in spring. The first map was drawn with a pencil. Today, the walls are photographed by researchers each month. Several fragile areas were marked by volunteers during the last visit.', 'Who discovered the main passage?', 'A local survey team', 'The volunteers', 'Visitors taking photographs'],
  ['Джунгли', 'Гид и лесная тропа', 3, 'We met a guide who studies forest birds. She showed us a path that leads to the river. We stopped at a place where the trees form a natural shelter. A bird that usually stays high in the trees landed nearby. The guide who recognised its call wrote down the time.', 'Where did the group stop?', 'Where the trees form a shelter', 'In a village by the road', 'At the entrance to a cave'],
]

const spokenQuestions = [
  ['Where does Maya usually walk?', 'On the path near the stream.'],
  ['What does the guide give Lena?', 'A map.'],
  ['What did the group bring to the meadow?', 'Some bread.'],
  ['Where should you put your bag after crossing the bridge?', 'On the bench.'],
  ['Where is the highest point?', 'Behind the old oak.'],
  ['What must the guide check before the group leaves?', 'The weather.'],
  ['How many boats are by the lake?', 'Three boats.'],
  ['When is the group going to leave?', 'Before sunrise.'],
  ['Where does the group often sit?', 'Near a waterhole.'],
  ['Who has already reached the clearing?', 'The speakers’ friends.'],
  ['Where did the narrator hand the guide her bag?', 'At the beach.'],
  ['What was the narrator’s colleague doing while the narrator looked for the loose connection?', 'Calling the station.'],
  ['When was the main passage discovered?', 'In spring.'],
  ['What does the guide study?', 'Forest birds.'],
]

try {
  const { Users, VoiceLessons, VoiceQuestions, VoiceQuestionOptions } = initModels(sequelize)
  await sequelize.transaction(async transaction => {
    const admin = await Users.findOne({ where: { IsAdmin: true }, order: [['Id', 'ASC']], transaction })
    if (!admin) throw new Error('Администратор не найден.')
    for (const [index, [location, title, Difficulty, Text, Question, correct, ...wrong]] of lessons.entries()) {
      const [lesson] = await VoiceLessons.findOrCreate({
        where: { Title: location + ' · ' + title, CreatedBy: admin.Id }, defaults: { Difficulty, Text }, transaction,
      })
      const sentence = Text.match(/[^.!?]+[.!?]+/g)[1].trim()
      const [spokenQuestion, spokenAnswer] = spokenQuestions[index]
      const oldExercise = await VoiceQuestions.findOne({
        where: { LessonId: lesson.Id, QuestionType: '1', Question: sentence, Answer: sentence }, transaction,
      })
      const updatedExercise = await VoiceQuestions.findOne({
        where: { LessonId: lesson.Id, QuestionType: '1', Question: spokenQuestion }, transaction,
      })
      if (oldExercise && !updatedExercise) {
        await oldExercise.update({ Question: spokenQuestion, Answer: spokenAnswer }, { transaction })
      }
      for (const [QuestionType, prompt, Answer] of [['1', spokenQuestion, spokenAnswer], ['2', Question, correct]]) {
        const [exercise] = await VoiceQuestions.findOrCreate({
          where: { LessonId: lesson.Id, QuestionType, Question: prompt }, defaults: { Answer }, transaction,
        })
        if (QuestionType === '2') {
          for (const OptionText of [wrong[0], correct, wrong[1]]) {
            await VoiceQuestionOptions.findOrCreate({
              where: { QuestionId: exercise.Id, OptionText }, defaults: { IsCorrect: OptionText === correct }, transaction,
            })
          }
        }
      }
    }
  })
  console.log(`Голосовые уроки маршрута: ${lessons.length}`)
} finally {
  await sequelize.close()
}
