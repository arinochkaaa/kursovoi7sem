import { DataTypes } from 'sequelize'

// -задания урока
export function defineTasks(sequelize) {
  return sequelize.define(
    'Tasks',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      LessonId: { type: DataTypes.INTEGER, allowNull: false },
      EnglishSentence: { type: DataTypes.TEXT },
      ExerciseType: { type: DataTypes.STRING(24) },
      GapPrompt: { type: DataTypes.TEXT },
      RussianSentence: { type: DataTypes.TEXT },
    },
    { tableName: 'Tasks', timestamps: false }
  )
}
