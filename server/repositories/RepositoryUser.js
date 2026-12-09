class RepositoryUser {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async emailExists(email) {
    const count = await this._context.Users.count({
      where: { Email: email }
    })
    return count > 0
  }

  async add(user) {
    const newUser = await this._context.Users.create(user)
    return newUser
  }

  async get(email, password) {
    const user = await this._context.Users.findOne({
      where: { Email: email, Password: password },
      include: [this._context.UserSettings]
    })
    return user
  }

  async getById(id) {
    const user = await this._context.Users.findByPk(id, {
      include: [this._context.UserSettings]
    })
    return user
  }

  async getAll() {
    const users = await this._context.Users.findAll()
    return users
  }

  async update(id, data) {
    const user = await this.getById(id)
    if (user) {
      await user.update(data)
      return user
    }
    return null
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryUser }