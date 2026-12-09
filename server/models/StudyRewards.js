import { DataTypes } from 'sequelize'

export function defineStudyRewards(sequelize) {
  return sequelize.define('StudyRewards', {
    UserId: { type: DataTypes.INTEGER, primaryKey: true },
    Kind: { type: DataTypes.STRING(16), primaryKey: true },
    TargetId: { type: DataTypes.INTEGER, primaryKey: true },
    Points: { type: DataTypes.INTEGER, allowNull: true },
    Amount: { type: DataTypes.INTEGER, allowNull: false },
  }, { timestamps: false })
}
