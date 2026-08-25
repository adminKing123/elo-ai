export const DEFAULT_ELEVENLABS_VOICE = '21m00Tcm4TlvDq8ikWAM'

export const CUSTOM_ELEVENLABS_VOICE = 'custom'

/** Curated ElevenLabs preset voices. */
export const ELEVENLABS_VOICE_OPTIONS = [
  {
    voiceId: '21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel',
    gender: 'Female',
    blurb: 'Calm & Soft',
  },
  {
    voiceId: 'pNInz6obpgDQGcFmaJgB',
    name: 'Adam',
    gender: 'Male',
    blurb: 'Deep & Expressive',
  },
  {
    voiceId: 'ErXwobaYiN019PkySvjV',
    name: 'Antoni',
    gender: 'Male',
    blurb: 'Narrative',
  },
  {
    voiceId: 'EXAVITQu4vr4xnSDxMaL',
    name: 'Bella',
    gender: 'Female',
    blurb: 'Expressive',
  },
  {
    voiceId: 'AZnzlk1XvdvUeBnXmlld',
    name: 'Domi',
    gender: 'Female',
    blurb: 'Energetic',
  },
  {
    voiceId: 'MF3mGyEYCl7XYWbV9V6O',
    name: 'Elli',
    gender: 'Female',
    blurb: 'Emotional',
  },
  {
    voiceId: 'TxGEqnHWrfWFTfGW9XjX',
    name: 'Josh',
    gender: 'Male',
    blurb: 'Deep & Friendly',
  },
  {
    voiceId: CUSTOM_ELEVENLABS_VOICE,
    name: 'Custom voice ID',
    gender: '',
    blurb: 'Paste any voice ID from your ElevenLabs dashboard',
  },
]

const PRESET_VOICE_IDS = new Set(
  ELEVENLABS_VOICE_OPTIONS.filter((option) => option.voiceId !== CUSTOM_ELEVENLABS_VOICE).map(
    (option) => option.voiceId,
  ),
)

export function formatElevenLabsVoiceLabel(option) {
  if (option.voiceId === CUSTOM_ELEVENLABS_VOICE) {
    return option.name
  }
  return `${option.name} — ${option.blurb} (${option.gender})`
}

export function normalizeElevenLabsVoiceId(voiceId) {
  const trimmed = String(voiceId || '').trim()
  return trimmed || DEFAULT_ELEVENLABS_VOICE
}

export function isPresetElevenLabsVoice(voiceId) {
  return PRESET_VOICE_IDS.has(normalizeElevenLabsVoiceId(voiceId))
}

export function resolveElevenLabsVoiceChoice(voiceChoice, customVoiceId) {
  if (voiceChoice === CUSTOM_ELEVENLABS_VOICE) {
    return normalizeElevenLabsVoiceId(customVoiceId)
  }
  return normalizeElevenLabsVoiceId(voiceChoice)
}

export function getInitialElevenLabsVoiceFormState(storedVoiceId) {
  const normalized = normalizeElevenLabsVoiceId(storedVoiceId)
  if (isPresetElevenLabsVoice(normalized)) {
    return { voiceChoice: normalized, customVoiceId: '' }
  }
  if (storedVoiceId) {
    return { voiceChoice: CUSTOM_ELEVENLABS_VOICE, customVoiceId: normalized }
  }
  return { voiceChoice: DEFAULT_ELEVENLABS_VOICE, customVoiceId: '' }
}
