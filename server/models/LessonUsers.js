import { DataTypes } from 'sequelize'

// -назначение уроков пользователям
export function defineLessonUsers(sequelize) {
  return sequelize.define(
    'LessonUsers',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      LessonId: { type: DataTypes.INTEGER, allowNull: false },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      PassedBeforeExpansion: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    { tableName: 'LessonUsers', timestamps: false }
  )
}
