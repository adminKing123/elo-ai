export const AI_PROVIDER_GEMINI = 'gemini'
export const AI_PROVIDER_GROQ = 'groq'
export const DEFAULT_AI_PROVIDER = AI_PROVIDER_GEMINI

export const AI_PROVIDER_OPTIONS = [
  {
    id: AI_PROVIDER_GEMINI,
    label: 'Gemini',
    hint: 'Google Gemini with built-in web search',
  },
  {
    id: AI_PROVIDER_GROQ,
    label: 'Groq',
    hint: 'Groq ultra-fast inference (Compound models include web search)',
  },
]

export function normalizeAiProviderId(providerId) {
  const value = String(providerId || '').trim().toLowerCase()
  if (value === AI_PROVIDER_GROQ) return AI_PROVIDER_GROQ
  return AI_PROVIDER_GEMINI
}
