// -репозиторий lessonusers
class RepositoryLessonUser {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async find(lessonId, userId) {
    return this._context.LessonUsers.findOne({ where: { LessonId: lessonId, UserId: userId } })
  }

  async add(row) {
    return this._context.LessonUsers.create(row)
  }

  async remove(lessonId, userId) {
    return this._context.LessonUsers.destroy({ where: { LessonId: lessonId, UserId: userId } })
  }

  async listByUser(userId) {
    return this._context.LessonUsers.findAll({ where: { UserId: userId } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryLessonUser }
