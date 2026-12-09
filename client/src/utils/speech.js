const preferredVoiceNames = {
  en: [
    'microsoft ava (natural hd)',
    'aria',
    'jenny',
    'guy',
    'ava',
    'andrew',
    'emma',
    'brian',
    'sonia',
    'libby',
    'google us english',
    'google uk english',
  ],
  ru: [
    'microsoft pavel',
    'pavel',
    'svetlana',
    'dariya',
    'irina',
    'yandex',
    'milena',
    'google русский',
    'google russ',
  ],
}

const voiceRateByLang = {
  en: 0.82,
  ru: 0.88,
}

const pickBestVoice = (voices, langPrefix) => {
  const normalizedPrefix = String(langPrefix || '').toLowerCase()
  const pool = (voices || []).filter((v) =>
    String(v.lang || '').toLowerCase().startsWith(normalizedPrefix)
  )
  if (!pool.length) return null

  const score = (voice) => {
    const name = String(voice.name || '').toLowerCase()
    const lang = String(voice.lang || '').toLowerCase()
    const preferredNames = preferredVoiceNames[normalizedPrefix] || []
    let s = 0
    if (lang === `${normalizedPrefix}-us`) s += 16
    if (lang === `${normalizedPrefix}-gb`) s += 14
    if (lang === `${normalizedPrefix}-ru`) s += 16
    if (name.includes('natural')) s += 45
    if (name.includes('neural')) s += 45
    if (name.includes('online')) s += 25
    if (name.includes('enhanced')) s += 22
    if (name.includes('premium')) s += 18
    if (name.includes('google')) s += 16
    if (name.includes('microsoft')) s += 14
    if (name.includes('yandex')) s += 14
    if (voice.default) s += 8
    preferredNames.forEach((preferredName, index) => {
      if (name.includes(preferredName)) s += 40 - index
    })
    if (name.includes('desktop')) s -= 12
    if (name.includes('zira') || name.includes('david')) s -= 10
    return s
  }

  return [...pool].sort((a, b) => score(b) - score(a))[0] || pool[0]
}

export const speechLangFromText = (text) => {
  const s = String(text || '')
  return /[\u0400-\u04FF]/.test(s) ? 'ru-RU' : 'en-US'
}

export const applyBestVoice = (speech, utterance, text) => {
  if (!speech || !utterance) return
  const lang = speechLangFromText(text)
  utterance.lang = lang

  const voices = speech.getVoices?.() || []
  const preferred = pickBestVoice(voices, lang.slice(0, 2))
  if (preferred) utterance.voice = preferred
  utterance.rate = voiceRateByLang[lang.slice(0, 2)] || 0.86
  utterance.pitch = 1
}
