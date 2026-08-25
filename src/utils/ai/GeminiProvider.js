import {
  CONTEXT_TOKEN_BUDGET,
  ELO_SYSTEM_PROMPT,
} from '../../constants/elo'
import { getGeminiModelId } from '../configStorage'
import {
  estimateTokens,
  historyContent,
  normalizeEmotions,
  sanitizeSpokenText,
} from '../eloText'
import {
  buildEloReplyResult,
  trimConversationContext,
} from './conversationUtils'
import {
  buildGeminiEmotionTool,
  EXPRESS_EMOTIONS_NAME,
  parseEmotionToolArgs,
} from './expressEmotionsTool'

function extractPartText(parts = []) {
  return parts
    .filter((part) => part?.text && !part.thought)
    .map((part) => part.text)
    .join('')
    .trim()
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

function buildGeminiContents(history, memory, userText) {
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

  for (const message of history) {
    contents.push({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: historyContent(message) }],
    })
  }

  contents.push({
    role: 'user',
    parts: [{ text: userText }],
  })

  return contents
}

function parseGeminiParts(parts = []) {
  let text = ''
  let functionCall = null

  for (const part of parts) {
    if (part?.text && !part.thought) text += part.text
    if (part?.functionCall?.name === EXPRESS_EMOTIONS_NAME) {
      functionCall = part.functionCall
    }
  }

  const emotions = functionCall
    ? normalizeEmotions(parseEmotionToolArgs(functionCall.args))
    : ['neutral']

  return {
    text: sanitizeSpokenText(text),
    emotions,
    functionCall,
    emotionToolCalled: Boolean(functionCall),
  }
}

function unwrapCandidate(payload) {
  const candidate = payload?.candidates?.[0]
  const parts = candidate?.content?.parts || []
  const parsed = parseGeminiParts(parts)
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

async function generateWithFallback(apiKey, geminiContents, signal, maxOutputTokens = 1024) {
  const attempts = [
    { withUrlContext: true, thinking: true },
    { withUrlContext: false, thinking: true },
    { withUrlContext: false, thinking: false },
  ]

  let lastError = null

  for (const attempt of attempts) {
    try {
      const body = {
        systemInstruction: { parts: [{ text: ELO_SYSTEM_PROMPT }] },
        contents: geminiContents,
        tools: [{ google_search: {} }, buildGeminiEmotionTool()],
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens,
          thinkingConfig: attempt.thinking ? { thinkingBudget: 0 } : undefined,
        },
      }
      if (attempt.withUrlContext) {
        body.tools.push({ url_context: {} })
      }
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

function buildEmotionFollowUpContents(geminiContents, functionCall) {
  return [
    ...geminiContents,
    {
      role: 'model',
      parts: [{ functionCall }],
    },
    {
      role: 'user',
      parts: [
        {
          functionResponse: {
            name: EXPRESS_EMOTIONS_NAME,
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

async function extractEmotionsFromText(apiKey, text, signal) {
  const body = {
    systemInstruction: {
      parts: [
        {
          text: 'Classify Elo\'s on-screen mood from the reply. Call express_emotions exactly once.',
        },
      ],
    },
    contents: [{ role: 'user', parts: [{ text: `Elo replied:\n${text}` }] }],
    tools: [buildGeminiEmotionTool()],
    toolConfig: {
      functionCallingConfig: {
        mode: 'ANY',
        allowedFunctionNames: [EXPRESS_EMOTIONS_NAME],
      },
    },
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 128,
    },
  }

  const payload = await postGemini(apiKey, body, signal)
  const parts = payload?.candidates?.[0]?.content?.parts || []
  const parsed = parseGeminiParts(parts)
  return parsed.emotionToolCalled ? parsed.emotions : ['neutral']
}

async function resolveReply(apiKey, geminiContents, signal) {
  let workingContents = geminiContents
  let emotions = ['neutral']
  let text = ''
  let usage = {}
  let webQueries = []
  let usedWeb = false
  let emotionToolCalled = false

  for (let step = 0; step < 3; step += 1) {
    const result = await generateWithFallback(apiKey, workingContents, signal)
    usage = result.usage
    webQueries = [...new Set([...webQueries, ...result.webQueries])]
    usedWeb = usedWeb || result.usedWeb

    if (result.parsed.emotionToolCalled) {
      emotionToolCalled = true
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

  if (text && !emotionToolCalled) {
    emotions = await extractEmotionsFromText(apiKey, text, signal)
  }

  return {
    emotions,
    text: text || 'I am here.',
    usage,
    webQueries,
    usedWeb,
  }
}

async function summarizeConversation({ apiKey, oldMessages, previousMemory, signal }) {
  const transcript = oldMessages
    .map((message) => {
      const speaker = message.role === 'user' ? 'User' : 'Elo'
      return `${speaker}: ${historyContent(message)}`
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

export class GeminiProvider {
  static id = 'gemini'

  getDisplayName() {
    return `Gemini · ${getGeminiModelId()}`
  }

  supportsWebSearch() {
    return true
  }

  async generateReply({ apiKey, history, memory, userText, signal }) {
    const trimmed = await trimConversationContext({
      apiKey,
      history,
      memory,
      signal,
      summarize: summarizeConversation,
    })

    const contents = buildGeminiContents(trimmed.history, trimmed.memory, userText)
    const resolved = await resolveReply(apiKey, contents, signal)

    return buildEloReplyResult({
      trimmed,
      userText,
      resolved,
    })
  }
}

export function getGeminiContextBudget() {
  return CONTEXT_TOKEN_BUDGET
}

export function getGeminiSystemPromptTokens() {
  return estimateTokens(ELO_SYSTEM_PROMPT)
}
