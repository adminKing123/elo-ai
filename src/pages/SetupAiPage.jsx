import { Navigate, useNavigate } from 'react-router-dom'
import AiProviderFields from '../components/AiProviderFields'
import SetupStepLayout from '../components/SetupStepLayout'
import { SETUP_STEP_AI } from '../constants/setupSteps'
import { useAiProviderForm } from '../hooks/useAiProviderForm'
import { useSetupNav } from '../hooks/useSetupNav'
import { hasActiveAiKey, hasElevenLabsConfig } from '../utils/configStorage'

function SetupAiPage() {
  const navigate = useNavigate()
  const { isUpdate, adjacentPath } = useSetupNav()
  const form = useAiProviderForm()

  if (!isUpdate && hasElevenLabsConfig() && hasActiveAiKey()) {
    return <Navigate to="/emo" replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const saved = await form.save()
    if (!saved) return
    navigate(adjacentPath(SETUP_STEP_AI, 1), { replace: true })
  }

  const hint = form.isGemini ? (
    <>
      Get a Gemini key from{' '}
      <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
        Google AI Studio
      </a>
      . Keys and model choice are stored locally in your browser.
    </>
  ) : (
    <>
      Get a Groq key from{' '}
      <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
        Groq Console
      </a>
      . Keys and model choice are stored locally in your browser.
    </>
  )

  return (
    <SetupStepLayout
      stepId={SETUP_STEP_AI}
      isUpdate={isUpdate}
      title="AI PROVIDER"
      description={
        isUpdate
          ? 'Update your AI provider, API key, and model for Elo.'
          : 'Connect an AI provider so Elo can think and respond.'
      }
      hint={hint}
    >
      <form className="setup-form" onSubmit={handleSubmit}>
        <AiProviderFields form={form} />

        {form.error && <p className="setup-error">{form.error}</p>}

        <div className="setup-actions">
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
            {form.loading ? 'VALIDATING...' : isUpdate ? 'SAVE & CONTINUE' : 'VALIDATE & CONTINUE'}
          </button>
        </div>
      </form>
    </SetupStepLayout>
  )
}

export default SetupAiPage
