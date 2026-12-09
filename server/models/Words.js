import { DataTypes } from 'sequelize'

// -слова
export function defineWords(sequelize) {
  return sequelize.define(
    'Words',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      EnglishSpelling: { type: DataTypes.STRING(100), allowNull: false },
      Transcription: { type: DataTypes.STRING(100) },
      RussianSpelling: { type: DataTypes.STRING(100), allowNull: false },
      Description: { type: DataTypes.TEXT },
    },
    { tableName: 'Words', timestamps: false }
  )
}
