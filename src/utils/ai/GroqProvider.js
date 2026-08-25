import { ELO_SYSTEM_PROMPT } from '../../constants/elo'
import { DEFAULT_GROQ_MODEL, isGroqCompoundModel } from '../../constants/groqModels'
import { getGroqModelId } from '../configStorage'
import {
  historyContent,
  normalizeEmotions,
  sanitizeSpokenText,
} from '../eloText'
import { buildEloReplyResult, trimConversationContext } from './conversationUtils'
import {
  buildEmotionToolResultContent,
  buildOpenAiEmotionTool,
  EXPRESS_EMOTIONS_NAME,
  parseEmotionToolArgs,
} from './expressEmotionsTool'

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

function buildGroqMessages(history, memory, userText) {
  const messages = [{ role: 'system', content: ELO_SYSTEM_PROMPT }]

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
  let emotions = ['neutral']
  let emotionToolCalled = false
  const toolCalls = message?.tool_calls || []

  for (const call of toolCalls) {
    if (call?.function?.name === EXPRESS_EMOTIONS_NAME) {
      emotionToolCalled = true
      emotions = normalizeEmotions(parseEmotionToolArgs(call.function.arguments))
    }
  }

  return {
    text: sanitizeSpokenText(message?.content || ''),
    emotions,
    toolCalls,
    emotionToolCalled,
    executedTools: message?.executed_tools || [],
  }
}

function collectWebQueries(executedTools = []) {
  return executedTools
    .map((tool) => tool?.search_results?.query || tool?.arguments?.query || tool?.type)
    .filter(Boolean)
}

function buildGroqToolResponses(toolCalls = []) {
  return toolCalls
    .filter((call) => call?.function?.name === EXPRESS_EMOTIONS_NAME)
    .map((call) => ({
      role: 'tool',
      tool_call_id: call.id,
      name: call.function.name,
      content: buildEmotionToolResultContent(),
    }))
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

  const parsed = parseGroqMessage(payload.choices?.[0]?.message)
  return parsed.emotionToolCalled ? parsed.emotions : ['neutral']
}

async function resolveReply(apiKey, modelId, messages, signal) {
  const compound = isGroqCompoundModel(modelId)
  let workingMessages = [...messages]
  let emotions = ['neutral']
  let text = ''
  let usage = {}
  let webQueries = []
  let usedWeb = false
  let emotionToolCalled = false

  for (let step = 0; step < 3; step += 1) {
    const body = {
      model: modelId,
      temperature: 0.85,
      max_tokens: 1024,
      messages: workingMessages,
    }

    if (!compound) {
      body.tools = [buildOpenAiEmotionTool()]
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
    }

    if (parsed.emotionToolCalled) {
      emotionToolCalled = true
      emotions = parsed.emotions
    }

    const emotionToolCalls = parsed.toolCalls.filter(
      (call) => call?.function?.name === EXPRESS_EMOTIONS_NAME,
    )

    if (parsed.text) {
      text = parsed.text
      if (!emotionToolCalls.length) {
        break
      }
    }

    if (!compound && emotionToolCalls.length) {
      workingMessages = [
        ...workingMessages,
        message,
        ...buildGroqToolResponses(emotionToolCalls),
      ]
      if (parsed.text) break
      continue
    }

    if (parsed.text) break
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

    const messages = buildGroqMessages(trimmed.history, trimmed.memory, userText)
    const resolved = await resolveReply(apiKey, modelId, messages, signal)

    return buildEloReplyResult({
      trimmed,
      userText,
      resolved,
    })
  }
}
