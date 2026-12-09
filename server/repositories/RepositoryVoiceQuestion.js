// -репозиторий voicequestions
class RepositoryVoiceQuestion {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async listByLesson(lessonId) {
    return this._context.VoiceQuestions.findAll({
      where: { LessonId: lessonId },
      order: [['Id', 'ASC']],
    })
  }

  async getById(id) {
    return this._context.VoiceQuestions.findByPk(id)
  }

  async add(row) {
    return this._context.VoiceQuestions.create(row)
  }

  async remove(id) {
    return this._context.VoiceQuestions.destroy({ where: { Id: id } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryVoiceQuestion }
