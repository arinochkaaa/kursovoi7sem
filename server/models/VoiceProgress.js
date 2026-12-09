import { DataTypes } from 'sequelize'

// -прогресс голосового урока
export function defineVoiceProgress(sequelize) {
  return sequelize.define(
    'VoiceProgress',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      LessonId: { type: DataTypes.INTEGER, allowNull: false },
      Accuracy: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
      Grade: { type: DataTypes.DECIMAL(5, 2), defaultValue: 0 },
      CompletedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    },
    { tableName: 'VoiceProgress', timestamps: false }
  )
}
