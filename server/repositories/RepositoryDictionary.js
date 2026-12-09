import { Op } from 'sequelize'

class RepositoryDictionary {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getById(id) {
    // -findbypk без include: junction hasword/addword
    return this._context.Dictionaries.findByPk(id)
  }

  async getForUserStudy(userId) {
    const dictionaries = await this._context.Dictionaries.findAll({
      where: {
        [Op.or]: [
          { CreatorId: userId },
          { '$Creator.IsAdmin$': true }
        ]
      },
      include: [{ association: 'Creator', attributes: ['IsAdmin'] }],
      order: [['Name', 'ASC']]
    })
    return dictionaries
  }

  async getForAdminEdit(userId) {
    const dictionaries = await this._context.Dictionaries.findAll({
      include: [{
        association: 'Creator',
        where: { IsAdmin: true }
      }],
      order: [['Name', 'ASC']]
    })
    return dictionaries
  }

  async getForUserEdit(userId) {
    const dictionaries = await this._context.Dictionaries.findAll({
      where: { CreatorId: userId },
      order: [['Name', 'ASC']]
    })
    return dictionaries
  }

  async add(dictionary) {
    const newDictionary = await this._context.Dictionaries.create(dictionary)
    return newDictionary
  }

  async remove(dictionary) {
    await this._context.Dictionaries.destroy({
      where: { Id: dictionary.Id }
    })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryDictionary }