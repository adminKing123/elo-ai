import { sanitizeSpokenText } from './geminiChat'

const TTS_MODELS = ['eleven_flash_v2_5', 'eleven_turbo_v2_5', 'eleven_multilingual_v2']

let currentAudio = null
let currentUrl = null
let currentResolve = null
let currentRaf = 0

function cleanupAudio({ resolveInterrupted = false } = {}) {
  if (currentRaf) {
    cancelAnimationFrame(currentRaf)
    currentRaf = 0
  }

  if (currentAudio) {
    currentAudio.ontimeupdate = null
    currentAudio.onended = null
    currentAudio.onerror = null
    currentAudio.pause()
    currentAudio.src = ''
    currentAudio = null
  }

  if (currentUrl) {
    URL.revokeObjectURL(currentUrl)
    currentUrl = null
  }

  if (resolveInterrupted && currentResolve) {
    currentResolve({ interrupted: true })
  }

  currentResolve = null
}

export function stopElevenLabsTts() {
  cleanupAudio({ resolveInterrupted: true })
}

export function isTtsPlaying() {
  return Boolean(currentAudio && !currentAudio.paused)
}

function voiceSettings() {
  return {
    stability: 0.42,
    similarity_boost: 0.75,
    style: 0.28,
    use_speaker_boost: true,
  }
}

function parseElevenLabsError(payload, status) {
  const detail = payload?.detail
  return (
    (typeof detail === 'string' && detail) ||
    detail?.message ||
    `ElevenLabs TTS failed (${status}).`
  )
}

function base64ToBlob(base64, mime = 'audio/mpeg') {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export function alignmentToWords(alignment) {
  const chars = alignment?.characters || []
  const starts = alignment?.character_start_times_seconds || []
  const ends = alignment?.character_end_times_seconds || []
  const words = []
  let current = null
  let sentence = 0

  const flush = () => {
    if (!current?.text) {
      current = null
      return
    }
    words.push({
      text: current.text,
      start: current.start,
      end: current.end,
      index: words.length,
      sentence,
    })
    if (/[.!?…]$/.test(current.text)) sentence += 1
    current = null
  }

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]
    if (/\s/.test(ch)) {
      flush()
      continue
    }
    if (!current) {
      current = {
        text: ch,
        start: starts[i] ?? 0,
        end: ends[i] ?? starts[i] ?? 0,
      }
    } else {
      current.text += ch
      current.end = ends[i] ?? current.end
    }
  }

  flush()
  return words
}

export function estimateWordsFromDuration(text, duration) {
  const pieces = sanitizeSpokenText(text).split(/\s+/).filter(Boolean)
  if (!pieces.length) return []
  const slice = Math.max(duration, 0.4) / pieces.length
  let sentence = 0
  return pieces.map((word, index) => {
    const token = {
      text: word,
      start: index * slice,
      end: (index + 1) * slice,
      index,
      sentence,
    }
    if (/[.!?…]$/.test(word)) sentence += 1
    return token
  })
}

function wordIndexAt(time, words) {
  if (!words.length) return -1
  for (let i = words.length - 1; i >= 0; i -= 1) {
    if (time >= words[i].start - 0.03) return i
  }
  return 0
}

async function requestSpeechWithTimestamps(apiKey, voiceId, text, modelId, signal) {
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: voiceSettings(),
      }),
      signal,
    },
  )

  const payload = await response.json().catch(() => ({}))

  if (!response.ok || !payload.audio_base64) {
    const error = new Error(parseElevenLabsError(payload, response.status))
    error.status = response.status
    throw error
  }

  const alignment = payload.normalized_alignment || payload.alignment || {}
  return {
    blob: base64ToBlob(payload.audio_base64),
    words: alignmentToWords(alignment),
  }
}

async function requestSpeechBlob(apiKey, voiceId, text, modelId, signal) {
  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: voiceSettings(),
      }),
      signal,
    },
  )

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    const error = new Error(parseElevenLabsError(payload, response.status))
    error.status = response.status
    throw error
  }

  return { blob: await response.blob(), words: [] }
}

function playAudio({ blob, words, text, signal, onWords, onWordIndex }) {
  const url = URL.createObjectURL(blob)
  const audio = new Audio(url)
  currentUrl = url
  currentAudio = audio

  const publishWords = (nextWords) => {
    if (nextWords.length) onWords?.(nextWords)
    return nextWords
  }

  let timedWords = publishWords(words)

  return new Promise((resolve, reject) => {
    currentResolve = resolve

    const tick = () => {
      if (!currentAudio) return
      onWordIndex?.(wordIndexAt(currentAudio.currentTime, timedWords))
      currentRaf = requestAnimationFrame(tick)
    }

    const onAbort = () => {
      cleanupAudio({ resolveInterrupted: true })
    }

    audio.onloadedmetadata = () => {
      if (!timedWords.length && Number.isFinite(audio.duration)) {
        timedWords = publishWords(estimateWordsFromDuration(text, audio.duration))
      }
    }

    audio.onplay = () => {
      if (currentRaf) cancelAnimationFrame(currentRaf)
      currentRaf = requestAnimationFrame(tick)
    }

    audio.onended = () => {
      signal?.removeEventListener('abort', onAbort)
      if (timedWords.length) onWordIndex?.(timedWords.length - 1)
      cleanupAudio()
      resolve({ interrupted: false, words: timedWords })
    }

    audio.onerror = () => {
      signal?.removeEventListener('abort', onAbort)
      cleanupAudio()
      reject(new Error('Could not play ElevenLabs audio.'))
    }

    signal?.addEventListener('abort', onAbort, { once: true })

    audio.play().catch((error) => {
      signal?.removeEventListener('abort', onAbort)
      cleanupAudio()
      reject(error)
    })
  })
}

export async function speakWithElevenLabs({
  apiKey,
  voiceId,
  text,
  signal,
  onWords,
  onWordIndex,
}) {
  const spoken = sanitizeSpokenText(text)
  if (!spoken) return { interrupted: false, skipped: true, words: [] }

  stopElevenLabsTts()

  let result = null
  let lastError = null

  for (const modelId of TTS_MODELS) {
    try {
      result = await requestSpeechWithTimestamps(apiKey, voiceId, spoken, modelId, signal)
      lastError = null
      break
    } catch (error) {
      lastError = error
      if (error.name === 'AbortError') throw error
      if (error.status === 401 || error.status === 404) break
    }
  }

  if (!result) {
    for (const modelId of TTS_MODELS) {
      try {
        result = await requestSpeechBlob(apiKey, voiceId, spoken, modelId, signal)
        lastError = null
        break
      } catch (error) {
        lastError = error
        if (error.name === 'AbortError') throw error
        if (error.status === 401 || error.status === 404) throw error
      }
    }
  }

  if (!result) {
    throw lastError || new Error('ElevenLabs TTS failed.')
  }

  if (signal?.aborted) {
    return { interrupted: true, words: result.words }
  }

  if (result.words.length) onWords?.(result.words)

  return playAudio({
    blob: result.blob,
    words: result.words,
    text: spoken,
    signal,
    onWords,
    onWordIndex,
  })
}
