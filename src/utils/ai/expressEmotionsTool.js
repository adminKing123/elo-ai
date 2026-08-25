import { ELO_EMOTIONS } from '../../constants/elo'

export const EXPRESS_EMOTIONS_NAME = 'express_emotions'

export const EXPRESS_EMOTIONS_SCHEMA = {
  name: EXPRESS_EMOTIONS_NAME,
  description:
    "Set Elo's on-screen facial expression(s) for this reply. Call once per reply.",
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

export function buildGeminiEmotionTool() {
  return {
    functionDeclarations: [EXPRESS_EMOTIONS_SCHEMA],
  }
}

export function buildOpenAiEmotionTool() {
  return {
    type: 'function',
    function: EXPRESS_EMOTIONS_SCHEMA,
  }
}

export function parseEmotionToolArgs(rawArgs) {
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

  const rawEmotions = args.emotions ?? (args.emotion != null ? [args.emotion] : [])
  return rawEmotions
}

export function buildEmotionToolResultContent() {
  return JSON.stringify({
    ok: true,
    message: 'Expression applied. Reply with only the words Elo should speak aloud.',
  })
}
