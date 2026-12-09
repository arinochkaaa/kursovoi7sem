import { DataTypes } from 'sequelize'

export function defineGrammarModules(sequelize) {
  return sequelize.define('GrammarModules', {
    Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    Name: { type: DataTypes.STRING(120), allowNull: false },
    Landscape: { type: DataTypes.STRING(50), allowNull: false },
  }, { tableName: 'GrammarModules', timestamps: false })
}
