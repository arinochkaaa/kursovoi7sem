// -unit of work: репозитории над одним контекстом
import { RepositoryLexiconProgress } from '../repositories/RepositoryLexiconProgress.js'
import { RepositoryStatistics } from '../repositories/RepositoryStatistics.js'
import { RepositoryGrammarProgress } from '../repositories/RepositoryGrammarProgress.js'
import { RepositoryUserSettings } from '../repositories/RepositoryUserSettings.js'
import { RepositoryLesson } from '../repositories/RepositoryLesson.js'
import { RepositoryTask } from '../repositories/RepositoryTask.js'
import { RepositoryUser } from '../repositories/RepositoryUser.js'
import { RepositoryDictionary } from '../repositories/RepositoryDictionary.js'
import { RepositoryWord } from '../repositories/RepositoryWord.js'
import { RepositoryAchievement } from '../repositories/RepositoryAchievement.js'
import { RepositoryDictionaryWord } from '../repositories/RepositoryDictionaryWord.js'
import { RepositoryLessonUser } from '../repositories/RepositoryLessonUser.js'
import { RepositoryUserAchievement } from '../repositories/RepositoryUserAchievement.js'
import { RepositoryVoiceLesson } from '../repositories/RepositoryVoiceLesson.js'
import { RepositoryVoiceProgress } from '../repositories/RepositoryVoiceProgress.js'
import { RepositoryVoiceQuestion } from '../repositories/RepositoryVoiceQuestion.js'
import { RepositoryVoiceQuestionOption } from '../repositories/RepositoryVoiceQuestionOption.js'

class UnitOfWork {
  constructor(myDbContext) {
    this._myDbContext = myDbContext
    this._repositoryLexiconProgress = null
    this._repositoryStatistics = null
    this._repositoryGrammarProgress = null
    this._repositoryUserSettings = null
    this._repositoryLesson = null
    this._repositoryTask = null
    this._userRepository = null
    this._repositoryDictionary = null
    this._repositoryWord = null
    this._repositoryAchievement = null
    this._repositoryDictionaryWord = null
    this._repositoryLessonUser = null
    this._repositoryUserAchievement = null
    this._repositoryVoiceLesson = null
    this._repositoryVoiceProgress = null
    this._repositoryVoiceQuestion = null
    this._repositoryVoiceQuestionOption = null
    this.disposed = false
  }

  get repositoryLexiconProgress() {
    this._repositoryLexiconProgress =
      this._repositoryLexiconProgress || new RepositoryLexiconProgress(this._myDbContext)
    return this._repositoryLexiconProgress
  }

  get repositoryStatistics() {
    this._repositoryStatistics = this._repositoryStatistics || new RepositoryStatistics(this._myDbContext)
    return this._repositoryStatistics
  }

  get repositoryGrammarProgress() {
    this._repositoryGrammarProgress =
      this._repositoryGrammarProgress || new RepositoryGrammarProgress(this._myDbContext)
    return this._repositoryGrammarProgress
  }

  get repositoryUserSettings() {
    this._repositoryUserSettings =
      this._repositoryUserSettings || new RepositoryUserSettings(this._myDbContext)
    return this._repositoryUserSettings
  }

  get repositoryLesson() {
    this._repositoryLesson = this._repositoryLesson || new RepositoryLesson(this._myDbContext)
    return this._repositoryLesson
  }

  get repositoryTask() {
    this._repositoryTask = this._repositoryTask || new RepositoryTask(this._myDbContext)
    return this._repositoryTask
  }

  get repositoryUser() {
    this._userRepository = this._userRepository || new RepositoryUser(this._myDbContext)
    return this._userRepository
  }

  get repositoryDictionary() {
    this._repositoryDictionary = this._repositoryDictionary || new RepositoryDictionary(this._myDbContext)
    return this._repositoryDictionary
  }

  get repositoryWord() {
    this._repositoryWord = this._repositoryWord || new RepositoryWord(this._myDbContext)
    return this._repositoryWord
  }

  get repositoryAchievement() {
    this._repositoryAchievement = this._repositoryAchievement || new RepositoryAchievement(this._myDbContext)
    return this._repositoryAchievement
  }

  get repositoryDictionaryWord() {
    this._repositoryDictionaryWord =
      this._repositoryDictionaryWord || new RepositoryDictionaryWord(this._myDbContext)
    return this._repositoryDictionaryWord
  }

  get repositoryLessonUser() {
    this._repositoryLessonUser = this._repositoryLessonUser || new RepositoryLessonUser(this._myDbContext)
    return this._repositoryLessonUser
  }

  get repositoryUserAchievement() {
    this._repositoryUserAchievement =
      this._repositoryUserAchievement || new RepositoryUserAchievement(this._myDbContext)
    return this._repositoryUserAchievement
  }

  get repositoryVoiceLesson() {
    this._repositoryVoiceLesson = this._repositoryVoiceLesson || new RepositoryVoiceLesson(this._myDbContext)
    return this._repositoryVoiceLesson
  }

  get repositoryVoiceProgress() {
    this._repositoryVoiceProgress =
      this._repositoryVoiceProgress || new RepositoryVoiceProgress(this._myDbContext)
    return this._repositoryVoiceProgress
  }

  get repositoryVoiceQuestion() {
    this._repositoryVoiceQuestion =
      this._repositoryVoiceQuestion || new RepositoryVoiceQuestion(this._myDbContext)
    return this._repositoryVoiceQuestion
  }

  get repositoryVoiceQuestionOption() {
    this._repositoryVoiceQuestionOption =
      this._repositoryVoiceQuestionOption || new RepositoryVoiceQuestionOption(this._myDbContext)
    return this._repositoryVoiceQuestionOption
  }

  update(obj) {
    this._myDbContext.entry(obj).state = 'Modified'
  }

  save() {
    this._myDbContext.saveChanges()
  }

  dispose(disposing = true) {
    if (!this.disposed) {
      if (disposing) {
        this._myDbContext.dispose()
      }
      this.disposed = true
    }
  }
}

export { UnitOfWork }
