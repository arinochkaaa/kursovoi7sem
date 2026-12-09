import { DataTypes } from 'sequelize'

// -пользователи
export function defineUsers(sequelize) {
  return sequelize.define(
    'Users',
    {
      Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      Name: { type: DataTypes.STRING(100), allowNull: false },
      Email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      Password: { type: DataTypes.STRING(255), allowNull: false },
      IdEnableLesson: { type: DataTypes.INTEGER, defaultValue: 0 },
      IsAdmin: { type: DataTypes.BOOLEAN, defaultValue: false },
    },
    { tableName: 'Users', timestamps: false }
  )
}
