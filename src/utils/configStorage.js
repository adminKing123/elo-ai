import {
  AI_PROVIDER_GEMINI,
  DEFAULT_AI_PROVIDER,
  normalizeAiProviderId,
} from '../constants/aiProviders'
import { sanitizeMcpServer } from '../constants/mcpServers'
import { DEFAULT_GEMINI_MODEL, normalizeGeminiModelId } from '../constants/geminiModels'
import { DEFAULT_GROQ_MODEL, normalizeGroqModelId } from '../constants/groqModels'

const STORAGE_KEYS = {
  aiProvider: 'mascotai_ai_provider',
  geminiApiKey: 'mascotai_gemini_api_key',
  geminiModelId: 'mascotai_gemini_model_id',
  groqApiKey: 'mascotai_groq_api_key',
  groqModelId: 'mascotai_groq_model_id',
  elevenLabsApiKey: 'mascotai_elevenlabs_api_key',
  elevenLabsVoiceId: 'mascotai_elevenlabs_voice_id',
  mcpServers: 'mascotai_mcp_servers',
}

export function getAiProviderId() {
  return normalizeAiProviderId(
    localStorage.getItem(STORAGE_KEYS.aiProvider) || DEFAULT_AI_PROVIDER,
  )
}

export function saveAiProvider(providerId) {
  localStorage.setItem(STORAGE_KEYS.aiProvider, normalizeAiProviderId(providerId))
}

export function getGeminiApiKey() {
  return localStorage.getItem(STORAGE_KEYS.geminiApiKey) || ''
}

export function getGroqApiKey() {
  return localStorage.getItem(STORAGE_KEYS.groqApiKey) || ''
}

export function getGeminiModelId() {
  const stored = localStorage.getItem(STORAGE_KEYS.geminiModelId)
  return normalizeGeminiModelId(stored || DEFAULT_GEMINI_MODEL)
}

export function getGroqModelId() {
  const stored = localStorage.getItem(STORAGE_KEYS.groqModelId)
  return normalizeGroqModelId(stored || DEFAULT_GROQ_MODEL)
}

export function getActiveAiApiKey() {
  return getAiProviderId() === AI_PROVIDER_GEMINI ? getGeminiApiKey() : getGroqApiKey()
}

export function getActiveAiModelId() {
  return getAiProviderId() === AI_PROVIDER_GEMINI ? getGeminiModelId() : getGroqModelId()
}

export function getElevenLabsApiKey() {
  return localStorage.getItem(STORAGE_KEYS.elevenLabsApiKey) || ''
}

export function getMcpServers() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.mcpServers)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(sanitizeMcpServer)
  } catch {
    return []
  }
}

export function getEnabledMcpServers() {
  return getMcpServers().filter((server) => server.enabled && server.url)
}

export function saveMcpServers(servers) {
  const normalized = Array.isArray(servers)
    ? servers.map(sanitizeMcpServer).filter((server) => server.name || server.url)
    : []
  localStorage.setItem(STORAGE_KEYS.mcpServers, JSON.stringify(normalized))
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

export function saveGroqConfig(apiKey, modelId) {
  localStorage.setItem(STORAGE_KEYS.groqApiKey, apiKey.trim())
  localStorage.setItem(STORAGE_KEYS.groqModelId, normalizeGroqModelId(modelId))
}

export function saveElevenLabsConfig(apiKey, voiceId) {
  localStorage.setItem(STORAGE_KEYS.elevenLabsApiKey, apiKey.trim())
  localStorage.setItem(STORAGE_KEYS.elevenLabsVoiceId, voiceId.trim())
}

export function hasGeminiKey() {
  return Boolean(getGeminiApiKey())
}

export function hasGroqKey() {
  return Boolean(getGroqApiKey())
}

export function hasActiveAiKey() {
  return Boolean(getActiveAiApiKey())
}

export function hasElevenLabsConfig() {
  return Boolean(getElevenLabsApiKey() && getElevenLabsVoiceId())
}

export function isFullyConfigured() {
  return hasActiveAiKey() && hasElevenLabsConfig()
}

export function getIncompleteSetupPath() {
  if (!hasActiveAiKey()) return '/setup/ai'
  if (!hasElevenLabsConfig()) return '/setup/mcp'
  return '/emo'
}

export function clearAllConfig() {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key))
}

export { STORAGE_KEYS }
