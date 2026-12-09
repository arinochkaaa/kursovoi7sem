// -подключение sequelize к mssql, создание бд при старте
import { Sequelize } from 'sequelize'

function assertSafeDbName(name) {
  if (!name || !/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error('DB_NAME must contain only letters, digits, or underscore')
  }
  return name
}

async function ensureDatabaseExists() {
  const dbName = assertSafeDbName(process.env.DB_NAME)
  const admin = new Sequelize('master', process.env.DB_USER, process.env.DB_PASSWORD, {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10),
    dialect: 'mssql',
    dialectOptions: {
      options: {
        encrypt: false,
        trustServerCertificate: true,
        connectTimeout: 60000,
      },
    },
    logging: false,
  })
  try {
    await admin.authenticate()
    await admin.query(
      `IF NOT EXISTS (SELECT 1 FROM sys.databases WHERE name = N'${dbName}') CREATE DATABASE [${dbName}]`
    )
  } finally {
    await admin.close()
  }
}

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10),
    dialect: 'mssql',
    dialectOptions: {
      options: {
        encrypt: false,
        trustServerCertificate: true,
        connectTimeout: 60000,
      },
    },
    logging: false,
    define: {
      timestamps: false,
      freezeTableName: true,
    },
  }
)

async function initializeDatabase() {
  const maxAttempts = 20
  const delayMs = 3000

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      try {
        await ensureDatabaseExists()
      } catch (e) {
        console.warn('CREATE DATABASE пропущен или не удался (часто при отсутствии прав на master):', e.message)
      }
      await sequelize.authenticate()
      console.log('Подключение к БД установлено')
      // -sync после initModels в mydbcontext
      return sequelize
    } catch (error) {
      console.error(`Попытка ${attempt}/${maxAttempts} подключения к БД:`, error.message)
      if (attempt === maxAttempts) {
        console.error('Ошибка инициализации БД:', error)
        throw error
      }
      await new Promise((r) => setTimeout(r, delayMs))
    }
  }
}

export { sequelize, initializeDatabase }
