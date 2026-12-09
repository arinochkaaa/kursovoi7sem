import { DataTypes } from 'sequelize'

// -уроки грамматики
export function defineLessons(sequelize) {
  return sequelize.define(
    'Lessons',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      Name: { type: DataTypes.STRING(200), allowNull: false },
      ModuleId: { type: DataTypes.INTEGER },
      Theory: { type: DataTypes.TEXT },
      PassingPercent: { type: DataTypes.DECIMAL(5, 2), defaultValue: 70.0 },
    },
    { tableName: 'Lessons', timestamps: false }
  )
}
