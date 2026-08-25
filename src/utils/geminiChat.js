import {
  CONTEXT_TOKEN_BUDGET,
  ELO_EMOTIONS,
  ELO_SYSTEM_PROMPT,
  KEEP_RECENT_MESSAGES,
  SUMMARIZE_AFTER_MESSAGES,
} from '../constants/elo'
import { getGeminiModelId } from './configStorage'

const EXPRESS_EMOTIONS_DECL = {
  name: 'express_emotions',
  description:
    'Set Elo\'s on-screen facial expression(s) for this reply. Call once per reply.',
  parameters: {
    type: 'object',
    properties: {
      emotions: {
        type: 'array',
        items: {
          type: 'string',
          enum: ELO_EMOTIONS,
        },
        description:
          'One or more emotions to show, in speaking order if the mood shifts during the reply.',
      },
    },
    required: ['emotions'],
  },
}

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

export function normalizeEmotions(value) {
  const list = Array.isArray(value) ? value : value ? [value] : []
  const normalized = list.map(normalizeEmotion).filter(Boolean)
  if (!normalized.length) return ['neutral']
  return [...new Set(normalized)]
}

export function parseCandidateParts(parts = []) {
  let text = ''
  let functionCall = null

  for (const part of parts) {
    if (part?.text && !part.thought) text += part.text
    if (part?.functionCall?.name === 'express_emotions') {
      functionCall = part.functionCall
    }
  }

  const args = functionCall?.args || {}
  const rawEmotions = args.emotions ?? (args.emotion != null ? [args.emotion] : [])
  const emotions = functionCall ? normalizeEmotions(rawEmotions) : ['neutral']

  return {
    text: sanitizeSpokenText(text),
    emotions,
    functionCall,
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
  const tools = [
    { google_search: {} },
    {
      functionDeclarations: [EXPRESS_EMOTIONS_DECL],
    },
  ]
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
  const parts = candidate?.content?.parts || []
  const parsed = parseCandidateParts(parts)
  const blockReason = payload?.promptFeedback?.blockReason
  const finishReason = candidate?.finishReason

  if (!parsed.text && !parsed.functionCall) {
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
    parts,
    parsed,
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

function buildEmotionFollowUpContents(contents, functionCall) {
  return [
    ...contents,
    {
      role: 'model',
      parts: [{ functionCall }],
    },
    {
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: 'express_emotions',
            response: {
              ok: true,
              message: 'Expression applied. Reply with only the words Elo should speak aloud.',
            },
          },
        },
      ],
    },
  ]
}

async function resolveEloReply(apiKey, contents, signal) {
  let workingContents = contents
  let emotions = ['neutral']
  let text = ''
  let usage = {}
  let webQueries = []
  let usedWeb = false

  for (let step = 0; step < 3; step += 1) {
    const result = await generateWithFallback(apiKey, workingContents, signal)
    usage = result.usage
    webQueries = [...new Set([...webQueries, ...result.webQueries])]
    usedWeb = usedWeb || result.usedWeb

    if (result.parsed.emotions.length) {
      emotions = result.parsed.emotions
    }

    if (result.parsed.text) {
      text = result.parsed.text
      break
    }

    if (result.parsed.functionCall) {
      workingContents = buildEmotionFollowUpContents(
        workingContents,
        result.parsed.functionCall,
      )
      continue
    }

    break
  }

  return {
    emotions,
    text: text || 'I am here.',
    usage,
    webQueries,
    usedWeb,
  }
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
  const resolved = await resolveEloReply(apiKey, contents, signal)

  const userMessage = { role: 'user', parts: [{ text: userText }] }
  const modelMessage = { role: 'model', parts: [{ text: resolved.text }] }

  return {
    emotions: resolved.emotions,
    text: resolved.text,
    usage: resolved.usage,
    webQueries: resolved.webQueries,
    usedWeb: resolved.usedWeb,
    memory: trimmed.memory,
    history: [...trimmed.history, userMessage, modelMessage],
    trimmed: trimmed.trimmed,
    tokenEstimate:
      trimmed.tokenEstimate + estimateTokens(userText) + estimateTokens(resolved.text),
  }
}
