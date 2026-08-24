import {
  CONTEXT_TOKEN_BUDGET,
  ELO_EMOTIONS,
  ELO_SYSTEM_PROMPT,
  KEEP_RECENT_MESSAGES,
  SUMMARIZE_AFTER_MESSAGES,
} from '../constants/elo'
import { getGeminiModelId } from './configStorage'

const BRACE_TAG_RE = /\{\{[\s\S]*?\}\}/g
const EMOTION_TAG_RE = /\{\{\s*(?:emotion\s*:)?\s*([a-z]+)\s*\}\}/i

export function sanitizeSpokenText(text) {
  return String(text || '')
    .replace(BRACE_TAG_RE, ' ')
    .replace(/\{\{|\}\}/g, '')
    .replace(
      /\{\s*(?:emotion\s*:)?\s*(neutral|happy|sad|angry|surprised|sleepy|love|confused|dizzy)\s*\}/gi,
      ' ',
    )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ {2,}/g, ' ')
    .trim()
}

export function estimateTokens(text) {
  if (!text) return 0
  return Math.ceil(String(text).length / 4)
}

export function extractPartText(parts = []) {
  return parts
    .filter((part) => part?.text && !part.thought)
    .map((part) => part.text)
    .join('')
    .trim()
}

export function normalizeEmotion(value) {
  const emotion = String(value || '')
    .toLowerCase()
    .trim()
  if (emotion === 'talking') return 'happy'
  if (ELO_EMOTIONS.includes(emotion)) return emotion
  return 'neutral'
}

export function parseEloReply(raw) {
  const source = String(raw || '').trim()
  const match = source.match(EMOTION_TAG_RE)
  const emotion = normalizeEmotion(match?.[1])
  const text = sanitizeSpokenText(source)
  return {
    emotion,
    text: text || 'I am here.',
  }
}

function messageText(message) {
  return extractPartText(message?.parts)
}

function historyTokens(history) {
  return history.reduce((sum, message) => sum + estimateTokens(messageText(message)), 0)
}

