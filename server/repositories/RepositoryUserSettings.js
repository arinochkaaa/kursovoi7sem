class RepositoryUserSettings {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async add(userSettings) {
    const newSettings = await this._context.UserSettings.create(userSettings)
    return newSettings
  }

  async getById(id) {
    const settings = await this._context.UserSettings.findByPk(id)
    return settings
  }

  async getByUserId(userId) {
    const settings = await this._context.UserSettings.findOne({
      where: { UserId: userId },
    })
    return settings
  }

  async update(id, data) {
    const settings = await this.getById(id)
    if (settings) {
      await settings.update(data)
      return settings
    }
    return null
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryUserSettings }