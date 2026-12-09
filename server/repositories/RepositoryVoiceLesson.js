// -репозиторий voicelessons
class RepositoryVoiceLesson {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    return this._context.VoiceLessons.findAll({ order: [['Id', 'ASC']] })
  }

  async getById(id) {
    return this._context.VoiceLessons.findByPk(id)
  }

  async add(row) {
    return this._context.VoiceLessons.create(row)
  }

  async update(id, data) {
    const row = await this.getById(id)
    if (!row) return null
    await row.update(data)
    return row
  }

  async remove(id) {
    return this._context.VoiceLessons.destroy({ where: { Id: id } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryVoiceLesson }
