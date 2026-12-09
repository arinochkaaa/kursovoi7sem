import { QueryTypes } from 'sequelize'

async function lockStudyProgress(sequelize, userId, transaction) {
  await sequelize.query(`
      DECLARE @result int;
      EXEC @result = sp_getapplock @Resource = :resource, @LockMode = 'Exclusive', @LockTimeout = 5000;
      IF @result < 0 THROW 50001, 'Could not lock study progress', 1;
    `, { replacements: { resource: 'study-' + userId }, transaction })
}

export async function saveStudyAnswer(db, userId, taskId, incorrect) {
  const { sequelize, Tasks, Lessons, GrammarProgresses, StudyRewards } = db
  return sequelize.transaction(async transaction => {
    await lockStudyProgress(sequelize, userId, transaction)
    const task = await Tasks.findByPk(taskId, { transaction })
    if (!task) return null
    const lesson = await Lessons.findByPk(task.LessonId, { transaction })
    if (!lesson) return null
    const taskIds = (await Tasks.findAll({ where: { LessonId: lesson.Id }, attributes: ['Id'], transaction })).map(row => row.Id)
    const previous = await GrammarProgresses.findAll({ where: { UserId: userId, TaskId: taskIds }, transaction })
    const completed = new Set(previous.map(row => row.TaskId))
    if (completed.has(taskId)) return { success: true, already: true }
    const errorKey = { UserId: userId, Kind: 'mistakes', TargetId: lesson.Id }
    const errors = await StudyRewards.findOne({ where: errorKey, transaction })
    if (incorrect) {
      if (errors) await errors.increment('Amount', { transaction })
      else await StudyRewards.create({ ...errorKey, Amount: 1 }, { transaction })
      return { success: true }
    }
    await GrammarProgresses.create({ UserId: userId, TaskId: taskId }, { transaction })
    let diamonds = 0
    let moduleDiamonds = 0
    if (completed.size + 1 === taskIds.length) {
      const accuracy = taskIds.length / (taskIds.length + (errors?.Amount || 0))
      const points = Math.min(errors?.Amount ? 14 : 15, Math.round(15 * accuracy))
      diamonds = Math.min(errors?.Amount ? 4 : 5, Math.round(5 * accuracy))
      const reward = await StudyRewards.findOrCreate({
        where: { UserId: userId, Kind: 'lesson', TargetId: lesson.Id }, defaults: { Amount: diamonds, Points: points }, transaction,
      })
      if (!reward[1]) diamonds = 0
    }
    if (lesson.ModuleId) {
      const [state] = await sequelize.query(`
        SELECT COUNT(*) AS remaining
        FROM Lessons l
        CROSS APPLY (
          SELECT COUNT(DISTINCT t.Id) AS total, COUNT(DISTINCT p.TaskId) AS done
          FROM Tasks t
          LEFT JOIN GrammarProgresses p ON p.TaskId=t.Id AND p.UserId=:userId
          WHERE t.LessonId=l.Id
        ) counts
        WHERE l.ModuleId=:moduleId
          AND (counts.total=0 OR ROUND(100.0*counts.done/NULLIF(counts.total,0),0)<l.PassingPercent)
          AND NOT EXISTS (
            SELECT 1 FROM LessonUsers lu WHERE lu.UserId=:userId AND lu.LessonId=l.Id AND lu.PassedBeforeExpansion=1
          )
      `, { replacements: { userId, moduleId: lesson.ModuleId }, type: QueryTypes.SELECT, transaction })
      if (state.remaining === 0) {
        const [, created] = await StudyRewards.findOrCreate({
          where: { UserId: userId, Kind: 'module', TargetId: lesson.ModuleId }, defaults: { Amount: 25 }, transaction,
        })
        if (created) moduleDiamonds = 25
      }
    }
    return { success: true, diamonds, moduleDiamonds }
  })
}

export async function saveVoiceProgress(db, userId, lessonId, accuracy, grade) {
  const { sequelize, StudyRewards, VoiceLessons } = db
  return sequelize.transaction(async transaction => {
    await lockStudyProgress(sequelize, userId, transaction)
    if (!await VoiceLessons.findByPk(lessonId, { transaction })) return null

    const params = { replacements: { userId, lessonId, accuracy, grade }, transaction }
    const [previous] = await sequelize.query(
      'SELECT TOP 1 Id FROM VoiceProgress WHERE UserId=:userId AND LessonId=:lessonId',
      { ...params, type: QueryTypes.SELECT },
    )
    await sequelize.query(`
      UPDATE VoiceProgress SET Accuracy=:accuracy, Grade=:grade, CompletedAt=GETDATE()
      WHERE UserId=:userId AND LessonId=:lessonId AND CAST(CompletedAt AS DATE)=CAST(GETDATE() AS DATE);
      IF @@ROWCOUNT = 0
        INSERT INTO VoiceProgress (UserId, LessonId, Accuracy, Grade, CompletedAt)
        VALUES (:userId, :lessonId, :accuracy, :grade, GETDATE());
    `, params)

    if (previous) return { diamonds: 0, replay: true }
    const points = Math.min(grade === 100 ? 15 : 14, Math.round(grade * 15 / 100))
    const amount = Math.min(grade === 100 ? 5 : 4, Math.round(grade * 5 / 100))
    const [, created] = await StudyRewards.findOrCreate({
      where: { UserId: userId, Kind: 'voice', TargetId: lessonId },
      defaults: { Amount: amount, Points: points },
      transaction,
    })
    return { diamonds: created ? amount : 0, replay: !created }
  })
}

