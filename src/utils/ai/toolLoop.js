import { EXPRESS_EMOTIONS_NAME, buildEmotionToolResultContent, parseEmotionToolArgs } from './expressEmotionsTool'
import { SHOW_CONTENT_NAME, buildShowContentToolResultContent, parseShowContentArgs } from './showContentTool'
import { executeMcpTool, isMcpToolName } from '../mcp/mcpToolCatalog'
import { normalizeEmotions } from '../eloText'

export async function executeToolCalls(calls, signal) {
  const mcpUsed = []
  const contentItems = []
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

    if (name === SHOW_CONTENT_NAME) {
      const contentTab = parseShowContentArgs(rawArgs)
      if (contentTab) contentItems.push(contentTab)
      responses.push({
        name,
        id: call.id,
        content: buildShowContentToolResultContent(),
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
    contentItems,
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
