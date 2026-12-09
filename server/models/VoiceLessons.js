import { DataTypes } from 'sequelize'

// -голосовые уроки
export function defineVoiceLessons(sequelize) {
  return sequelize.define(
    'VoiceLessons',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      Title: { type: DataTypes.STRING(200), allowNull: false },
      Text: { type: DataTypes.TEXT },
      Difficulty: { type: DataTypes.INTEGER, defaultValue: 1 },
      CreatedBy: { type: DataTypes.INTEGER },
      CreatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    },
    { tableName: 'VoiceLessons', timestamps: false }
  )
}
