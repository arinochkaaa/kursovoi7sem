import { defineStudyFriends, defineStudyProfiles } from './StudyProfiles.js'
import { defineStudyRewards } from './StudyRewards.js'
// -модели sequelize и связи
import { defineLessonUsers } from './LessonUsers.js'
import { defineDictionaryWords } from './DictionaryWords.js'
import { defineUserAchievements } from './UserAchievements.js'
import { defineUsers } from './Users.js'
import { defineGrammarModules } from './GrammarModules.js'
import { defineLessons } from './Lessons.js'
import { defineTasks } from './Tasks.js'
import { defineAchievements } from './Achievements.js'
import { defineWords } from './Words.js'
import { defineDictionaries } from './Dictionaries.js'
import { defineStatistics } from './Statistics.js'
import { defineUserSettings } from './UserSettings.js'
import { defineGrammarProgresses } from './GrammarProgresses.js'
import { defineLexiconProgresses } from './LexiconProgresses.js'
import { defineVoiceLessons } from './VoiceLessons.js'
import { defineVoiceProgress } from './VoiceProgress.js'
import { defineVoiceQuestions } from './VoiceQuestions.js'
import { defineVoiceQuestionOptions } from './VoiceQuestionOptions.js'

function setupAssociations(m) {
  const {
    Users,
    UserSettings,
    Lessons,
    Tasks,
    Dictionaries,
    Words,
    LessonUsers,
    DictionaryWords,
    Statistics,
    GrammarProgresses,
    LexiconProgresses,
    Achievements,
    UserAchievements,
    VoiceLessons,
    VoiceProgress,
    VoiceQuestions,
    VoiceQuestionOptions,
  } = m

  Users.hasOne(UserSettings, { foreignKey: 'UserId', sourceKey: 'Id' })
  UserSettings.belongsTo(Users, { foreignKey: 'UserId', targetKey: 'Id' })

  Lessons.hasMany(Tasks, { foreignKey: 'LessonId' })
  Tasks.belongsTo(Lessons, { foreignKey: 'LessonId' })

  Lessons.belongsToMany(Users, {
    through: LessonUsers,
    foreignKey: 'LessonId',
    otherKey: 'UserId',
  })
  Users.belongsToMany(Lessons, {
    through: LessonUsers,
    foreignKey: 'UserId',
    otherKey: 'LessonId',
  })

  Dictionaries.belongsTo(Users, { as: 'Creator', foreignKey: 'CreatorId' })
  Users.hasMany(Dictionaries, { as: 'CreatedDictionaries', foreignKey: 'CreatorId' })

  Dictionaries.belongsToMany(Words, {
    through: DictionaryWords,
    foreignKey: 'DictionaryId',
    otherKey: 'WordId',
    as: 'Words',
  })
  Words.belongsToMany(Dictionaries, {
    through: DictionaryWords,
    foreignKey: 'WordId',
    otherKey: 'DictionaryId',
    as: 'Dictionaries',
  })

  Statistics.belongsTo(Users, { foreignKey: 'UserId' })
  Users.hasMany(Statistics, { foreignKey: 'UserId' })

  GrammarProgresses.belongsTo(Users, { foreignKey: 'UserId' })
  Users.hasMany(GrammarProgresses, { foreignKey: 'UserId' })
  GrammarProgresses.belongsTo(Tasks, { as: 'Task', foreignKey: 'TaskId' })
  Tasks.hasMany(GrammarProgresses, { foreignKey: 'TaskId' })

  LexiconProgresses.belongsTo(Users, { foreignKey: 'UserId' })
  Users.hasMany(LexiconProgresses, { foreignKey: 'UserId' })
  LexiconProgresses.belongsTo(Words, { as: 'Word', foreignKey: 'WordId' })
  Words.hasMany(LexiconProgresses, { foreignKey: 'WordId' })

  Users.belongsToMany(Achievements, {
    through: UserAchievements,
    foreignKey: 'UserId',
    otherKey: 'AchievementId',
  })
  Achievements.belongsToMany(Users, {
    through: UserAchievements,
    foreignKey: 'AchievementId',
    otherKey: 'UserId',
  })

  VoiceLessons.belongsTo(Users, { as: 'Author', foreignKey: 'CreatedBy' })
  Users.hasMany(VoiceLessons, { as: 'CreatedVoiceLessons', foreignKey: 'CreatedBy' })

  VoiceLessons.hasMany(VoiceProgress, { foreignKey: 'LessonId' })
  VoiceProgress.belongsTo(VoiceLessons, { foreignKey: 'LessonId' })
  Users.hasMany(VoiceProgress, { foreignKey: 'UserId' })
  VoiceProgress.belongsTo(Users, { foreignKey: 'UserId' })

  VoiceLessons.hasMany(VoiceQuestions, { foreignKey: 'LessonId' })
  VoiceQuestions.belongsTo(VoiceLessons, { foreignKey: 'LessonId' })

  VoiceQuestions.hasMany(VoiceQuestionOptions, { foreignKey: 'QuestionId' })
  VoiceQuestionOptions.belongsTo(VoiceQuestions, { foreignKey: 'QuestionId' })
}

export function initModels(sequelize) {
  const LessonUsers = defineLessonUsers(sequelize)
  const DictionaryWords = defineDictionaryWords(sequelize)
  const UserAchievements = defineUserAchievements(sequelize)
  const Users = defineUsers(sequelize)
  const GrammarModules = defineGrammarModules(sequelize)
  const Lessons = defineLessons(sequelize)
  const Tasks = defineTasks(sequelize)
  const Achievements = defineAchievements(sequelize)
  const Words = defineWords(sequelize)
  const Dictionaries = defineDictionaries(sequelize)
  const Statistics = defineStatistics(sequelize)
  const UserSettings = defineUserSettings(sequelize)
  const GrammarProgresses = defineGrammarProgresses(sequelize)
  const LexiconProgresses = defineLexiconProgresses(sequelize)
  const VoiceLessons = defineVoiceLessons(sequelize)
  const VoiceProgress = defineVoiceProgress(sequelize)
  const VoiceQuestions = defineVoiceQuestions(sequelize)
  const VoiceQuestionOptions = defineVoiceQuestionOptions(sequelize)

  const models = {
    StudyRewards: defineStudyRewards(sequelize),
    StudyProfiles: defineStudyProfiles(sequelize),
    StudyFriends: defineStudyFriends(sequelize),
    GrammarModules,
    LessonUsers,
    DictionaryWords,
    UserAchievements,
    Users,
    Lessons,
    Tasks,
    Achievements,
    Words,
    Dictionaries,
    Statistics,
    UserSettings,
    GrammarProgresses,
    LexiconProgresses,
    VoiceLessons,
    VoiceProgress,
    VoiceQuestions,
    VoiceQuestionOptions,
  }
  setupAssociations(models)
  return models
}
