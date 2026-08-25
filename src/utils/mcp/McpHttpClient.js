const MCP_PROTOCOL_VERSION = '2024-11-05'

let requestSeq = 0

function nextRequestId() {
  requestSeq += 1
  return requestSeq
}

function buildHeaders(server, sessionId) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (server.authHeader) {
    const value = server.authHeader.includes(':')
      ? server.authHeader.split(':').slice(1).join(':').trim()
      : server.authHeader
    if (server.authHeader.toLowerCase().startsWith('authorization:')) {
      headers.Authorization = value
    } else {
      headers.Authorization = server.authHeader.startsWith('Bearer ')
        ? server.authHeader
        : `Bearer ${server.authHeader}`
    }
  }
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId
  }
  return headers
}

async function parseMcpResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('text/event-stream')) {
    const text = await response.text()
    const dataLines = text
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter(Boolean)
    const last = dataLines[dataLines.length - 1]
    return last ? JSON.parse(last) : {}
  }
  return response.json().catch(() => ({}))
}

export class McpHttpClient {
  constructor(server) {
    this.server = server
    this.sessionId = null
    this.initialized = false
  }

  async request(method, params, signal) {
    const payload = {
      jsonrpc: '2.0',
      id: nextRequestId(),
      method,
      params,
    }

    const response = await fetch(this.server.url, {
      method: 'POST',
      headers: buildHeaders(this.server, this.sessionId),
      body: JSON.stringify(payload),
      signal,
    })

    const sessionHeader = response.headers.get('Mcp-Session-Id')
    if (sessionHeader) {
      this.sessionId = sessionHeader
    }

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => ({}))
      const message =
        errorPayload.error?.message ||
        `MCP server "${this.server.name}" failed (${response.status}).`
      throw new Error(message)
    }

    const body = await parseMcpResponse(response)
    if (body.error) {
      throw new Error(body.error.message || `MCP ${method} failed.`)
    }
    return body.result
  }

  async initialize(signal) {
    if (this.initialized) return
    await this.request(
      'initialize',
      {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: 'elo-mascot', version: '1.0.0' },
      },
      signal,
    )
    try {
      await this.request('notifications/initialized', {}, signal)
    } catch {
      // Some stateless servers omit initialized notification support.
    }
    this.initialized = true
  }

  async listTools(signal) {
    await this.initialize(signal)
    const result = await this.request('tools/list', {}, signal)
    return result?.tools || []
  }

  async callTool(name, args, signal) {
    await this.initialize(signal)
    const result = await this.request(
      'tools/call',
      {
        name,
        arguments: args || {},
      },
      signal,
    )
    return result
  }
}

export async function testMcpServerConnection(server, signal) {
  const client = new McpHttpClient(server)
  const tools = await client.listTools(signal)
  return {
    ok: true,
    toolCount: tools.length,
    tools: tools.map((tool) => tool.name).filter(Boolean),
  }
}
