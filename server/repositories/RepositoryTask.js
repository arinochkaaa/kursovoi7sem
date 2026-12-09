class RepositoryTask {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    const tasks = await this._context.Tasks.findAll()
    return tasks
  }

  async getById(id) {
    const task = await this._context.Tasks.findByPk(id)
    return task
  }

  async getLessonTasks(lessonId) {
    const tasks = await this._context.Tasks.findAll({
      where: { LessonId: lessonId },
      order: [['Id', 'ASC']]
    })
    return tasks
  }

  async add(task) {
    const newTask = await this._context.Tasks.create(task)
    return newTask
  }

  async update(id, data) {
    const task = await this.getById(id)
    if (task) {
      await task.update(data)
      return task
    }
    return null
  }

  async remove(task) {
    await this._context.GrammarProgresses.destroy({
      where: { TaskId: task.Id }
    })
    await this._context.Tasks.destroy({
      where: { Id: task.Id }
    })
  }

  async removeRange(tasks) {
    const taskIds = tasks.map(t => t.Id)
    await this._context.GrammarProgresses.destroy({
      where: { TaskId: taskIds }
    })
    await this._context.Tasks.destroy({
      where: { Id: taskIds }
    })
  }

  async find(englishSentence, russianSentence) {
    const task = await this._context.Tasks.findOne({
      where: { EnglishSentence: englishSentence, RussianSentence: russianSentence }
    })
    return task
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryTask }