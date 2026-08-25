import { createEloAiClient } from './ai'

export { sanitizeSpokenText, estimateTokens, normalizeEmotion, normalizeEmotions } from './eloText'

export async function generateEloReply({
  history,
  memory,
  userText,
  signal,
  providerId,
}) {
  const client = createEloAiClient(providerId)
  return client.generateReply({ history, memory, userText, signal })
}

export function getEloAiDisplayName(providerId) {
  return createEloAiClient(providerId).getDisplayName()
}
