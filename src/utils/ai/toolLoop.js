import { EXPRESS_EMOTIONS_NAME, buildEmotionToolResultContent, parseEmotionToolArgs } from './expressEmotionsTool'
import { executeMcpTool, isMcpToolName } from '../mcp/mcpToolCatalog'
import { normalizeEmotions } from '../eloText'

export async function executeToolCalls(calls, signal) {
  const mcpUsed = []
  let emotions = null
  let emotionToolCalled = false

  const responses = []

  for (const call of calls) {
    const name = call.name || call.function?.name
    const rawArgs = call.args ?? call.function?.arguments

    if (name === EXPRESS_EMOTIONS_NAME) {
      emotionToolCalled = true
      emotions = normalizeEmotions(parseEmotionToolArgs(rawArgs))
      responses.push({
        name,
        id: call.id,
        content: buildEmotionToolResultContent(),
      })
      continue
    }

    if (isMcpToolName(name)) {
      try {
        const result = await executeMcpTool(name, rawArgs, signal)
        mcpUsed.push(name)
        responses.push({
          name,
          id: call.id,
          content: JSON.stringify(result),
        })
      } catch (error) {
        responses.push({
          name,
          id: call.id,
          content: JSON.stringify({ ok: false, error: error.message || 'MCP tool failed.' }),
        })
      }
    }
  }

  return {
    responses,
    emotions,
    emotionToolCalled,
    mcpUsed,
  }
}

export function collectGeminiFunctionCalls(parts = []) {
  const calls = []
  let text = ''

  for (const part of parts) {
    if (part?.text && !part.thought) text += part.text
    if (part?.functionCall?.name) {
      calls.push(part.functionCall)
    }
  }

  return { calls, text }
}
