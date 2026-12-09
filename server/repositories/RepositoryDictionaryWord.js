// -репозиторий dictionarywords
class RepositoryDictionaryWord {
  constructor(context) {
    this._context = context
    this.disposed = false
  }

  async findByDictionaryAndWord(dictionaryId, wordId) {
    return this._context.DictionaryWords.findOne({
      where: { DictionaryId: dictionaryId, WordId: wordId },
    })
  }

  async add(link) {
    return this._context.DictionaryWords.create(link)
  }

  async removeByDictionaryAndWord(dictionaryId, wordId) {
    return this._context.DictionaryWords.destroy({
      where: { DictionaryId: dictionaryId, WordId: wordId },
    })
  }

  async countByDictionary(dictionaryId) {
    return this._context.DictionaryWords.count({ where: { DictionaryId: dictionaryId } })
  }

  dispose(disposing) {
    if (!this.disposed && disposing) this.disposed = true
  }
}

export { RepositoryDictionaryWord }
