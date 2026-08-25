import { useState } from 'react'
import {
  CUSTOM_ELEVENLABS_VOICE,
  ELEVENLABS_VOICE_OPTIONS,
  getInitialElevenLabsVoiceFormState,
  resolveElevenLabsVoiceChoice,
} from '../constants/elevenLabsVoices'
import {
  getElevenLabsApiKey,
  getElevenLabsVoiceId,
  saveElevenLabsConfig,
} from '../utils/configStorage'
import { validateElevenLabsConfig } from '../utils/validateApis'

export function useTtsForm() {
  const initialVoice = getInitialElevenLabsVoiceFormState(getElevenLabsVoiceId())

  const [apiKey, setApiKey] = useState(getElevenLabsApiKey)
  const [voiceChoice, setVoiceChoice] = useState(initialVoice.voiceChoice)
  const [customVoiceId, setCustomVoiceId] = useState(initialVoice.customVoiceId)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const selectedVoice =
    ELEVENLABS_VOICE_OPTIONS.find((option) => option.voiceId === voiceChoice) ||
    ELEVENLABS_VOICE_OPTIONS[0]
  const showCustomVoiceField = voiceChoice === CUSTOM_ELEVENLABS_VOICE

  const save = async () => {
    setError('')
    setSuccess('')

    if (voiceChoice === CUSTOM_ELEVENLABS_VOICE && !customVoiceId.trim()) {
      setError('Enter a custom ElevenLabs voice ID.')
      return false
    }

    const voiceId = resolveElevenLabsVoiceChoice(voiceChoice, customVoiceId)
    setLoading(true)

    try {
      await validateElevenLabsConfig(apiKey, voiceId)
      saveElevenLabsConfig(apiKey, voiceId)
      setSuccess('TTS voice saved.')
      return true
    } catch (validationError) {
      setError(validationError.message || 'Failed to validate ElevenLabs configuration.')
      return false
    } finally {
      setLoading(false)
    }
  }

  return {
    apiKey,
    setApiKey,
    voiceChoice,
    setVoiceChoice,
    customVoiceId,
    setCustomVoiceId,
    selectedVoice,
    showCustomVoiceField,
    error,
    success,
    loading,
    save,
  }
}
