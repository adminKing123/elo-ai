export const CONTENT_TYPES = {
  code: { id: 'code', label: 'Code' },
  json: { id: 'json', label: 'JSON' },
  markdown: { id: 'markdown', label: 'Markdown' },
  text: { id: 'text', label: 'Text' },
  web: { id: 'web', label: 'Web' },
  image: { id: 'image', label: 'Image' },
}

export const CONTENT_TYPE_IDS = Object.keys(CONTENT_TYPES)

export function getContentTypeLabel(typeId) {
  return CONTENT_TYPES[typeId]?.label || 'Content'
}
