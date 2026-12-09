import { Op } from 'sequelize'

class RepositoryStatistics {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  static get PERIOD() { return 14 }

  async getAll() {
    const stats = await this._context.Statistics.findAll()
    return stats
  }

  async getById(id) {
    const stat = await this._context.Statistics.findByPk(id)
    return stat
  }

  async getUserToday(userId) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const stat = await this._context.Statistics.findOne({
      where: {
        UserId: userId,
        Date: {
          [Op.gte]: today,
          [Op.lt]: new Date(today.getTime() + 24 * 60 * 60 * 1000)
        }
      }
    })
    return stat
  }

  async add(statistics) {
    const newStat = await this._context.Statistics.create(statistics)
    return newStat
  }

  async update(id, data) {
    const stat = await this.getById(id)
    if (stat) {
      await stat.update(data)
      return stat
    }
    return null
  }

  async graph(userId) {
    const today = new Date()
    const dates = Array.from({ length: RepositoryStatistics.PERIOD }, (_, index) =>
      new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - RepositoryStatistics.PERIOD + 1 + index)))
    const dateKeys = dates.map(date => date.toISOString().slice(0, 10))
    const rows = await this._context.Statistics.findAll({
      where: { UserId: userId, Date: { [Op.between]: [dateKeys[0], dateKeys.at(-1)] } },
      attributes: ['Date', 'WordCount', 'TasksCount'],
      raw: true,
    })
    const daily = new Map()
    for (const row of rows) {
      const total = daily.get(row.Date) || { words: 0, tasks: 0 }
      total.words += Number(row.WordCount) || 0
      total.tasks += Number(row.TasksCount) || 0
      daily.set(row.Date, total)
    }
    const format = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    return {
      labels: dates.map(date => format.format(date)),
      wordsByDay: dateKeys.map(date => daily.get(date)?.words ?? 0),
      tasksByDay: dateKeys.map(date => daily.get(date)?.tasks ?? 0),
    }
  }

  async incrementToday(userId, kind) {
    const column = kind === 'word' ? 'WordCount' : 'TasksCount'
    const { sequelize } = this._context
    const today = new Date()
    const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())).toISOString().slice(0, 10)
    await sequelize.transaction(async transaction => {
      await sequelize.query(`
        DECLARE @result int;
        EXEC @result = sp_getapplock @Resource = :resource, @LockMode = 'Exclusive', @LockTimeout = 5000;
        IF @result < 0 THROW 50001, 'Could not lock daily statistics', 1;
        UPDATE [Statistics] SET ${column} = COALESCE(${column}, 0) + 1
        WHERE Id = (
          SELECT TOP 1 Id FROM [Statistics] WHERE UserId = :userId AND Date = :date ORDER BY Id
        );
        IF @@ROWCOUNT = 0
          INSERT INTO [Statistics] (UserId, Date, TasksCount, WordCount) VALUES (:userId, :date, :tasks, :words);
      `, {
        replacements: { userId, date, resource: 'statistics-' + userId, tasks: Number(kind === 'task'), words: Number(kind === 'word') },
        transaction,
      })
    })
  }

  async wordsCountSum(userId) {
    const result = await this._context.Statistics.sum('WordCount', {
      where: { UserId: userId }
    })
    return result || 0
  }

  async tasksCountSum(userId) {
    const result = await this._context.Statistics.sum('TasksCount', {
      where: { UserId: userId }
    })
    return result || 0
  }

  async wordsCountTodaySum(userId) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    
    const result = await this._context.Statistics.sum('WordCount', {
      where: {
        UserId: userId,
        Date: {
          [Op.gte]: today,
          [Op.lt]: tomorrow
        }
      }
    })
    return result || 0
  }

  async tasksCountTodaySum(userId) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    
    const result = await this._context.Statistics.sum('TasksCount', {
      where: {
        UserId: userId,
        Date: {
          [Op.gte]: today,
          [Op.lt]: tomorrow
        }
      }
    })
    return result || 0
  }

  async periodVisitCount(userId, countDays) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const pastDate = new Date(today)
    pastDate.setDate(today.getDate() - countDays)
    
    const count = await this._context.Statistics.count({
      where: {
        UserId: userId,
        Date: {
          [Op.gte]: pastDate,
          [Op.lt]: today
        }
      }
    })
    return count
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryStatistics }