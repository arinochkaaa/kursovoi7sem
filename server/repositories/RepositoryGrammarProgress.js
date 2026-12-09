class RepositoryGrammarProgress {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    const progresses = await this._context.GrammarProgresses.findAll()
    return progresses
  }

  async add(grammarProgress) {
    const newProgress = await this._context.GrammarProgresses.create(grammarProgress)
    return newProgress
  }

  async isTaskComplited(userId, taskId) {
    const progress = await this._context.GrammarProgresses.findOne({
      where: { UserId: userId, TaskId: taskId }
    })
    return progress !== null
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryGrammarProgress }