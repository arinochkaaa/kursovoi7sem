import { Op } from 'sequelize'

class RepositoryLexiconProgress {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    const progresses = await this._context.LexiconProgresses.findAll()
    return progresses
  }

  async getUserDictionary(userId, dictionaryId) {
    const progresses = await this._context.LexiconProgresses.findAll({
      include: [{
        model: this._context.Words,
        as: 'Word',
        required: true,
        include: [{
          model: this._context.Dictionaries,
          as: 'Dictionaries',
          where: { Id: dictionaryId },
          through: { attributes: [] },
          required: true
        }]
      }],
      where: { UserId: userId }
    })
    return progresses
  }

  async get(userId, wordId) {
    const progress = await this._context.LexiconProgresses.findOne({
      where: { UserId: userId, WordId: wordId }
    })
    return progress
  }

  async findByUserAndWordIds(userId, wordIds) {
    if (!Array.isArray(wordIds) || wordIds.length === 0) return []
    const progresses = await this._context.LexiconProgresses.findAll({
      where: {
        UserId: userId,
        WordId: { [Op.in]: wordIds }
      }
    })
    return progresses
  }

  async add(lexiconProgress) {
    const newProgress = await this._context.LexiconProgresses.create(lexiconProgress)
    return newProgress
  }

  async clearDictionarySuccess(userId, dictionaryId) {
    const progresses = await this.getUserDictionary(userId, dictionaryId)
    for (const progress of progresses) {
      await progress.destroy()
    }
  }

  async clearAllDictionariesSuccess(userId) {
    await this._context.LexiconProgresses.destroy({
      where: { UserId: userId }
    })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryLexiconProgress }