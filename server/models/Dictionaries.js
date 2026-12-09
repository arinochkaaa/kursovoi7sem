import { DataTypes } from 'sequelize'

// -словари
export function defineDictionaries(sequelize) {
  return sequelize.define(
    'Dictionaries',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      Name: { type: DataTypes.STRING(200), allowNull: false },
      CreatorId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'Dictionaries', timestamps: false }
  )
}
