import { ELO_SYSTEM_PROMPT } from '../../constants/elo'
import { DEFAULT_GROQ_MODEL, isGroqCompoundModel } from '../../constants/groqModels'
import { getGroqModelId } from '../configStorage'
import {
  historyContent,
  sanitizeSpokenText,
} from '../eloText'
import { appendMcpPrompt, loadMcpToolCatalog } from '../mcp/mcpToolCatalog'
import { buildEloReplyResult, trimConversationContext } from './conversationUtils'
import {
  buildOpenAiEmotionTool,
  EXPRESS_EMOTIONS_NAME,
} from './expressEmotionsTool'
import { buildOpenAiActionTool } from './performActionTool'
import { buildOpenAiShowContentTool } from './showContentTool'
import { executeToolCalls } from './toolLoop'

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_EMOTION_MODEL = 'openai/gpt-oss-20b'

async function postGroq(apiKey, body, signal) {
  const response = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal,
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const message =
      payload.error?.message || `Groq request failed (${response.status}).`
    const error = new Error(message)
    error.status = response.status
    error.payload = payload
    throw error
  }

  return payload
}

function buildGroqMessages(history, memory, userText, systemPrompt) {
  const messages = [{ role: 'system', content: systemPrompt }]

  if (memory) {
    messages.push({
      role: 'user',
      content: `Conversation memory to keep:\n${memory}`,
    })
    messages.push({
      role: 'assistant',
      content: 'Understood. I will keep that memory in mind and stay in character as Elo.',
    })
  }

  for (const message of history) {
    messages.push({
      role: message.role === 'assistant' ? 'assistant' : 'user',
      content: historyContent(message),
    })
  }

  messages.push({ role: 'user', content: userText })
  return messages
}

function parseGroqMessage(message) {
  return {
    text: sanitizeSpokenText(message?.content || ''),
    toolCalls: message?.tool_calls || [],
    executedTools: message?.executed_tools || [],
  }
}

function collectWebQueries(executedTools = []) {
  return executedTools
    .map((tool) => tool?.search_results?.query || tool?.arguments?.query || tool?.type)
    .filter(Boolean)
}

function collectWebSources(executedTools = []) {
  const sources = []
  for (const tool of executedTools) {
    const results = tool?.search_results?.results || tool?.search_results?.sources || []
    if (Array.isArray(results)) {
      for (const result of results) {
        sources.push({
          title: result?.title || result?.name || '',
          uri: result?.url || result?.link || result?.uri || '',
        })
      }
    }
  }
  return sources.filter((source) => source.title || source.uri)
}

async function summarizeConversation({ apiKey, oldMessages, previousMemory, signal }) {
  const transcript = oldMessages
    .map((message) => {
      const speaker = message.role === 'user' ? 'User' : 'Elo'
      return `${speaker}: ${historyContent(message)}`
    })
    .join('\n')

  const payload = await postGroq(
    apiKey,
    {
      model: GROQ_EMOTION_MODEL,
      temperature: 0.2,
      max_tokens: 400,
      messages: [
        {
          role: 'user',
          content: `Compress this into a compact memory for Elo, an AI companion. Keep names, preferences, facts, promises, and unfinished threads. Max 220 words. Write plain prose, no markdown.\n\nPrevious memory:\n${previousMemory || '(none)'}\n\nTranscript:\n${transcript}`,
        },
      ],
    },
    signal,
  )

  return payload.choices?.[0]?.message?.content || previousMemory || transcript.slice(0, 1200)
}

async function extractEmotionsFromText(apiKey, text, signal) {
  const payload = await postGroq(
    apiKey,
    {
      model: GROQ_EMOTION_MODEL,
      temperature: 0.2,
      max_tokens: 128,
      messages: [
        {
          role: 'system',
          content:
            'Classify Elo\'s on-screen mood from the reply. Call express_emotions exactly once.',
        },
        { role: 'user', content: `Elo replied:\n${text}` },
      ],
      tools: [buildOpenAiEmotionTool()],
      tool_choice: {
        type: 'function',
        function: { name: EXPRESS_EMOTIONS_NAME },
      },
    },
    signal,
  )

  const message = payload.choices?.[0]?.message || {}
  if (!message.tool_calls?.length) return ['neutral']
  const executed = await executeToolCalls(message.tool_calls, signal)
  return executed.emotions || ['neutral']
}

async function resolveReply(apiKey, modelId, messages, signal, catalog) {
  const compound = isGroqCompoundModel(modelId)
  let workingMessages = [...messages]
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
    const body = {
      model: modelId,
      temperature: 0.85,
      max_tokens: 1024,
      messages: workingMessages,
    }

    if (!compound) {
      body.tools = [
        buildOpenAiEmotionTool(),
        buildOpenAiActionTool(),
        buildOpenAiShowContentTool(),
        ...(catalog?.openAiTools || []),
      ]
      body.tool_choice = 'auto'
    }

    const payload = await postGroq(apiKey, body, signal)
    const choice = payload.choices?.[0]
    const message = choice?.message || {}
    const parsed = parseGroqMessage(message)

    usage = payload.usage || usage
    if (parsed.executedTools.length) {
      usedWeb = true
      webQueries = [...new Set([...webQueries, ...collectWebQueries(parsed.executedTools)])]
      const nextSources = collectWebSources(parsed.executedTools)
      if (nextSources.length) {
        const seen = new Set(webSources.map((source) => source.uri || source.title))
        for (const source of nextSources) {
          const key = source.uri || source.title
          if (key && !seen.has(key)) {
            seen.add(key)
            webSources.push(source)
          }
        }
      }
    }

    if (parsed.toolCalls.length) {
      const executed = await executeToolCalls(parsed.toolCalls, signal)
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

      workingMessages = [
        ...workingMessages,
        message,
        ...executed.responses.map((response) => ({
          role: 'tool',
          tool_call_id: response.id,
          name: response.name,
          content: response.content,
        })),
      ]

      if (parsed.text) {
        text = parsed.text
        break
      }
      continue
    }

    if (parsed.text) {
      text = parsed.text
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

export class GroqProvider {
  static id = 'groq'

  getDisplayName() {
    return `Groq · ${getGroqModelId()}`
  }

  supportsWebSearch() {
    return isGroqCompoundModel(getGroqModelId())
  }

  async generateReply({ apiKey, history, memory, userText, signal }) {
    const modelId = getGroqModelId() || DEFAULT_GROQ_MODEL
    const trimmed = await trimConversationContext({
      apiKey,
      history,
      memory,
      signal,
      summarize: summarizeConversation,
    })

    const catalog = await loadMcpToolCatalog(signal)
    const systemPrompt = appendMcpPrompt(ELO_SYSTEM_PROMPT, catalog)
    const messages = buildGroqMessages(trimmed.history, trimmed.memory, userText, systemPrompt)
    const resolved = await resolveReply(apiKey, modelId, messages, signal, catalog)

    return buildEloReplyResult({
      trimmed,
      userText,
      resolved,
    })
  }
}
