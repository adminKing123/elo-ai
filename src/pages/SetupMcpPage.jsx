import { Navigate, useNavigate } from 'react-router-dom'
import McpServersEditor from '../components/McpServersEditor'
import SetupStepLayout from '../components/SetupStepLayout'
import { SETUP_STEP_MCP } from '../constants/setupSteps'
import { useSetupNav } from '../hooks/useSetupNav'
import { hasActiveAiKey, isFullyConfigured } from '../utils/configStorage'

function SetupMcpPage() {
  const navigate = useNavigate()
  const { isUpdate, adjacentPath } = useSetupNav()

  if (!hasActiveAiKey()) {
    return <Navigate to="/setup/ai" replace />
  }

  if (!isUpdate && isFullyConfigured()) {
    return <Navigate to="/emo" replace />
  }

  const handleContinue = (event) => {
    event.preventDefault()
    navigate(adjacentPath(SETUP_STEP_MCP, 1), { replace: true })
  }

  return (
    <SetupStepLayout
      stepId={SETUP_STEP_MCP}
      isUpdate={isUpdate}
      title="MCP SERVER"
      description={
        isUpdate
          ? 'Add or update optional MCP servers Elo can call as tools.'
          : 'Optionally connect MCP servers so Elo can use extra tools. You can skip this step.'
      }
      wide
      hint="MCP is optional. Elo still works without any servers configured."
    >
      <form className="setup-form" onSubmit={handleContinue}>
        <McpServersEditor />

        <div className="setup-actions">
          <button
            type="button"
            className="setup-btn setup-btn-secondary"
            onClick={() => navigate(adjacentPath(SETUP_STEP_MCP, -1))}
          >
            BACK
          </button>
          {isUpdate && (
            <button
              type="button"
              className="setup-btn setup-btn-secondary"
              onClick={() => navigate('/emo', { replace: true })}
            >
              BACK TO ELO
            </button>
          )}
          <button type="submit" className="setup-btn">
            CONTINUE
          </button>
        </div>
      </form>
    </SetupStepLayout>
  )
}

export default SetupMcpPage
