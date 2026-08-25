import { useMemo, useState } from 'react'
import { AI_PROVIDER_GEMINI, AI_PROVIDER_OPTIONS } from '../constants/aiProviders'
import {
  CUSTOM_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  getInitialGeminiModelFormState,
  resolveGeminiModelChoice,
} from '../constants/geminiModels'
import {
  CUSTOM_GROQ_MODEL,
  GROQ_MODEL_OPTIONS,
  getInitialGroqModelFormState,
  resolveGroqModelChoice,
} from '../constants/groqModels'
import {
  getAiProviderId,
  getGeminiApiKey,
  getGeminiModelId,
  getGroqApiKey,
  getGroqModelId,
  saveAiProvider,
  saveGeminiConfig,
  saveGroqConfig,
} from '../utils/configStorage'
import { validateGeminiApiKey, validateGroqApiKey } from '../utils/validateApis'

export function useAiProviderForm() {
  const [provider, setProvider] = useState(getAiProviderId)
  const initialGemini = getInitialGeminiModelFormState(getGeminiModelId())
  const initialGroq = getInitialGroqModelFormState(getGroqModelId())

  const [geminiApiKey, setGeminiApiKey] = useState(getGeminiApiKey)
  const [groqApiKey, setGroqApiKey] = useState(getGroqApiKey)
  const [geminiModelChoice, setGeminiModelChoice] = useState(initialGemini.modelChoice)
  const [geminiCustomModelId, setGeminiCustomModelId] = useState(initialGemini.customModelId)
  const [groqModelChoice, setGroqModelChoice] = useState(initialGroq.modelChoice)
  const [groqCustomModelId, setGroqCustomModelId] = useState(initialGroq.customModelId)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const isGemini = provider === AI_PROVIDER_GEMINI
  const selectedGeminiOption =
    GEMINI_MODEL_OPTIONS.find((option) => option.id === geminiModelChoice) ||
    GEMINI_MODEL_OPTIONS[0]
  const selectedGroqOption =
    GROQ_MODEL_OPTIONS.find((option) => option.id === groqModelChoice) ||
    GROQ_MODEL_OPTIONS[0]
  const providerHint = useMemo(
    () => AI_PROVIDER_OPTIONS.find((option) => option.id === provider)?.hint,
    [provider],
  )

  const save = async () => {
    setError('')
    setSuccess('')

    try {
      if (isGemini) {
        if (geminiModelChoice === CUSTOM_GEMINI_MODEL && !geminiCustomModelId.trim()) {
          setError('Enter a custom Gemini model ID (for example gemini-2.5-flash).')
          return null
        }
        const modelId = resolveGeminiModelChoice(geminiModelChoice, geminiCustomModelId)
        setLoading(true)
        await validateGeminiApiKey(geminiApiKey, modelId)
        saveGeminiConfig(geminiApiKey, modelId)
      } else {
        if (groqModelChoice === CUSTOM_GROQ_MODEL && !groqCustomModelId.trim()) {
          setError('Enter a custom Groq model ID (for example openai/gpt-oss-120b).')
          return null
        }
        const modelId = resolveGroqModelChoice(groqModelChoice, groqCustomModelId)
        setLoading(true)
        await validateGroqApiKey(groqApiKey, modelId)
        saveGroqConfig(groqApiKey, modelId)
      }

      saveAiProvider(provider)
      setSuccess('AI provider saved.')
      return provider
    } catch (validationError) {
      setError(validationError.message || 'Failed to validate AI configuration.')
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    provider,
    setProvider,
    isGemini,
    providerHint,
    geminiApiKey,
    setGeminiApiKey,
    groqApiKey,
    setGroqApiKey,
    geminiModelChoice,
    setGeminiModelChoice,
    geminiCustomModelId,
    setGeminiCustomModelId,
    groqModelChoice,
    setGroqModelChoice,
    groqCustomModelId,
    setGroqCustomModelId,
    selectedGeminiOption,
    selectedGroqOption,
    error,
    success,
    loading,
    save,
  }
}
