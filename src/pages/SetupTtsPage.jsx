import { Navigate, useNavigate } from 'react-router-dom'
import SetupStepLayout from '../components/SetupStepLayout'
import TtsFields from '../components/TtsFields'
import { SETUP_STEP_TTS } from '../constants/setupSteps'
import { useSetupNav } from '../hooks/useSetupNav'
import { useTtsForm } from '../hooks/useTtsForm'
import { hasActiveAiKey, isFullyConfigured } from '../utils/configStorage'

function SetupTtsPage() {
  const navigate = useNavigate()
  const { isUpdate, adjacentPath } = useSetupNav()
  const form = useTtsForm()

  if (!hasActiveAiKey()) {
    return <Navigate to="/setup/ai" replace />
  }

  if (!isUpdate && isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const saved = await form.save()
    if (!saved) return
    navigate('/emo', { replace: true })
  }

  return (
    <SetupStepLayout
      stepId={SETUP_STEP_TTS}
      isUpdate={isUpdate}
      title="TTS VOICE"
      description={
        isUpdate
          ? 'Update your ElevenLabs API key and voice for Elo.'
          : 'Add your ElevenLabs API key and pick a voice so Elo can speak.'
      }
      hint={
        <>
          Get an API key from the{' '}
          <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noreferrer">
            ElevenLabs dashboard
          </a>
          . Preset voices work with any account that has Text to Speech access.
        </>
      }
    >
      <form className="setup-form" onSubmit={handleSubmit}>
        <TtsFields form={form} />

        {form.error && <p className="setup-error">{form.error}</p>}

        <div className="setup-actions">
          <button
            type="button"
            className="setup-btn setup-btn-secondary"
            onClick={() => navigate(adjacentPath(SETUP_STEP_TTS, -1))}
            disabled={form.loading}
          >
            BACK
          </button>
          {isUpdate && (
            <button
              type="button"
              className="setup-btn setup-btn-secondary"
              onClick={() => navigate('/emo', { replace: true })}
              disabled={form.loading}
            >
              BACK TO ELO
            </button>
          )}
          <button type="submit" className="setup-btn" disabled={form.loading}>
            {form.loading
              ? 'VALIDATING...'
              : isUpdate
                ? 'SAVE & RETURN TO ELO'
                : 'VALIDATE & LAUNCH ELO'}
          </button>
        </div>
      </form>
    </SetupStepLayout>
  )
}

export default SetupTtsPage
