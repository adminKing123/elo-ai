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

  const raw = args.actions ?? (args.action != null ? [args.action] : [])
  const list = Array.isArray(raw) ? raw : [raw]
  return list
    .map((value) => String(value || '').trim().toLowerCase())
    .filter((value) => ACTION_SET.has(value))
}

export function buildActionToolResultContent(actions) {
  return JSON.stringify({
    ok: true,
    actions,
    message: 'Action queued on Elo. Continue with only the words Elo should speak aloud.',
  })
}
