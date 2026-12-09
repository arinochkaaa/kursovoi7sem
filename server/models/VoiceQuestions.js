import { DataTypes } from 'sequelize'

// -вопросы к голосовому уроку
export function defineVoiceQuestions(sequelize) {
  return sequelize.define(
    'VoiceQuestions',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      LessonId: { type: DataTypes.INTEGER, allowNull: false },
      Question: { type: DataTypes.STRING(500), allowNull: false },
      Answer: { type: DataTypes.STRING(500) },
      QuestionType: { type: DataTypes.STRING(50), defaultValue: 'open' },
    },
    { tableName: 'VoiceQuestions', timestamps: false }
  )
}
