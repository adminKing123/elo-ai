import {
  AI_PROVIDER_GEMINI,
  AI_PROVIDER_OPTIONS,
} from '../constants/aiProviders'
import {
  CUSTOM_ELEVENLABS_VOICE,
  ELEVENLABS_VOICE_OPTIONS,
  formatElevenLabsVoiceLabel,
} from '../constants/elevenLabsVoices'
import { GEMINI_MODEL_OPTIONS } from '../constants/geminiModels'
import { GROQ_MODEL_OPTIONS } from '../constants/groqModels'
import {
  getAiProviderId,
  getElevenLabsApiKey,
  getElevenLabsVoiceId,
  getGeminiApiKey,
  getGeminiModelId,
  getGroqApiKey,
  getGroqModelId,
  getMcpServers,
} from './configStorage'

export function maskSecret(value) {
  const text = String(value || '').trim()
  if (!text) return 'Not set'
  if (text.length <= 8) return '••••••••'
  return `${text.slice(0, 4)}…${text.slice(-4)}`
}

function modelLabel(options, modelId) {
  return options.find((option) => option.id === modelId)?.label || modelId
}

function voiceLabel(voiceId) {
  const match = ELEVENLABS_VOICE_OPTIONS.find((option) => option.voiceId === voiceId)
  if (!match || match.voiceId === CUSTOM_ELEVENLABS_VOICE) {
    return voiceId || 'Not set'
  }
  return formatElevenLabsVoiceLabel(match)
}

export function getConfigOverview() {
  const activeProvider = getAiProviderId()

  return {
    activeProvider,
    providers: AI_PROVIDER_OPTIONS.map((option) => {
      const isGemini = option.id === AI_PROVIDER_GEMINI
      const modelId = isGemini ? getGeminiModelId() : getGroqModelId()
      const apiKey = isGemini ? getGeminiApiKey() : getGroqApiKey()
      return {
        id: option.id,
        label: option.label,
        active: option.id === activeProvider,
        modelId,
        modelLabel: modelLabel(isGemini ? GEMINI_MODEL_OPTIONS : GROQ_MODEL_OPTIONS, modelId),
        apiKey,
      }
    }),
    mcpServers: getMcpServers(),
    tts: {
      voiceId: getElevenLabsVoiceId(),
      voiceLabel: voiceLabel(getElevenLabsVoiceId()),
      apiKey: getElevenLabsApiKey(),
    },
  }
}
