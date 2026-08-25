export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash'

export const CUSTOM_GEMINI_MODEL = 'custom'

/** Curated text models that support generateContent (Aug 2026). */
export const GEMINI_MODEL_OPTIONS = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    hint: 'Recommended · fast · great price-performance',
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    hint: "Recommended · fast · great price-performance",
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    hint: 'Strongest reasoning and complex tasks',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite',
    hint: 'Fastest and most budget-friendly 2.5',
  },
  {
    id: 'gemini-2.0-flash',
    label: 'Gemini 2.0 Flash',
    hint: 'Stable multimodal 2.0 workhorse',
  },
  {
    id: 'gemini-2.0-flash-lite',
    label: 'Gemini 2.0 Flash-Lite',
    hint: 'Lightweight stable 2.0',
  },
  {
    id: 'gemini-flash-latest',
    label: 'Gemini Flash (latest)',
    hint: 'Always points to the newest Flash',
  },
  {
    id: 'gemini-flash-lite-latest',
    label: 'Gemini Flash-Lite (latest)',
    hint: 'Always points to the newest Flash-Lite',
  },
  {
    id: 'gemini-pro-latest',
    label: 'Gemini Pro (latest)',
    hint: 'Always points to the newest Pro',
  },
  {
    id: CUSTOM_GEMINI_MODEL,
    label: 'Custom model ID',
    hint: 'Any generateContent model from Google AI Studio',
  },
]

const PRESET_MODEL_IDS = new Set(
  GEMINI_MODEL_OPTIONS.filter((option) => option.id !== CUSTOM_GEMINI_MODEL).map(
    (option) => option.id,
  ),
)

export function normalizeGeminiModelId(modelId) {
  const trimmed = String(modelId || '')
    .trim()
    .replace(/^models\//, '')
  return trimmed || DEFAULT_GEMINI_MODEL
}

export function isPresetGeminiModel(modelId) {
  return PRESET_MODEL_IDS.has(normalizeGeminiModelId(modelId))
}

export function resolveGeminiModelChoice(modelChoice, customModelId) {
  if (modelChoice === CUSTOM_GEMINI_MODEL) {
    return normalizeGeminiModelId(customModelId)
  }
  return normalizeGeminiModelId(modelChoice)
}

export function getInitialGeminiModelFormState(storedModelId) {
  const normalized = normalizeGeminiModelId(storedModelId)
  if (isPresetGeminiModel(normalized)) {
    return { modelChoice: normalized, customModelId: '' }
  }
  return { modelChoice: CUSTOM_GEMINI_MODEL, customModelId: normalized }
}
