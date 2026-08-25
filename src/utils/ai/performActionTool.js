import { MASCOT_ACTIONS } from '../../constants/elo'

export const PERFORM_ACTION_NAME = 'perform_action'

const ACTION_SET = new Set(MASCOT_ACTIONS)

export const PERFORM_ACTION_SCHEMA = {
  name: PERFORM_ACTION_NAME,
  description:
    "Play Elo's on-screen body action(s). Use when it fits the moment: wink, scan, glitch, dance, shower, poke, or reset. Call at most once per reply.",
  parameters: {
    type: 'object',
    properties: {
      actions: {
        type: 'array',
        items: {
          type: 'string',
          enum: MASCOT_ACTIONS,
        },
        description:
          'One or more actions to play in order. wink, scan, glitch, dance, shower, poke, reset.',
      },
    },
    required: ['actions'],
  },
}

export function buildGeminiActionTool() {
  return {
    functionDeclarations: [PERFORM_ACTION_SCHEMA],
  }
}

export function buildOpenAiActionTool() {
  return {
    type: 'function',
    function: PERFORM_ACTION_SCHEMA,
  }
}

function flattenActionValues(raw) {
  if (raw == null || raw === '') return []
  if (Array.isArray(raw)) return raw.flatMap(flattenActionValues)
  const text = String(raw).trim()
  if (!text) return []
  if (/[,|/]/.test(text)) return text.split(/[,|/]+/).flatMap(flattenActionValues)
  return [text]
}

export function parseActionToolArgs(rawArgs) {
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

  return flattenActionValues(args.actions ?? args.action)
    .map((value) => String(value || '').trim().toLowerCase())
    .filter((value) => ACTION_SET.has(value))
}

export function buildActionToolResultContent(actions) {
  if (!actions.length) {
    return JSON.stringify({
      ok: false,
      actions: [],
      error: `No valid actions. Use only: ${MASCOT_ACTIONS.join(', ')}.`,
    })
  }
  return JSON.stringify({
    ok: true,
    actions,
    message: 'Action queued on Elo. Continue with only the words Elo should speak aloud.',
  })
}
