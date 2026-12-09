import { DataTypes } from 'sequelize'

// -статистика по дням
export function defineStatistics(sequelize) {
  return sequelize.define(
    'Statistics',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      Date: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW },
      WordCount: { type: DataTypes.INTEGER, defaultValue: 0 },
      TasksCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    },
    { tableName: 'Statistics', timestamps: false }
  )
}
