import { ELO_EMOTIONS } from '../constants/elo'

export function sanitizeSpokenText(text) {
  return String(text || '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ {2,}/g, ' ')
    .trim()
}

export function estimateTokens(text) {
  if (!text) return 0
  return Math.ceil(String(text).length / 4)
}

export function normalizeEmotion(value) {
  const emotion = String(value || '')
    .toLowerCase()
    .trim()
  if (emotion === 'talking') return 'happy'
  if (ELO_EMOTIONS.includes(emotion)) return emotion
  return 'neutral'
}

export function normalizeEmotions(value) {
  const list = Array.isArray(value) ? value : value ? [value] : []
  const normalized = list.map(normalizeEmotion).filter(Boolean)
  if (!normalized.length) return ['neutral']
  return [...new Set(normalized)]
}

export function historyContent(message) {
  if (typeof message?.content === 'string') return message.content
  return String(message?.parts?.find((part) => part?.text)?.text || '')
}
