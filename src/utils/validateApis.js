import { DEFAULT_GEMINI_MODEL, normalizeGeminiModelId } from '../constants/geminiModels'
import { DEFAULT_GROQ_MODEL, normalizeGroqModelId } from '../constants/groqModels'

async function parseElevenLabsError(response) {
  const payload = await response.json().catch(() => ({}))
  const detail = payload.detail

  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  if (detail?.status) return detail.status

  return null
}

export async function validateGeminiApiKey(apiKey, modelId = DEFAULT_GEMINI_MODEL) {
  const trimmed = apiKey.trim()
  if (!trimmed) {
    throw new Error('Gemini API key is required.')
  }

  const resolvedModel = normalizeGeminiModelId(modelId)
  if (!resolvedModel) {
    throw new Error('Gemini model ID is required.')
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(resolvedModel)}:generateContent?key=${encodeURIComponent(trimmed)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Reply with OK only.' }] }],
      }),
    },
  )

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    const message =
      payload.error?.message ||
      `Gemini validation failed for model "${resolvedModel}" (${response.status}). Check your API key, model ID, and billing.`
    throw new Error(message)
  }

  return true
}

export async function validateGroqApiKey(apiKey, modelId = DEFAULT_GROQ_MODEL) {
  const trimmed = apiKey.trim()
  if (!trimmed) {
    throw new Error('Groq API key is required.')
  }

  const resolvedModel = normalizeGroqModelId(modelId)
  if (!resolvedModel) {
    throw new Error('Groq model ID is required.')
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${trimmed}`,
    },
    body: JSON.stringify({
      model: resolvedModel,
      messages: [{ role: 'user', content: 'Reply with OK only.' }],
      max_tokens: 8,
      temperature: 0,
    }),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    const message =
      payload.error?.message ||
      `Groq validation failed for model "${resolvedModel}" (${response.status}). Check your API key and model ID.`
    throw new Error(message)
  }

  return true
}

async function validateWithTts(apiKey, voiceId) {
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
        text: 'OK',
        model_id: 'eleven_multilingual_v2',
      }),
    },
  )

  if (response.ok) {
    return true
  }

  if (response.status === 401) {
    throw new Error('Invalid ElevenLabs API key.')
  }

  if (response.status === 404) {
    throw new Error('Voice ID not found. Check the ID in your ElevenLabs dashboard.')
  }

  const message = await parseElevenLabsError(response)
  throw new Error(
    message ||
      `ElevenLabs validation failed (${response.status}). Ensure your key has Text to Speech access.`,
  )
}

export async function validateElevenLabsConfig(apiKey, voiceId) {
  const trimmedKey = apiKey.trim()
  const trimmedVoiceId = voiceId.trim()

  if (!trimmedKey) {
    throw new Error('ElevenLabs API key is required.')
  }

  if (!trimmedVoiceId) {
    throw new Error('ElevenLabs Voice ID is required.')
  }

  if (trimmedVoiceId.length < 10) {
    throw new Error('Voice ID looks too short. Copy it from your ElevenLabs voice settings.')
  }

  const voiceResponse = await fetch(
    `https://api.elevenlabs.io/v1/voices/${encodeURIComponent(trimmedVoiceId)}`,
    {
      headers: { 'xi-api-key': trimmedKey },
    },
  )

  if (voiceResponse.ok) {
    return true
  }

  if (voiceResponse.status === 401) {
    throw new Error('Invalid ElevenLabs API key.')
  }

  if (voiceResponse.status === 404) {
    throw new Error('Voice ID not found. Check the ID in your ElevenLabs dashboard.')
  }

  const voiceError = await parseElevenLabsError(voiceResponse)
  const missingPermission =
    voiceResponse.status === 403 ||
    voiceError?.toLowerCase().includes('permission') ||
    voiceError?.toLowerCase().includes('missing the permission')

  if (missingPermission) {
    return validateWithTts(trimmedKey, trimmedVoiceId)
  }

  throw new Error(voiceError || `Voice ID validation failed (${voiceResponse.status}).`)
}
