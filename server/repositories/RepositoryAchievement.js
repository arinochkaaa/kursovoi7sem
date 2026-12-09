class RepositoryAchievement {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    const achievements = await this._context.Achievements.findAll()
    return achievements
  }

  async add(achievement) {
    const newAchievement = await this._context.Achievements.create(achievement)
    return newAchievement
  }

  async getById(id) {
    const achievement = await this._context.Achievements.findByPk(id)
    return achievement
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryAchievement }