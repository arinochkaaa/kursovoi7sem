import { DataTypes } from 'sequelize'

// -варианты ответа на вопрос
export function defineVoiceQuestionOptions(sequelize) {
  return sequelize.define(
    'VoiceQuestionOptions',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      QuestionId: { type: DataTypes.INTEGER, allowNull: false },
      OptionText: { type: DataTypes.STRING(500), allowNull: false },
      IsCorrect: { type: DataTypes.BOOLEAN, defaultValue: false },
    },
    { tableName: 'VoiceQuestionOptions', timestamps: false }
  )
}
