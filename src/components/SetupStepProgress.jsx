import {
  SETUP_STEPS,
  getSetupStepIndex,
} from '../constants/setupSteps'
import './SetupStepProgress.css'

function SetupStepProgress({ currentId, onSelect, canSelect }) {
  const currentIndex = getSetupStepIndex(currentId)

  return (
    <ol className="setup-step-progress" aria-label="Setup steps">
      {SETUP_STEPS.map((step, index) => {
        const state =
          index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming'
        const selectable = Boolean(onSelect) && (canSelect ? canSelect(step, index) : true)

        return (
          <li
            key={step.id}
            className={`setup-step-progress-item ${state}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <button
              type="button"
              className="setup-step-progress-btn"
              onClick={() => selectable && onSelect(step)}
              disabled={!selectable}
              aria-label={`${step.label}, step ${index + 1} of ${SETUP_STEPS.length}`}
            >
              <span className="setup-step-progress-index">
                {state === 'done' ? '✓' : index + 1}
              </span>
              <span className="setup-step-progress-label">{step.shortLabel}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export default SetupStepProgress
