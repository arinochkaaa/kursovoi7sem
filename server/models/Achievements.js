import { DataTypes } from 'sequelize'

// -достижения
export function defineAchievements(sequelize) {
  return sequelize.define(
    'Achievements',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      Name: { type: DataTypes.STRING(100), allowNull: false },
      PhotoPath: { type: DataTypes.STRING(500) },
    },
    { tableName: 'Achievements', timestamps: false }
  )
}
