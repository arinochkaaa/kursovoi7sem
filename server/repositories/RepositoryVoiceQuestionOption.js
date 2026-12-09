// -репозиторий voicequestionoptions
class RepositoryVoiceQuestionOption {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async listByQuestion(questionId) {
    return this._context.VoiceQuestionOptions.findAll({
      where: { QuestionId: questionId },
      order: [['Id', 'ASC']],
    })
  }

  async add(row) {
    return this._context.VoiceQuestionOptions.create(row)
  }

  async removeByQuestion(questionId) {
    return this._context.VoiceQuestionOptions.destroy({ where: { QuestionId: questionId } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryVoiceQuestionOption }
