import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import {
  CUSTOM_ELEVENLABS_VOICE,
  ELEVENLABS_VOICE_OPTIONS,
  formatElevenLabsVoiceLabel,
  getInitialElevenLabsVoiceFormState,
  resolveElevenLabsVoiceChoice,
} from '../constants/elevenLabsVoices'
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
  const initialVoice = getInitialElevenLabsVoiceFormState(getElevenLabsVoiceId())

  const [apiKey, setApiKey] = useState(getElevenLabsApiKey())
  const [voiceChoice, setVoiceChoice] = useState(initialVoice.voiceChoice)
  const [customVoiceId, setCustomVoiceId] = useState(initialVoice.customVoiceId)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const selectedVoice =
    ELEVENLABS_VOICE_OPTIONS.find((option) => option.voiceId === voiceChoice) ||
    ELEVENLABS_VOICE_OPTIONS[0]
  const showCustomVoiceField = voiceChoice === CUSTOM_ELEVENLABS_VOICE

  if (!hasActiveAiKey()) {
    return <Navigate to="/setup/gemini" replace />
  }

  if (!isUpdate && isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const voiceId = resolveElevenLabsVoiceChoice(voiceChoice, customVoiceId)
    if (voiceChoice === CUSTOM_ELEVENLABS_VOICE && !customVoiceId.trim()) {
      setError('Enter a custom ElevenLabs voice ID.')
      return
    }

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
              ? 'Update your ElevenLabs API key and voice for Elo.'
              : 'Add your ElevenLabs API key and pick a voice so Elo can speak.'}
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
              <label htmlFor="elevenlabs-voice">Voice</label>
              <select
                id="elevenlabs-voice"
                className="setup-select"
                value={voiceChoice}
                onChange={(event) => setVoiceChoice(event.target.value)}
                disabled={loading}
              >
                {ELEVENLABS_VOICE_OPTIONS.map((option) => (
                  <option key={option.voiceId} value={option.voiceId}>
                    {formatElevenLabsVoiceLabel(option)}
                  </option>
                ))}
              </select>
              <p className="setup-field-hint">{selectedVoice.blurb}</p>
            </div>

            {showCustomVoiceField && (
              <div className="setup-field">
                <label htmlFor="elevenlabs-custom-voice-id">Custom Voice ID</label>
                <SetupInput
                  id="elevenlabs-custom-voice-id"
                  value={customVoiceId}
                  onChange={(event) => setCustomVoiceId(event.target.value)}
                  placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  disabled={loading}
                />
                <p className="setup-field-hint">
                  Paste the voice ID from your{' '}
                  <a href="https://elevenlabs.io/app/voice-library" target="_blank" rel="noreferrer">
                    ElevenLabs voice library
                  </a>
                  .
                </p>
              </div>
            )}

            {error && <p className="setup-error">{error}</p>}

            <div className="setup-actions">
              <button
                type="button"
                className="setup-btn setup-btn-secondary"
                onClick={handleBack}
                disabled={loading}
              >
                {isUpdate ? 'EDIT AI PROVIDER' : 'BACK'}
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
            Get an API key from the{' '}
            <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noreferrer">
              ElevenLabs dashboard
            </a>
            . Preset voices work with any account that has Text to Speech access.
          </p>
        </div>
      </div>
    </>
  )
}

export default SetupElevenLabsPage
