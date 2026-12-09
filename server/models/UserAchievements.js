import { DataTypes } from 'sequelize'

// -достижения пользователя
export function defineUserAchievements(sequelize) {
  return sequelize.define(
    'UserAchievements',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      AchievementId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'UserAchievements', timestamps: false }
  )
}
