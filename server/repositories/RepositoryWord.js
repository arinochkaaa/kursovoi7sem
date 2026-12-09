class RepositoryWord {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async getById(id) {
    const word = await this._context.Words.findByPk(id)
    return word
  }

  async getDictionaryWords(dictionaryId) {
    const dictionary = await this._context.Dictionaries.findByPk(dictionaryId, {
      include: [{
        model: this._context.Words,
        as: 'Words',
        through: { attributes: [] }
      }]
    })
    const words = dictionary?.Words ? [...dictionary.Words] : []
    words.sort((a, b) =>
      String(a.EnglishSpelling || '').localeCompare(String(b.EnglishSpelling || ''), undefined, {
        sensitivity: 'base'
      })
    )
    return words
  }

  async getForLearning(userId, dictionaryId) {
    const dictionary = await this._context.Dictionaries.findByPk(dictionaryId, {
      include: [{
        model: this._context.Words,
        as: 'Words',
        through: { attributes: [] },
        required: false
      }]
    })
    if (!dictionary) return []
    const words = dictionary.Words ? [...dictionary.Words] : []
    words.sort((a, b) =>
      String(a.EnglishSpelling || '').localeCompare(String(b.EnglishSpelling || ''), undefined, {
        sensitivity: 'base'
      })
    )
    return words
  }

  async add(word) {
    const newWord = await this._context.Words.create(word)
    return newWord
  }

  async find(englishSpelling, russianSpelling) {
    const word = await this._context.Words.findOne({
      where: { EnglishSpelling: englishSpelling, RussianSpelling: russianSpelling }
    })
    return word
  }

  async remove(word, dictionary) {
    await dictionary.removeWord(word)
    const wordCount = await dictionary.countWords()
    if (wordCount === 0) {
      await this._context.LexiconProgresses.destroy({
        where: { WordId: word.Id }
      })
      await this._context.Words.destroy({
        where: { Id: word.Id }
      })
    }
  }

  async removeAllDictionaryWords(dictionary) {
    const words = await dictionary.getWords()
    for (const word of words) {
      await this.remove(word, dictionary)
    }
  }

  dispose(disposing) {
    if (!this.disposed && disposing) {
      this.disposed = true
    }
  }
}

export { RepositoryWord }