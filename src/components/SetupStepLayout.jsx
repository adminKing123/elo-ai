import { useNavigate } from 'react-router-dom'
import {
  SETUP_STEPS,
  getSetupStep,
  getSetupStepIndex,
} from '../constants/setupSteps'
import { hasActiveAiKey } from '../utils/configStorage'
import SetupStepProgress from './SetupStepProgress'
import '../pages/SetupPage.css'

function SetupStepLayout({
  stepId,
  isUpdate,
  title,
  description,
  children,
  hint,
  wide = false,
}) {
  const navigate = useNavigate()
  const step = getSetupStep(stepId)
  const stepNumber = getSetupStepIndex(stepId) + 1
  const suffix = isUpdate ? '?update=1' : ''

  const canSelect = (candidate) => {
    if (isUpdate) return true
    if (candidate.id === 'ai') return true
    return hasActiveAiKey()
  }

  const handleSelect = (candidate) => {
    if (candidate.id === stepId) return
    if (!canSelect(candidate)) return
    navigate(`${candidate.path}${suffix}`)
  }

  return (
    <>
      <div className="scanlines" aria-hidden="true" />

      <div className="setup-page">
        <div className={`setup-card ${wide ? 'setup-card-wide' : ''}`}>
          <p className="setup-step">
            {isUpdate ? 'UPDATE' : 'STEP'} {String(stepNumber).padStart(2, '0')} /{' '}
            {String(SETUP_STEPS.length).padStart(2, '0')}
          </p>
          <SetupStepProgress
            currentId={stepId}
            onSelect={handleSelect}
            canSelect={canSelect}
          />
          <h1 className="setup-title">{title || step.label.toUpperCase()}</h1>
          {description && <p className="setup-description">{description}</p>}
          {children}
          {hint && <p className="setup-hint">{hint}</p>}
        </div>
      </div>
    </>
  )
}

export default SetupStepLayout
