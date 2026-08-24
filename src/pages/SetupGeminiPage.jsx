import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CUSTOM_GEMINI_MODEL,
  GEMINI_MODEL_OPTIONS,
  getInitialGeminiModelFormState,
  resolveGeminiModelChoice,
} from '../constants/geminiModels'
import {
  getGeminiApiKey,
  getGeminiModelId,
  hasElevenLabsConfig,
  saveGeminiConfig,
} from '../utils/configStorage'
import { validateGeminiApiKey } from '../utils/validateApis'
import SetupInput from '../components/SetupInput'
import './SetupPage.css'

function SetupGeminiPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isUpdate = searchParams.get('update') === '1'
  const initialModel = getInitialGeminiModelFormState(getGeminiModelId())
  const [apiKey, setApiKey] = useState(getGeminiApiKey())
  const [modelChoice, setModelChoice] = useState(initialModel.modelChoice)
  const [customModelId, setCustomModelId] = useState(initialModel.customModelId)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const selectedOption =
    GEMINI_MODEL_OPTIONS.find((option) => option.id === modelChoice) ||
    GEMINI_MODEL_OPTIONS[0]
  const showCustomModelField = modelChoice === CUSTOM_GEMINI_MODEL

  if (!isUpdate && hasElevenLabsConfig() && getGeminiApiKey()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const modelId = resolveGeminiModelChoice(modelChoice, customModelId)
    if (modelChoice === CUSTOM_GEMINI_MODEL && !customModelId.trim()) {
      setError('Enter a custom model ID (for example gemini-2.5-flash).')
      return
    }

    setLoading(true)

    try {
      await validateGeminiApiKey(apiKey, modelId)
      saveGeminiConfig(apiKey, modelId)
      navigate(isUpdate ? '/setup/elevenlabs?update=1' : '/setup/elevenlabs', { replace: true })
    } catch (validationError) {
      setError(validationError.message || 'Failed to validate Gemini API key.')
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
        <div className="setup-card">
          <p className="setup-step">{isUpdate ? 'UPDATE 01 / 02' : 'STEP 01 / 02'}</p>
          <h1 className="setup-title">GEMINI API</h1>
          <p className="setup-description">
            {isUpdate
              ? 'Update your Google Gemini API key and model for Elo.'
              : 'Connect your Google Gemini API key and model so Elo can think and respond.'}
          </p>

          <form className="setup-form" onSubmit={handleSubmit}>
            <div className="setup-field">
              <label htmlFor="gemini-api-key">Google Gemini API Key</label>
              <SetupInput
                id="gemini-api-key"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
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
                value={modelChoice}
                onChange={(event) => setModelChoice(event.target.value)}
                disabled={loading}
              >
                {GEMINI_MODEL_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="setup-field-hint">{selectedOption.hint}</p>
            </div>

            {showCustomModelField && (
              <div className="setup-field">
                <label htmlFor="gemini-custom-model">Custom Model ID</label>
                <SetupInput
                  id="gemini-custom-model"
                  value={customModelId}
                  onChange={(event) => setCustomModelId(event.target.value)}
                  placeholder="gemini-2.5-flash"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  disabled={loading}
                />
                <p className="setup-field-hint">
                  Paste the model ID from{' '}
                  <a href="https://ai.google.dev/gemini-api/docs/models" target="_blank" rel="noreferrer">
                    Google&apos;s model list
                  </a>
                  . Do not include the <code>models/</code> prefix.
                </p>
              </div>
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

          <p className="setup-hint">
            Get a key from{' '}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              Google AI Studio
            </a>
            . Keys and model choice are stored locally in your browser.
          </p>
        </div>
      </div>
    </>
  )
}

export default SetupGeminiPage
