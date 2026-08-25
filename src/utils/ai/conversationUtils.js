import {
  CONTEXT_TOKEN_BUDGET,
  ELO_SYSTEM_PROMPT,
  KEEP_RECENT_MESSAGES,
  SUMMARIZE_AFTER_MESSAGES,
} from '../../constants/elo'
import { estimateTokens, historyContent } from '../eloText'

export function historyTokens(history) {
  return history.reduce((sum, message) => sum + estimateTokens(historyContent(message)), 0)
}

export function buildNeutralContents(history, memory, userText) {
  const contents = []

  if (memory) {
    contents.push({
      role: 'user',
      content: `Conversation memory to keep:\n${memory}`,
    })
    contents.push({
      role: 'assistant',
      content: 'Understood. I will keep that memory in mind and stay in character as Elo.',
    })
  }

  contents.push(...history)
  contents.push({
    role: 'user',
    content: userText,
  })

  return contents
}

export function trimHistoryByTokenBudget({
  history,
  memory,
  tokenEstimate,
}) {
  const systemTokens = estimateTokens(ELO_SYSTEM_PROMPT) + estimateTokens(memory)
  let workingHistory = [...history]
  let trimmed = false

  while (
    workingHistory.length > 2 &&
    systemTokens + estimateTokens(memory) + historyTokens(workingHistory) > CONTEXT_TOKEN_BUDGET
  ) {
    workingHistory = workingHistory.slice(2)
    trimmed = true
  }

  return {
    history: workingHistory,
    trimmed: trimmed || tokenEstimate > CONTEXT_TOKEN_BUDGET,
    tokenEstimate:
      systemTokens + estimateTokens(memory) + historyTokens(workingHistory),
  }
}

export async function trimConversationContext({
  apiKey,
  history,
  memory,
  signal,
  summarize,
}) {
  let workingHistory = [...history]
  let nextMemory = memory || ''
  let trimmed = false

  const overBudget = () =>
    estimateTokens(ELO_SYSTEM_PROMPT) +
      estimateTokens(nextMemory) +
      historyTokens(workingHistory) >
      CONTEXT_TOKEN_BUDGET || workingHistory.length > SUMMARIZE_AFTER_MESSAGES

  if (overBudget() && workingHistory.length > KEEP_RECENT_MESSAGES) {
    const splitAt = Math.max(0, workingHistory.length - KEEP_RECENT_MESSAGES)
    const oldMessages = workingHistory.slice(0, splitAt)
    const recentMessages = workingHistory.slice(splitAt)
    nextMemory = await summarize({
      apiKey,
      oldMessages,
      previousMemory: nextMemory,
      signal,
    })
    workingHistory = recentMessages
    trimmed = true
  }

  const budgetResult = trimHistoryByTokenBudget({
    history: workingHistory,
    memory: nextMemory,
    tokenEstimate:
      estimateTokens(ELO_SYSTEM_PROMPT) +
      estimateTokens(nextMemory) +
      historyTokens(workingHistory),
  })

  return {
    history: budgetResult.history,
    memory: nextMemory,
    trimmed: trimmed || budgetResult.trimmed,
    tokenEstimate: budgetResult.tokenEstimate,
  }
}

export function buildEloReplyResult({
  trimmed,
  userText,
  resolved,
}) {
  const userMessage = { role: 'user', content: userText }
  const assistantMessage = { role: 'assistant', content: resolved.text }

  return {
    emotions: resolved.emotions,
    text: resolved.text,
    usage: resolved.usage,
    webQueries: resolved.webQueries,
    webSources: resolved.webSources || [],
    usedWeb: resolved.usedWeb,
    usedMcp: resolved.usedMcp,
    mcpToolsUsed: resolved.mcpToolsUsed || [],
    contentTabs: resolved.contentTabs || [],
    mascotActions: resolved.mascotActions || [],
    memory: trimmed.memory,
    history: [...trimmed.history, userMessage, assistantMessage],
    trimmed: trimmed.trimmed,
    tokenEstimate:
      trimmed.tokenEstimate +
      estimateTokens(userText) +
      estimateTokens(resolved.text),
  }
}
