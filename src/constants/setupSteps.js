export const SETUP_STEP_AI = 'ai'
export const SETUP_STEP_MCP = 'mcp'
export const SETUP_STEP_TTS = 'tts'

export const SETUP_STEPS = [
  {
    id: SETUP_STEP_AI,
    path: '/setup/ai',
    label: 'AI Provider',
    shortLabel: 'AI',
  },
  {
    id: SETUP_STEP_MCP,
    path: '/setup/mcp',
    label: 'MCP Server',
    shortLabel: 'MCP',
  },
  {
    id: SETUP_STEP_TTS,
    path: '/setup/tts',
    label: 'TTS',
    shortLabel: 'TTS',
  },
]

export function getSetupStepIndex(stepId) {
  const index = SETUP_STEPS.findIndex((step) => step.id === stepId)
  return index < 0 ? 0 : index
}

export function getSetupStep(stepId) {
  return SETUP_STEPS[getSetupStepIndex(stepId)]
}

export function getAdjacentSetupPath(stepId, offset, { update = false } = {}) {
  const next = SETUP_STEPS[getSetupStepIndex(stepId) + offset]
  if (!next) return null
  return update ? `${next.path}?update=1` : next.path
}
