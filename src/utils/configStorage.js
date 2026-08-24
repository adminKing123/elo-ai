import { DEFAULT_GEMINI_MODEL, normalizeGeminiModelId } from '../constants/geminiModels'

const STORAGE_KEYS = {
  geminiApiKey: 'mascotai_gemini_api_key',
  geminiModelId: 'mascotai_gemini_model_id',
  elevenLabsApiKey: 'mascotai_elevenlabs_api_key',
  elevenLabsVoiceId: 'mascotai_elevenlabs_voice_id',
}

export function getGeminiApiKey() {
  return localStorage.getItem(STORAGE_KEYS.geminiApiKey) || ''
}

export function getGeminiModelId() {
  const stored = localStorage.getItem(STORAGE_KEYS.geminiModelId)
  return normalizeGeminiModelId(stored || DEFAULT_GEMINI_MODEL)
}

export function getElevenLabsApiKey() {
  return localStorage.getItem(STORAGE_KEYS.elevenLabsApiKey) || ''
}

export function getElevenLabsVoiceId() {
  return localStorage.getItem(STORAGE_KEYS.elevenLabsVoiceId) || ''
}

export function saveGeminiApiKey(apiKey) {
  localStorage.setItem(STORAGE_KEYS.geminiApiKey, apiKey.trim())
}

export function saveGeminiConfig(apiKey, modelId) {
  localStorage.setItem(STORAGE_KEYS.geminiApiKey, apiKey.trim())
  localStorage.setItem(
    STORAGE_KEYS.geminiModelId,
    normalizeGeminiModelId(modelId),
  )
}

export function saveElevenLabsConfig(apiKey, voiceId) {
  localStorage.setItem(STORAGE_KEYS.elevenLabsApiKey, apiKey.trim())
  localStorage.setItem(STORAGE_KEYS.elevenLabsVoiceId, voiceId.trim())
}

export function hasGeminiKey() {
  return Boolean(getGeminiApiKey())
}

export function hasElevenLabsConfig() {
  return Boolean(getElevenLabsApiKey() && getElevenLabsVoiceId())
}

export function isFullyConfigured() {
  return hasGeminiKey() && hasElevenLabsConfig()
}

export function clearAllConfig() {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key))
}

export { STORAGE_KEYS }
