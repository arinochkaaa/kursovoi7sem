// -репозиторий voiceprogress
class RepositoryVoiceProgress {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async findByUserAndLesson(userId, lessonId) {
    return this._context.VoiceProgress.findOne({ where: { UserId: userId, LessonId: lessonId } })
  }

  async add(row) {
    return this._context.VoiceProgress.create(row)
  }

  async update(id, data) {
    const row = await this._context.VoiceProgress.findByPk(id)
    if (!row) return null
    await row.update(data)
    return row
  }

  async listByUser(userId) {
    return this._context.VoiceProgress.findAll({ where: { UserId: userId } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryVoiceProgress }
