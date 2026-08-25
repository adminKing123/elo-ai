import {
  CONTEXT_TOKEN_BUDGET,
  ELO_SYSTEM_PROMPT,
} from '../../constants/elo'
import { getGeminiModelId } from '../configStorage'
import {
  estimateTokens,
  historyContent,
  sanitizeSpokenText,
} from '../eloText'
import { appendMcpPrompt, loadMcpToolCatalog } from '../mcp/mcpToolCatalog'
import {
  buildEloReplyResult,
  trimConversationContext,
} from './conversationUtils'
import {
  buildGeminiEmotionTool,
  EXPRESS_EMOTIONS_NAME,
} from './expressEmotionsTool'
import {
  buildGeminiActionTool,
} from './performActionTool'
import {
  buildGeminiShowContentTool,
} from './showContentTool'
import { collectGeminiFunctionCalls, executeToolCalls, normalizeToolName } from './toolLoop'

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

function buildGeminiToolBundle(catalog) {
  const emotionDecls = buildGeminiEmotionTool().functionDeclarations || []
  const actionDecls = buildGeminiActionTool().functionDeclarations || []
  const showContentDecls = buildGeminiShowContentTool().functionDeclarations || []
  return {
    functionDeclarations: [
      ...emotionDecls,
      ...actionDecls,
      ...showContentDecls,
      ...(catalog?.geminiDeclarations || []),
    ],
  }
}

function parseGeminiParts(parts = []) {
  const { calls, text } = collectGeminiFunctionCalls(parts)
  const emotionCall = calls.find(
    (call) => normalizeToolName(call.name) === EXPRESS_EMOTIONS_NAME,
  )

  return {
    text: sanitizeSpokenText(text),
    functionCalls: calls,
    emotionToolCalled: Boolean(emotionCall),
  }
}

function parseToolResponsePayload(content) {
  if (content && typeof content === 'object') return content
  if (typeof content !== 'string') return { result: content }
  try {
    return JSON.parse(content)
  } catch {
    return { result: content }
  }
}

function unwrapCandidate(payload) {
  const candidate = payload?.candidates?.[0]
  const modelContent = candidate?.content || { role: 'model', parts: [] }
  const parts = modelContent.parts || []
  const parsed = parseGeminiParts(parts)
  const blockReason = payload?.promptFeedback?.blockReason
  const finishReason = candidate?.finishReason

  if (!parsed.text && !parsed.functionCalls.length) {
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
  const webSources = (grounding.groundingChunks || [])
    .map((chunk) => ({
      title: chunk?.web?.title || '',
      uri: chunk?.web?.uri || '',
    }))
    .filter((source) => source.title || source.uri)

  return {
    parsed,
    modelContent,
    usage: payload.usageMetadata || {},
    webQueries: [...new Set(webQueries)],
    webSources,
    usedWeb: Boolean(
      grounding.webSearchQueries?.length ||
        grounding.groundingChunks?.length ||
        grounding.searchEntryPoint,
    ),
  }
}

async function generateWithFallback(
  apiKey,
  geminiContents,
  signal,
  { catalog, systemPrompt, maxOutputTokens = 1024 } = {},
) {
  const attempts = [
    { withSearch: true, withUrlContext: true, thinking: true, combineTools: true },
    { withSearch: true, withUrlContext: false, thinking: true, combineTools: true },
    { withSearch: true, withUrlContext: false, thinking: true, combineTools: false },
    { withSearch: false, withUrlContext: false, thinking: true, combineTools: false },
    { withSearch: false, withUrlContext: false, thinking: false, combineTools: false },
  ]

  let lastError = null

  for (const attempt of attempts) {
    try {
      const tools = [buildGeminiToolBundle(catalog)]
      if (attempt.withSearch) tools.unshift({ googleSearch: {} })
      if (attempt.withUrlContext) tools.push({ urlContext: {} })

      const body = {
        systemInstruction: { parts: [{ text: systemPrompt || ELO_SYSTEM_PROMPT }] },
        contents: geminiContents,
        tools,
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens,
          thinkingConfig: attempt.thinking ? { thinkingBudget: 0 } : undefined,
        },
      }
      if (attempt.combineTools) {
        body.toolConfig = {
          includeServerSideToolInvocations: true,
        }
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

function buildToolFollowUpContents(geminiContents, modelContent, functionCalls, toolResponses) {
  const parts = toolResponses.map((response, index) => {
    const call =
      functionCalls.find((item) => item.id && item.id === response.id) ||
      functionCalls.find((item) => item.name === response.name) ||
      functionCalls[index]
    const functionResponse = {
      name: response.name,
      response: parseToolResponsePayload(response.content),
    }
    const callId = call?.id || response.id
    if (callId) functionResponse.id = callId
    return { functionResponse }
  })

  const modelTurn =
    Array.isArray(modelContent?.parts) && modelContent.parts.length
      ? { role: modelContent.role || 'model', parts: modelContent.parts }
      : {
          role: 'model',
          parts: (functionCalls || []).map((functionCall) => ({ functionCall })),
        }

  return [
    ...geminiContents,
    modelTurn,
    {
      role: 'user',
      parts,
    },
  ]
}

async function extractEmotionsFromText(apiKey, text, signal) {
  try {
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
    const { calls } = collectGeminiFunctionCalls(parts)
    const emotionCall = calls.find(
      (call) => normalizeToolName(call.name) === EXPRESS_EMOTIONS_NAME,
    )
    if (!emotionCall) return ['neutral']
    const executed = await executeToolCalls([emotionCall], signal)
    return executed.emotions || ['neutral']
  } catch (error) {
    if (error.name === 'AbortError') throw error
    return ['neutral']
  }
}

async function resolveReply(apiKey, geminiContents, signal) {
  const catalog = await loadMcpToolCatalog(signal)
  const systemPrompt = appendMcpPrompt(ELO_SYSTEM_PROMPT, catalog)
  let workingContents = geminiContents
  let emotions = ['neutral']
  let text = ''
  let usage = {}
  let webQueries = []
  let webSources = []
  let usedWeb = false
  let emotionToolCalled = false
  const mcpToolsUsed = []
  const contentTabs = []
  const mascotActions = []

  for (let step = 0; step < 8; step += 1) {
    const result = await generateWithFallback(apiKey, workingContents, signal, {
      catalog,
      systemPrompt,
    })
    usage = result.usage
    webQueries = [...new Set([...webQueries, ...result.webQueries])]
    if (result.webSources?.length) {
      const seen = new Set(webSources.map((source) => source.uri || source.title))
      for (const source of result.webSources) {
        const key = source.uri || source.title
        if (key && !seen.has(key)) {
          seen.add(key)
          webSources.push(source)
        }
      }
    }
    usedWeb = usedWeb || result.usedWeb

    const { functionCalls } = result.parsed

    if (functionCalls.length) {
      const executed = await executeToolCalls(functionCalls, signal)
      if (executed.emotionToolCalled) {
        emotionToolCalled = true
        emotions = executed.emotions || emotions
      }
      if (executed.mcpUsed.length) {
        mcpToolsUsed.push(...executed.mcpUsed)
      }
      if (executed.contentItems?.length) {
        contentTabs.push(...executed.contentItems)
      }
      if (executed.mascotActions?.length) {
        mascotActions.push(...executed.mascotActions)
      }

      workingContents = buildToolFollowUpContents(
        workingContents,
        result.modelContent,
        functionCalls,
        executed.responses,
      )

      if (result.parsed.text && !executed.mcpUsed.length) {
        text = result.parsed.text
        break
      }
      continue
    }

    if (result.parsed.text) {
      text = result.parsed.text
      break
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
    webSources,
    usedWeb,
    usedMcp: mcpToolsUsed.length > 0,
    mcpToolsUsed: [...new Set(mcpToolsUsed)],
    contentTabs,
    mascotActions,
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
