import { DataTypes } from 'sequelize'

// -прогресс лексики
export function defineLexiconProgresses(sequelize) {
  return sequelize.define(
    'LexiconProgresses',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      UserId: { type: DataTypes.INTEGER, allowNull: false },
      WordId: { type: DataTypes.INTEGER, allowNull: false },
      ProgressCount: { type: DataTypes.INTEGER, defaultValue: 0 },
    },
    { tableName: 'LexiconProgresses', timestamps: false }
  )
}
