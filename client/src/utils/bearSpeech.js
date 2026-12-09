import { onBeforeUnmount, ref } from 'vue'
import { speechLangFromText } from './speech.js'

export const bearSpeaking = ref(false)
let activeRequest

function splitSpeech(text) {
  const chunks = []
  let remaining = text.trim()
  while (remaining.length > 560) {
    const sentence = remaining.slice(0, 560).lastIndexOf('. ')
    const space = remaining.lastIndexOf(' ', 560)
    const end = sentence > 280 ? sentence + 1 : space > 0 ? space : 560
    chunks.push(remaining.slice(0, end))
    remaining = remaining.slice(end).trim()
  }
  if (remaining) chunks.push(remaining)
  return chunks
}

async function playClip(wav, speed, signal) {
  if (signal.aborted) return
  const url = URL.createObjectURL(wav)
  const audio = new Audio(url)
  audio.playbackRate = speed
  audio.preservesPitch = true
  let finish
  try {
    await new Promise((resolve, reject) => {
      finish = resolve
      audio.onplaying = () => { if (!signal.aborted) bearSpeaking.value = true }
      audio.onended = resolve
      audio.onerror = () => reject(new Error('Audio playback failed'))
      signal.addEventListener('abort', finish, { once: true })
      audio.play().catch(reject)
    })
  } finally {
    signal.removeEventListener('abort', finish)
    audio.onplaying = null
    audio.pause()
    audio.removeAttribute('src')
    URL.revokeObjectURL(url)
    if (!signal.aborted) bearSpeaking.value = false
  }
}

export function useBearSpeech({ onError = () => {}, speed = () => 1 } = {}) {
  let ownRequest

  function stop() {
    if (!ownRequest) return
    ownRequest.abort()
    if (activeRequest === ownRequest) {
      activeRequest = undefined
      bearSpeaking.value = false
    }
    ownRequest = undefined
  }

  async function speak(...parts) {
    const clips = parts.flatMap(part => {
      const text = typeof part === 'string' ? part : part?.text
      if (!text?.trim()) return []
      const language = part?.language || speechLangFromText(text)
      return splitSpeech(text).map(clip => ({ text: clip, language }))
    })
    if (!clips.length) return
    activeRequest?.abort()
    bearSpeaking.value = false
    const controller = new AbortController()
    activeRequest = controller
    ownRequest = controller
    const { signal } = controller
    try {
      for (const clip of clips) {
        const response = await fetch('/api/conversation/synthesize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(clip),
          signal,
        })
        if (!response.ok) throw new Error('Voice service unavailable')
        await playClip(await response.blob(), speed(), signal)
        if (signal.aborted) return
      }
    } catch (error) {
      if (!signal.aborted) {
        onError(error.name === 'NotAllowedError'
          ? 'Нажми «Озвучить», чтобы разрешить звук в браузере.'
          : 'Озвучка пока недоступна. Попробуй ещё раз.')
      }
    } finally {
      if (activeRequest === controller) {
        activeRequest = undefined
        bearSpeaking.value = false
      }
      if (ownRequest === controller) ownRequest = undefined
    }
  }

  onBeforeUnmount(stop)
  return { speak, stop }
}
