import {
  decodeMcpToolName,
  encodeMcpToolName,
  isMcpToolName,
  sanitizeMcpServer,
} from '../../constants/mcpServers'
import { getEnabledMcpServers } from '../configStorage'
import { McpHttpClient } from './McpHttpClient'

const catalogCache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000
let activeRegistry = new Map()

function cacheKey(server) {
  return `${server.id}:${server.url}:${server.authHeader}`
}

function normalizeInputSchema(schema) {
  const source = schema && typeof schema === 'object' ? schema : {}
  return {
    type: 'object',
    properties: source.properties || {},
    required: Array.isArray(source.required) ? source.required : [],
  }
}

async function loadServerTools(server, signal) {
  const key = cacheKey(server)
  const cached = catalogCache.get(key)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.tools
  }

  const client = new McpHttpClient(server)
  const tools = await client.listTools(signal)
  catalogCache.set(key, { at: Date.now(), tools })
  return tools
}

export async function loadMcpToolCatalog(signal) {
  const servers = getEnabledMcpServers().map(sanitizeMcpServer).filter((server) => server.url)
  activeRegistry = new Map()
  const geminiDeclarations = []
  const openAiTools = []
  const labels = []

  for (const server of servers) {
    let tools = []
    try {
      tools = await loadServerTools(server, signal)
    } catch {
      continue
    }

    for (const tool of tools) {
      if (!tool?.name) continue
      const encodedName = encodeMcpToolName(server.id, tool.name)
      const schema = normalizeInputSchema(tool.inputSchema)
      const description = `[${server.name || 'MCP'}] ${tool.description || tool.name}`

      activeRegistry.set(encodedName, {
        server,
        toolName: tool.name,
        description,
      })

      geminiDeclarations.push({
        name: encodedName,
        description,
        parameters: schema,
      })

      openAiTools.push({
        type: 'function',
        function: {
          name: encodedName,
          description,
          parameters: schema,
        },
      })

      labels.push(`${tool.name} (${server.name || 'MCP'})`)
    }
  }

  return {
    registry: activeRegistry,
    geminiDeclarations,
    openAiTools,
    labels,
    serverCount: servers.length,
    toolCount: activeRegistry.size,
  }
}

export async function executeMcpTool(encodedName, args, signal) {
  let entry = activeRegistry.get(encodedName)
  if (!entry) {
    await loadMcpToolCatalog(signal)
    entry = activeRegistry.get(encodedName)
  }
  if (!entry) {
    throw new Error(`Unknown MCP tool "${encodedName}".`)
  }

  const parsedArgs =
    typeof args === 'string'
      ? (() => {
          try {
            return JSON.parse(args)
          } catch {
            return {}
          }
        })()
      : args || {}

  const client = new McpHttpClient(entry.server)
  const result = await client.callTool(entry.toolName, parsedArgs, signal)
  return formatMcpToolResult(result)
}

function formatMcpToolResult(result) {
  if (result == null) return { ok: true, result: null }
  if (typeof result === 'string') return { ok: true, result }
  if (Array.isArray(result.content)) {
    const text = result.content
      .map((part) => part?.text || part?.data || '')
      .filter(Boolean)
      .join('\n')
    return { ok: !result.isError, result: text || result }
  }
  return { ok: true, result }
}

export function appendMcpPrompt(basePrompt, catalog) {
  if (!catalog?.toolCount) return basePrompt
  return `${basePrompt}

MCP TOOLS
- External MCP tools are available: ${catalog.labels.slice(0, 12).join(', ')}${catalog.labels.length > 12 ? '…' : ''}
- Call them when they help answer the user with live or external data.
- After tool results arrive, answer in Elo's spoken voice.`
}

export function clearMcpCatalogCache() {
  catalogCache.clear()
  activeRegistry = new Map()
}

export { isMcpToolName, decodeMcpToolName }
