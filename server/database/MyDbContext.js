// -контекст бд: sequelize и модели
import { DataTypes } from 'sequelize'
import { sequelize } from '../config/database.js'
import { initModels } from '../models/index.js'

class MyDbContext {
  constructor() {
    this.sequelize = sequelize

    if (!this.sequelize) {
      throw new Error('Sequelize not initialized. Call initializeDatabase first.')
    }

    const models = initModels(this.sequelize)
    Object.assign(this, models)
  }

  async initialize() {
    await this.sequelize.sync({ alter: false })
    const schema = this.sequelize.getQueryInterface()
    const settings = await schema.describeTable('UserSettings')
    if (!settings.DailyWordGoal) {
      await schema.addColumn('UserSettings', 'DailyWordGoal', {
        type: DataTypes.INTEGER, allowNull: false, defaultValue: 50,
      })
    }
    const rewards = await schema.describeTable('StudyRewards')
    if (!rewards.Points) await schema.addColumn('StudyRewards', 'Points', { type: DataTypes.INTEGER })
    const profiles = await schema.describeTable('StudyProfiles')
    if (!profiles.Background) await schema.addColumn('StudyProfiles', 'Background', { type: DataTypes.INTEGER, defaultValue: 0 })
    const lessons = await schema.describeTable('Lessons')
    if (!lessons.ModuleId) {
      await schema.addColumn('Lessons', 'ModuleId', { type: DataTypes.INTEGER })
      const route = [
        ['Лес', 'les.avif', ['Present Simple', 'Past Simple', 'Present Continuous']],
        ['Болото', 'boloto.avif', ['There is и there are', 'Предлоги времени', 'Артикли a, an и the']],
        ['Поляна', 'polyana.png', ['Неправильные глаголы в Past Simple', 'Слова по смыслу: can и can’t']],
      ]
      for (const [Name, Landscape, names] of route) {
        const [module] = await this.GrammarModules.findOrCreate({ where: { Name }, defaults: { Landscape } })
        await this.Lessons.update({ ModuleId: module.Id }, { where: { Name: names.map(name => `Демо · ${name}`) } })
      }
    }
    const assignments = await schema.describeTable('LessonUsers')
    if (!assignments.PassedBeforeExpansion) {
      await schema.addColumn('LessonUsers', 'PassedBeforeExpansion', {
        type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false,
      })
    }
    const columns = await schema.describeTable('Tasks')
    if (!columns.ExerciseType) await schema.addColumn('Tasks', 'ExerciseType', { type: DataTypes.STRING(24) })
    if (!columns.GapPrompt) await schema.addColumn('Tasks', 'GapPrompt', { type: DataTypes.TEXT })
  }

  entry(obj) {
    return obj
  }
  saveChanges() {}
  dispose() {}
}

export { MyDbContext }
