import { DataTypes } from 'sequelize'

// -настройки обучения
export function defineUserSettings(sequelize) {
  return sequelize.define(
    'UserSettings',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
      CountRepeatWordForLearned: { type: DataTypes.INTEGER, defaultValue: 5 },
      CountLearningWordSimultaneously: { type: DataTypes.INTEGER, defaultValue: 10 },
      DailyWordGoal: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 50 },
      ModelLearningWords: { type: DataTypes.STRING(50), defaultValue: 'spaced' },
      ModelLearningTasks: { type: DataTypes.STRING(50), defaultValue: 'sequential' },
    },
    { tableName: 'UserSettings', timestamps: false }
  )
}
