import { DataTypes } from 'sequelize'

// -прогресс грамматики
export function defineGrammarProgresses(sequelize) {
  return sequelize.define(
    'GrammarProgresses',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      TaskId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'GrammarProgresses', timestamps: false }
  )
}