export async function saveWordProgress(db, userId, wordId) {
  const { sequelize, LexiconProgresses } = db
  return sequelize.transaction(async transaction => {
    await lockStudyProgress(sequelize, userId, transaction)
    const [accessible] = await sequelize.query(`
      SELECT TOP 1 d.Id FROM DictionaryWords dw
      JOIN Dictionaries d ON d.Id=dw.DictionaryId
      JOIN Users creator ON creator.Id=d.CreatorId
      WHERE dw.WordId=:wordId AND (creator.IsAdmin=1 OR d.CreatorId=:userId)
    `, { replacements: { userId, wordId }, type: QueryTypes.SELECT, transaction })
    if (!accessible) return null

    const where = { UserId: userId, WordId: wordId }
    const progress = await LexiconProgresses.findOne({ where, transaction })
    const count = (progress?.ProgressCount || 0) + 1
    if (progress) await progress.update({ ProgressCount: count }, { transaction })
    else await LexiconProgresses.create({ ...where, ProgressCount: count }, { transaction })

    const threshold = await wordLearningThreshold(db, userId, transaction)
    const reward = await awardCompletedDictionaries(db, userId, threshold, transaction)
    return { justLearned: count === threshold, ...reward }
  })
}

async function wordLearningThreshold(db, userId, transaction) {
  const settings = await db.UserSettings.findOne({ where: { UserId: userId }, transaction })
  return settings?.CountRepeatWordForLearned ?? 5
}

async function awardCompletedDictionaries(db, userId, threshold, transaction, dictionaryId = null) {
  const { sequelize, StudyRewards } = db
  const completed = await sequelize.query(`
    SELECT d.Id, d.Name FROM Dictionaries d
    JOIN Users creator ON creator.Id=d.CreatorId AND creator.IsAdmin=1
    WHERE (:dictionaryId IS NULL OR d.Id=:dictionaryId)
      AND EXISTS (SELECT 1 FROM DictionaryWords dw WHERE dw.DictionaryId=d.Id)
      AND NOT EXISTS (
        SELECT 1 FROM StudyRewards r WHERE r.UserId=:userId AND r.Kind='dictionary' AND r.TargetId=d.Id
      )
      AND NOT EXISTS (
        SELECT 1 FROM DictionaryWords dw WHERE dw.DictionaryId=d.Id AND NOT EXISTS (
          SELECT 1 FROM LexiconProgresses p WHERE p.UserId=:userId AND p.WordId=dw.WordId
            AND p.ProgressCount>=:threshold
        )
      )
  `, { replacements: { userId, threshold, dictionaryId }, type: QueryTypes.SELECT, transaction })
  for (const { Id } of completed) {
    await StudyRewards.create({ UserId: userId, Kind: 'dictionary', TargetId: Id, Amount: 1, Points: 5 }, { transaction })
  }
  return { diamonds: completed.length, dictionaries: completed.map(row => row.Name) }
}

export async function syncDictionaryReward(db, userId, dictionaryId) {
  return db.sequelize.transaction(async transaction => {
    await lockStudyProgress(db.sequelize, userId, transaction)
    const threshold = await wordLearningThreshold(db, userId, transaction)
    const reward = await awardCompletedDictionaries(db, userId, threshold, transaction, dictionaryId)
    const saved = await db.StudyRewards.findOne({
      where: { UserId: userId, Kind: 'dictionary', TargetId: dictionaryId }, transaction,
    })
    return { ...reward, earned: saved?.Amount ?? 0 }
  })
}

export async function studyStandings(db) {
  return db.sequelize.query(`
    SELECT u.Id AS id, COALESCE(profile.Nickname, CONCAT(N'Ученик ',u.Id)) AS name,
           COALESCE(profile.Skin, 0) AS skin,
           CASE WHEN u.Email LIKE '%@ranking-demo.invalid' THEN 1 ELSE 0 END AS demo,
           COALESCE(SUM(CASE WHEN r.Kind <> 'demo' THEN r.Amount ELSE 0 END),0) AS diamonds,
           COALESCE(SUM(CASE WHEN r.Kind IN ('lesson','module','voice','dictionary','demo') THEN COALESCE(r.Points, r.Amount) ELSE 0 END),0) AS points
    FROM Users u LEFT JOIN StudyProfiles profile ON profile.UserId=u.Id
    LEFT JOIN StudyRewards r ON r.UserId=u.Id AND r.Kind IN ('lesson','module','voice','dictionary','skin','background','demo')
    WHERE u.IsAdmin=0
    GROUP BY u.Id,u.Email,profile.Nickname,profile.Skin
    ORDER BY points DESC, u.Id ASC
  `, { type: QueryTypes.SELECT })
}
