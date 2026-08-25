import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AI_PROVIDER_GEMINI,
  AI_PROVIDER_OPTIONS,
} from '../constants/aiProviders'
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
  hasActiveAiKey,
  hasElevenLabsConfig,
  saveAiProvider,
  saveGeminiConfig,
  saveGroqConfig,
} from '../utils/configStorage'
import { validateGeminiApiKey, validateGroqApiKey } from '../utils/validateApis'
import McpServersEditor from '../components/McpServersEditor'
import SetupInput from '../components/SetupInput'
import './SetupPage.css'

function SetupGeminiPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isUpdate = searchParams.get('update') === '1'

  const [provider, setProvider] = useState(getAiProviderId())
  const initialGemini = getInitialGeminiModelFormState(getGeminiModelId())
  const initialGroq = getInitialGroqModelFormState(getGroqModelId())

  const [geminiApiKey, setGeminiApiKey] = useState(getGeminiApiKey())
  const [groqApiKey, setGroqApiKey] = useState(getGroqApiKey())
  const [geminiModelChoice, setGeminiModelChoice] = useState(initialGemini.modelChoice)
  const [geminiCustomModelId, setGeminiCustomModelId] = useState(initialGemini.customModelId)
  const [groqModelChoice, setGroqModelChoice] = useState(initialGroq.modelChoice)
  const [groqCustomModelId, setGroqCustomModelId] = useState(initialGroq.customModelId)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const isGemini = provider === AI_PROVIDER_GEMINI
  const selectedGeminiOption =
    GEMINI_MODEL_OPTIONS.find((option) => option.id === geminiModelChoice) ||
    GEMINI_MODEL_OPTIONS[0]
  const selectedGroqOption =
    GROQ_MODEL_OPTIONS.find((option) => option.id === groqModelChoice) ||
    GROQ_MODEL_OPTIONS[0]

  if (!isUpdate && hasElevenLabsConfig() && hasActiveAiKey()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    setLoading(true)

    try {
      if (isGemini) {
        const modelId = resolveGeminiModelChoice(geminiModelChoice, geminiCustomModelId)
        if (geminiModelChoice === CUSTOM_GEMINI_MODEL && !geminiCustomModelId.trim()) {
          setError('Enter a custom Gemini model ID (for example gemini-2.5-flash).')
          return
        }
        await validateGeminiApiKey(geminiApiKey, modelId)
        saveGeminiConfig(geminiApiKey, modelId)
      } else {
        const modelId = resolveGroqModelChoice(groqModelChoice, groqCustomModelId)
        if (groqModelChoice === CUSTOM_GROQ_MODEL && !groqCustomModelId.trim()) {
          setError('Enter a custom Groq model ID (for example openai/gpt-oss-120b).')
          return
        }
        await validateGroqApiKey(groqApiKey, modelId)
        saveGroqConfig(groqApiKey, modelId)
      }

      saveAiProvider(provider)
      navigate(isUpdate ? '/setup/elevenlabs?update=1' : '/setup/elevenlabs', { replace: true })
    } catch (validationError) {
      setError(validationError.message || 'Failed to validate AI configuration.')
    } finally {
      setLoading(false)
    }
  }

  const handleBackToElo = () => {
    navigate('/emo', { replace: true })
  }

  return (
    <>
      <div className="scanlines" aria-hidden="true" />

      <div className="setup-page">
        <div className="setup-card setup-card-wide">
          <p className="setup-step">{isUpdate ? 'UPDATE 01 / 02' : 'STEP 01 / 02'}</p>
          <h1 className="setup-title">AI PROVIDER</h1>
          <p className="setup-description">
            {isUpdate
              ? 'Update your AI provider, API key, and model for Elo.'
              : 'Connect an AI provider so Elo can think and respond.'}
          </p>

          <form className="setup-form" onSubmit={handleSubmit}>
            <div className="setup-field">
              <label htmlFor="ai-provider">AI Provider</label>
              <select
                id="ai-provider"
                className="setup-select"
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
                disabled={loading}
              >
                {AI_PROVIDER_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="setup-field-hint">
                {AI_PROVIDER_OPTIONS.find((option) => option.id === provider)?.hint}
              </p>
            </div>

            {isGemini ? (
              <>
                <div className="setup-field">
                  <label htmlFor="gemini-api-key">Google Gemini API Key</label>
                  <SetupInput
                    id="gemini-api-key"
                    value={geminiApiKey}
                    onChange={(event) => setGeminiApiKey(event.target.value)}
                    placeholder="AIza..."
                    autoComplete="off"
                    initiallyHidden
                    required
                    disabled={loading}
                  />
                </div>

                <div className="setup-field">
                  <label htmlFor="gemini-model">Gemini Model</label>
                  <select
                    id="gemini-model"
                    className="setup-select"
                    value={geminiModelChoice}
                    onChange={(event) => setGeminiModelChoice(event.target.value)}
                    disabled={loading}
                  >
                    {GEMINI_MODEL_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="setup-field-hint">{selectedGeminiOption.hint}</p>
                </div>

                {geminiModelChoice === CUSTOM_GEMINI_MODEL && (
                  <div className="setup-field">
                    <label htmlFor="gemini-custom-model">Custom Model ID</label>
                    <SetupInput
                      id="gemini-custom-model"
                      value={geminiCustomModelId}
                      onChange={(event) => setGeminiCustomModelId(event.target.value)}
                      placeholder="gemini-2.5-flash"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      disabled={loading}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="setup-field">
                  <label htmlFor="groq-api-key">Groq API Key</label>
                  <SetupInput
                    id="groq-api-key"
                    value={groqApiKey}
                    onChange={(event) => setGroqApiKey(event.target.value)}
                    placeholder="gsk_..."
                    autoComplete="off"
                    initiallyHidden
                    required
                    disabled={loading}
                  />
                </div>

                <div className="setup-field">
                  <label htmlFor="groq-model">Groq Model</label>
                  <select
                    id="groq-model"
                    className="setup-select"
                    value={groqModelChoice}
                    onChange={(event) => setGroqModelChoice(event.target.value)}
                    disabled={loading}
                  >
                    {GROQ_MODEL_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <p className="setup-field-hint">{selectedGroqOption.hint}</p>
                </div>

                {groqModelChoice === CUSTOM_GROQ_MODEL && (
                  <div className="setup-field">
                    <label htmlFor="groq-custom-model">Custom Model ID</label>
                    <SetupInput
                      id="groq-custom-model"
                      value={groqCustomModelId}
                      onChange={(event) => setGroqCustomModelId(event.target.value)}
                      placeholder="openai/gpt-oss-120b"
                      autoComplete="off"
                      spellCheck={false}
                      required
                      disabled={loading}
                    />
                  </div>
                )}
              </>
            )}

            {error && <p className="setup-error">{error}</p>}

            <div className="setup-actions">
              {isUpdate && (
                <button
                  type="button"
                  className="setup-btn setup-btn-secondary"
                  onClick={handleBackToElo}
                  disabled={loading}
                >
                  BACK TO ELO
                </button>
              )}
              <button type="submit" className="setup-btn" disabled={loading}>
                {loading ? 'VALIDATING...' : isUpdate ? 'SAVE & CONTINUE' : 'VALIDATE & CONTINUE'}
              </button>
            </div>
          </form>

          <div className="setup-divider" aria-hidden="true" />

          <section className="setup-mcp-section">
            <h2 className="setup-subtitle">MCP SERVERS</h2>
            <McpServersEditor disabled={loading} />
          </section>

          <p className="setup-hint">
            {isGemini ? (
              <>
                Get a Gemini key from{' '}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                  Google AI Studio
                </a>
                .
              </>
            ) : (
              <>
                Get a Groq key from{' '}
                <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
                  Groq Console
                </a>
                .
              </>
            )}{' '}
            Keys and model choice are stored locally in your browser.
          </p>
        </div>
      </div>
    </>
  )
}

export default SetupGeminiPage
