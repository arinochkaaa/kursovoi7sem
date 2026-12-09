import crypto from 'crypto'

class Hash {
  static hashing(input) {
    try {
      const data = Buffer.from(input, 'utf8')
      const hash = crypto.createHash('sha512')
      hash.update(data)
      return hash.digest('hex')
    } catch (error) {
      console.error('hash error:', error)
      return 'Ошибка'
    }
  }
}

export { Hash }