function geminiUrl(apiKey) {
  const modelId = getGeminiModelId()
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`
}

async function postGemini(apiKey, body, signal) {
  const response = await fetch(geminiUrl(apiKey), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message =
      payload.error?.message || `Gemini request failed (${response.status}).`
    const error = new Error(message)
    error.status = response.status
    error.payload = payload
    throw error
  }

  return payload
}

function buildGenerateBody(contents, { withUrlContext = true, maxOutputTokens = 1024 } = {}) {
  const tools = [{ google_search: {} }]
  if (withUrlContext) tools.push({ url_context: {} })

  return {
    systemInstruction: { parts: [{ text: ELO_SYSTEM_PROMPT }] },
    contents,
    tools,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens,
      thinkingConfig: { thinkingBudget: 0 },
    },
  }
}

function unwrapCandidate(payload) {
  const candidate = payload?.candidates?.[0]
  const raw = extractPartText(candidate?.content?.parts)
  const blockReason = payload?.promptFeedback?.blockReason
  const finishReason = candidate?.finishReason

  if (!raw) {
    if (blockReason) {
      throw new Error(`Gemini blocked the prompt (${blockReason}).`)
    }
    if (finishReason && finishReason !== 'STOP') {
      throw new Error(`Gemini stopped early (${finishReason}).`)
    }
    throw new Error('Gemini returned an empty reply.')
  }

  const grounding = candidate.groundingMetadata || {}
  const webQueries = [
    ...(grounding.webSearchQueries || []),
    ...(grounding.groundingChunks || [])
      .map((chunk) => chunk?.web?.title || chunk?.web?.uri)
      .filter(Boolean),
  ]

  return {
    raw,
    usage: payload.usageMetadata || {},
    webQueries: [...new Set(webQueries)],
    usedWeb: Boolean(
      grounding.webSearchQueries?.length ||
        grounding.groundingChunks?.length ||
        grounding.searchEntryPoint,
    ),
  }
}

async function generateWithFallback(apiKey, contents, signal, maxOutputTokens = 1024) {
  const attempts = [
    { withUrlContext: true, thinking: true },
    { withUrlContext: false, thinking: true },
    { withUrlContext: false, thinking: false },
  ]

  let lastError = null

  for (const attempt of attempts) {
    try {
      const body = buildGenerateBody(contents, {
        withUrlContext: attempt.withUrlContext,
        maxOutputTokens,
      })
      if (!attempt.thinking) {
        delete body.generationConfig.thinkingConfig
      }
      const payload = await postGemini(apiKey, body, signal)
      return unwrapCandidate(payload)
    } catch (error) {
      lastError = error
      if (error.name === 'AbortError') throw error
      if (error.status && error.status !== 400) throw error
      const message = String(error.message || '').toLowerCase()
      if (message.includes('api key') || message.includes('api_key')) throw error
    }
  }

  throw lastError || new Error('Gemini request failed.')
}

export async function summarizeConversation({ apiKey, oldMessages, previousMemory, signal }) {
  const transcript = oldMessages
    .map((message) => {
      const speaker = message.role === 'user' ? 'User' : 'Elo'
      return `${speaker}: ${messageText(message)}`
    })
    .join('\n')

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Compress this into a compact memory for Elo, an AI companion. Keep names, preferences, facts, promises, and unfinished threads. Max 220 words. Write plain prose, no markdown.\n\nPrevious memory:\n${previousMemory || '(none)'}\n\nTranscript:\n${transcript}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 400,
      thinkingConfig: { thinkingBudget: 0 },
    },
  }

  try {
    const payload = await postGemini(apiKey, body, signal)
    return extractPartText(payload?.candidates?.[0]?.content?.parts) || previousMemory || ''
  } catch (error) {
    const message = String(error.message || '').toLowerCase()
    if (message.includes('thinking')) {
      delete body.generationConfig.thinkingConfig
      const payload = await postGemini(apiKey, body, signal)
      return extractPartText(payload?.candidates?.[0]?.content?.parts) || previousMemory || ''
    }
    return previousMemory || transcript.slice(0, 1200)
  }
}

export async function trimConversationContext({
  apiKey,
  history,
  memory,
  signal,
}) {
  const systemTokens = estimateTokens(ELO_SYSTEM_PROMPT) + estimateTokens(memory)
  let workingHistory = [...history]
  let nextMemory = memory || ''
  let trimmed = false

  const overBudget = () =>
    systemTokens + estimateTokens(nextMemory) + historyTokens(workingHistory) >
      CONTEXT_TOKEN_BUDGET ||
    workingHistory.length > SUMMARIZE_AFTER_MESSAGES

  if (overBudget() && workingHistory.length > KEEP_RECENT_MESSAGES) {
    const splitAt = Math.max(0, workingHistory.length - KEEP_RECENT_MESSAGES)
    const oldMessages = workingHistory.slice(0, splitAt)
    const recentMessages = workingHistory.slice(splitAt)
    nextMemory = await summarizeConversation({
      apiKey,
      oldMessages,
      previousMemory: nextMemory,
      signal,
    })
    workingHistory = recentMessages
    trimmed = true
  }

  while (
    workingHistory.length > 2 &&
    systemTokens + estimateTokens(nextMemory) + historyTokens(workingHistory) >
      CONTEXT_TOKEN_BUDGET
  ) {
    workingHistory = workingHistory.slice(2)
    trimmed = true
  }

  return {
    history: workingHistory,
    memory: nextMemory,
    trimmed,
    tokenEstimate:
      estimateTokens(ELO_SYSTEM_PROMPT) +
      estimateTokens(nextMemory) +
      historyTokens(workingHistory),
  }
}

export function buildContents(history, memory, userText) {
  const contents = []

  if (memory) {
    contents.push({
      role: 'user',
      parts: [{ text: `Conversation memory to keep:\n${memory}` }],
    })
    contents.push({
      role: 'model',
      parts: [
        { text: 'Understood. I will keep that memory in mind and stay in character as Elo.' },
      ],
    })
  }

  contents.push(...history)
  contents.push({
    role: 'user',
    parts: [{ text: userText }],
  })

  return contents
}

export async function generateEloReply({
  apiKey,
  history,
  memory,
  userText,
  signal,
}) {
  const trimmed = await trimConversationContext({
    apiKey,
    history,
    memory,
    signal,
  })

  const contents = buildContents(trimmed.history, trimmed.memory, userText)
  const result = await generateWithFallback(apiKey, contents, signal)
  const parsed = parseEloReply(result.raw)

  const userMessage = { role: 'user', parts: [{ text: userText }] }
  const modelMessage = { role: 'model', parts: [{ text: parsed.text }] }

  return {
    emotion: parsed.emotion,
    text: parsed.text,
    raw: result.raw,
    usage: result.usage,
    webQueries: result.webQueries,
    usedWeb: result.usedWeb,
    memory: trimmed.memory,
    history: [...trimmed.history, userMessage, modelMessage],
    trimmed: trimmed.trimmed,
    tokenEstimate:
      trimmed.tokenEstimate + estimateTokens(userText) + estimateTokens(parsed.text),
  }
}
