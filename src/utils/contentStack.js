import { CONTENT_TYPE_IDS, getContentTypeLabel } from '../constants/contentTypes'

export const MAX_CONTENT_TABS = 12

export function createContentTabId() {
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function normalizeContentTab(raw = {}) {
  const type = CONTENT_TYPE_IDS.includes(raw.type) ? raw.type : 'text'
  const body = String(raw.body ?? '').trim()
  if (!body) return null

  const title = String(raw.title || '').trim() || getContentTypeLabel(type)

  return {
    id: raw.id || createContentTabId(),
    title,
    type,
    body,
    language: String(raw.language || '').trim(),
    meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : {},
    createdAt: raw.createdAt || Date.now(),
  }
}

export function formatWebSearchBody(webQueries = [], webSources = []) {
  const lines = []

  if (webQueries.length) {
    lines.push('Search queries')
    for (const query of webQueries) {
      lines.push(`• ${query}`)
    }
  }

  if (webSources.length) {
    if (lines.length) lines.push('')
    lines.push('Sources')
    for (const source of webSources) {
      const label = source.title || source.uri || 'Source'
      lines.push(`• ${label}`)
      if (source.uri && source.uri !== label) {
        lines.push(`  ${source.uri}`)
      }
    }
  }

  return lines.join('\n') || 'Web search was used for this reply.'
}

export function createWebSearchTab({ webQueries = [], webSources = [] } = {}) {
  if (!webQueries.length && !webSources.length) return null

  return normalizeContentTab({
    type: 'web',
    title: 'Web search',
    body: formatWebSearchBody(webQueries, webSources),
    meta: { webQueries, webSources, auto: true },
  })
}
