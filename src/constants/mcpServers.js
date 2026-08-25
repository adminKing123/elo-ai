export const MCP_TOOL_PREFIX = 'mcp_'

export function createMcpServerId() {
  return `mcp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function createEmptyMcpServer(overrides = {}) {
  return {
    id: createMcpServerId(),
    name: '',
    url: '',
    authHeader: '',
    enabled: true,
    ...overrides,
  }
}

export function normalizeMcpServerUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '')
}

export function sanitizeMcpServer(server) {
  return {
    id: String(server?.id || createMcpServerId()),
    name: String(server?.name || '').trim(),
    url: normalizeMcpServerUrl(server?.url),
    authHeader: String(server?.authHeader || '').trim(),
    enabled: server?.enabled !== false,
  }
}

export function encodeMcpToolName(serverId, toolName) {
  const safeServer = String(serverId || 'server').replace(/[^a-zA-Z0-9_]/g, '_')
  const safeTool = String(toolName || 'tool').replace(/[^a-zA-Z0-9_]/g, '_')
  return `${MCP_TOOL_PREFIX}${safeServer}__${safeTool}`
}

export function decodeMcpToolName(encodedName) {
  if (!String(encodedName || '').startsWith(MCP_TOOL_PREFIX)) return null
  const body = encodedName.slice(MCP_TOOL_PREFIX.length)
  const splitAt = body.indexOf('__')
  if (splitAt <= 0) return null
  return {
    serverId: body.slice(0, splitAt),
    toolName: body.slice(splitAt + 2),
  }
}

export function isMcpToolName(name) {
  return String(name || '').startsWith(MCP_TOOL_PREFIX)
}
