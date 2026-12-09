// -репозиторий userachievements
class RepositoryUserAchievement {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async find(userId, achievementId) {
    return this._context.UserAchievements.findOne({
      where: { UserId: userId, AchievementId: achievementId },
    })
  }

  async add(row) {
    return this._context.UserAchievements.create(row)
  }

  async listByUser(userId) {
    return this._context.UserAchievements.findAll({ where: { UserId: userId } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryUserAchievement }
