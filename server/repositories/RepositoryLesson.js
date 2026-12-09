import { Op } from 'sequelize'

class RepositoryLesson {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getAll() {
    const lessons = await this._context.Lessons.findAll({
      include: [this._context.Tasks]
    })
    return lessons
  }

  async getById(id) {
    const lesson = await this._context.Lessons.findByPk(id, {
      include: [this._context.Tasks, this._context.Users]
    })
    return lesson
  }

  async getForUser(userId) {
    const user = await this._context.Users.findByPk(userId)
    if (!user) return []
    
    // -доступ: уроки до idenablelesson и назначенные админом
    const lessons = await this._context.Lessons.findAll({
      where: {
        [Op.or]: [
          { Id: { [Op.lte]: user.IdEnableLesson } },
          { '$Users.Id$': userId }
        ]
      },
      include: [
        this._context.Tasks,
        {
          model: this._context.Users,
          required: false,
          attributes: ['Id'],
          through: { attributes: [] }
        }
      ],
      distinct: true
    })
    return lessons
  }

  async add(lesson) {
    const newLesson = await this._context.Lessons.create(lesson)
    return newLesson
  }

  async remove(lesson) {
    await this._context.Lessons.destroy({
      where: { Id: lesson.Id }
    })
  }

  async countComplitedTasks(lessonId, userId) {
    const count = await this._context.GrammarProgresses.count({
      include: [{
        association: 'Task',
        where: { LessonId: lessonId }
      }],
      where: { UserId: userId }
    })
    return count
  }

  async nextEnableLesson(currentLessonId) {
    const nextLesson = await this._context.Lessons.findOne({
      where: { Id: { [Op.gt]: currentLessonId } },
      order: [['Id', 'ASC']]
    })
    return nextLesson
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryLesson }