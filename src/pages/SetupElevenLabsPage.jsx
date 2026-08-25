import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  getElevenLabsApiKey,
  getElevenLabsVoiceId,
  hasActiveAiKey,
  isFullyConfigured,
  saveElevenLabsConfig,
} from '../utils/configStorage'
import { validateElevenLabsConfig } from '../utils/validateApis'
import SetupInput from '../components/SetupInput'
import './SetupPage.css'

function SetupElevenLabsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isUpdate = searchParams.get('update') === '1'
  const [apiKey, setApiKey] = useState(getElevenLabsApiKey())
  const [voiceId, setVoiceId] = useState(getElevenLabsVoiceId())
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (!hasActiveAiKey()) {
    return <Navigate to="/setup/gemini" replace />
  }

  if (!isUpdate && isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await validateElevenLabsConfig(apiKey, voiceId)
      saveElevenLabsConfig(apiKey, voiceId)
      navigate('/emo', { replace: true })
    } catch (validationError) {
      setError(validationError.message || 'Failed to validate ElevenLabs configuration.')
    } finally {
      setLoading(false)
    }
  }

  const handleBack = () => {
    navigate(isUpdate ? '/setup/gemini?update=1' : '/setup/gemini')
  }

  const handleBackToElo = () => {
    navigate('/emo', { replace: true })
  }

  return (
    <>
      <div className="scanlines" aria-hidden="true" />

      <div className="setup-page">
        <div className="setup-card">
          <p className="setup-step">{isUpdate ? 'UPDATE 02 / 02' : 'STEP 02 / 02'}</p>
          <h1 className="setup-title">ELEVENLABS VOICE</h1>
          <p className="setup-description">
            {isUpdate
              ? 'Update your ElevenLabs API key and Voice ID for Elo.'
              : 'Add your ElevenLabs API key and Voice ID so Elo can speak with your chosen voice.'}
          </p>

          <form className="setup-form" onSubmit={handleSubmit}>
            <div className="setup-field">
              <label htmlFor="elevenlabs-api-key">ElevenLabs API Key</label>
              <SetupInput
                id="elevenlabs-api-key"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="sk_..."
                autoComplete="off"
                initiallyHidden
                required
                disabled={loading}
              />
            </div>

            <div className="setup-field">
              <label htmlFor="elevenlabs-voice-id">Voice ID</label>
              <SetupInput
                id="elevenlabs-voice-id"
                value={voiceId}
                onChange={(event) => setVoiceId(event.target.value)}
                placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                autoComplete="off"
                required
                disabled={loading}
              />
            </div>

            {error && <p className="setup-error">{error}</p>}

            <div className="setup-actions">
              <button
                type="button"
                className="setup-btn setup-btn-secondary"
                onClick={handleBack}
                disabled={loading}
              >
                {isUpdate ? 'EDIT GEMINI' : 'BACK'}
              </button>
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
                {loading
                  ? 'VALIDATING...'
                  : isUpdate
                    ? 'SAVE & RETURN TO ELO'
                    : 'VALIDATE & LAUNCH ELO'}
              </button>
            </div>
          </form>

          <p className="setup-hint">
            Find your API key and Voice ID in the{' '}
            <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noreferrer">
              ElevenLabs dashboard
            </a>
            . Voice ID is shown on each voice&apos;s settings page.
          </p>
        </div>
      </div>
    </>
  )
}

export default SetupElevenLabsPage
