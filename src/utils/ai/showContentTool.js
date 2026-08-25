import { CONTENT_TYPE_IDS } from '../../constants/contentTypes'
import { normalizeContentTab } from '../contentStack'

export const SHOW_CONTENT_NAME = 'show_content'

export const SHOW_CONTENT_SCHEMA = {
  name: SHOW_CONTENT_NAME,
  description:
    "Show rich content in Elo's side panel. Use for code, JSON, markdown, images, or detailed web results. Keep spoken words short; put detail here.",
  parameters: {
    type: 'object',
    properties: {
      title: {
        type: 'string',
        description: 'Short tab title shown in the stack.',
      },
      type: {
        type: 'string',
        enum: CONTENT_TYPE_IDS,
        description: 'Content type: code, json, markdown, text, web, or image.',
      },
      body: {
        type: 'string',
        description: 'Main content. For image type, use an image URL.',
      },
      language: {
        type: 'string',
        description: 'Optional language for code blocks (javascript, python, etc.).',
      },
    },
    required: ['title', 'type', 'body'],
  },
}

export function buildGeminiShowContentTool() {
  return {
    functionDeclarations: [SHOW_CONTENT_SCHEMA],
  }
}

export function buildOpenAiShowContentTool() {
  return {
    type: 'function',
    function: SHOW_CONTENT_SCHEMA,
  }
}

export function parseShowContentArgs(rawArgs) {
  const args =
    typeof rawArgs === 'string'
      ? (() => {
          try {
            return JSON.parse(rawArgs)
          } catch {
            return {}
          }
        })()
      : rawArgs || {}

  return normalizeContentTab({
    title: args.title,
    type: args.type,
    body: args.body,
    language: args.language,
    meta: args.meta,
  })
}

export function buildShowContentToolResultContent() {
  return JSON.stringify({
    ok: true,
    message: 'Content tab opened. Continue with only the words Elo should speak aloud.',
  })
}
