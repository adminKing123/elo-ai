export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'

export const CUSTOM_GROQ_MODEL = 'custom'

/** Curated Groq chat models (Aug 2026). */
export const GROQ_MODEL_OPTIONS = [
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT OSS 120B',
    hint: 'Recommended · strong reasoning · tool calling',
  },
  {
    id: 'openai/gpt-oss-20b',
    label: 'GPT OSS 20B',
    hint: 'Fastest · great for quick replies',
  },
  {
    id: 'groq/compound-mini',
    label: 'Compound Mini',
    hint: 'Built-in web search · lower latency',
  },
  {
    id: 'groq/compound',
    label: 'Compound',
    hint: 'Built-in web search · multi-step tools',
  },
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B',
    hint: 'Meta Llama · tool calling',
  },
  {
    id: CUSTOM_GROQ_MODEL,
    label: 'Custom model ID',
    hint: 'Any chat model from console.groq.com/docs/models',
  },
]

const PRESET_MODEL_IDS = new Set(
  GROQ_MODEL_OPTIONS.filter((option) => option.id !== CUSTOM_GROQ_MODEL).map(
    (option) => option.id,
  ),
)

export function normalizeGroqModelId(modelId) {
  const trimmed = String(modelId || '').trim()
  return trimmed || DEFAULT_GROQ_MODEL
}

export function isPresetGroqModel(modelId) {
  return PRESET_MODEL_IDS.has(normalizeGroqModelId(modelId))
}

export function isGroqCompoundModel(modelId) {
  const normalized = normalizeGroqModelId(modelId)
  return normalized.startsWith('groq/compound')
}

export function isGroqGptOssModel(modelId) {
  return normalizeGroqModelId(modelId).includes('gpt-oss')
}

export function resolveGroqModelChoice(modelChoice, customModelId) {
  if (modelChoice === CUSTOM_GROQ_MODEL) {
    return normalizeGroqModelId(customModelId)
  }
  return normalizeGroqModelId(modelChoice)
}

export function getInitialGroqModelFormState(storedModelId) {
  const normalized = normalizeGroqModelId(storedModelId)
  if (isPresetGroqModel(normalized)) {
    return { modelChoice: normalized, customModelId: '' }
  }
  return { modelChoice: CUSTOM_GROQ_MODEL, customModelId: normalized }
}
