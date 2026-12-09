import { DataTypes } from 'sequelize'

export function defineStudyProfiles(sequelize) {
  return sequelize.define('StudyProfiles', {
    UserId: { type: DataTypes.INTEGER, primaryKey: true },
    Nickname: { type: DataTypes.STRING(24), allowNull: false, unique: true },
    Background: { type: DataTypes.INTEGER, defaultValue: 0 },
    Skin: { type: DataTypes.INTEGER, defaultValue: 0 },
  }, { timestamps: false })
}

export function defineStudyFriends(sequelize) {
  return sequelize.define('StudyFriends', {
    FirstId: { type: DataTypes.INTEGER, primaryKey: true },
    SecondId: { type: DataTypes.INTEGER, primaryKey: true },
    RequestedBy: { type: DataTypes.INTEGER, allowNull: false },
    Accepted: { type: DataTypes.BOOLEAN, defaultValue: false },
  }, { timestamps: false })
}
