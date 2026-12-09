import { DataTypes } from 'sequelize'

// -связь словарь–слово
export function defineDictionaryWords(sequelize) {
  return sequelize.define(
    'DictionaryWords',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      DictionaryId: { type: DataTypes.INTEGER, allowNull: false },
      WordId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'DictionaryWords', timestamps: false }
  )
}
