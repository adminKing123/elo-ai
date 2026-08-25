import { useState } from 'react'
import { createEmptyMcpServer, sanitizeMcpServer } from '../constants/mcpServers'
import { getMcpServers, saveMcpServers } from '../utils/configStorage'
import { testMcpServerConnection } from '../utils/mcp/McpHttpClient'
import { clearMcpCatalogCache } from '../utils/mcp/mcpToolCatalog'
import SetupInput from './SetupInput'

function McpServersEditor({ disabled = false, onChange }) {
  const [servers, setServers] = useState(() => getMcpServers())
  const [testingId, setTestingId] = useState('')
  const [status, setStatus] = useState('')

  const updateServers = (next) => {
    setServers(next)
    saveMcpServers(next)
    clearMcpCatalogCache()
    onChange?.(next)
  }

  const handleAdd = () => {
    updateServers([...servers, createEmptyMcpServer({ name: 'MCP Server' })])
  }

  const handleRemove = (id) => {
    updateServers(servers.filter((server) => server.id !== id))
  }

  const handleFieldChange = (id, field, value) => {
    updateServers(
      servers.map((server) =>
        server.id === id ? sanitizeMcpServer({ ...server, [field]: value }) : server,
      ),
    )
  }

  const handleTest = async (server) => {
    setTestingId(server.id)
    setStatus('')
    try {
      const sanitized = sanitizeMcpServer(server)
      if (!sanitized.url) {
        setStatus('Enter an MCP server URL before testing.')
        return
      }
      const result = await testMcpServerConnection(sanitized)
      setStatus(
        `Connected to "${sanitized.name || 'MCP Server'}": ${result.toolCount} tool(s) found.`,
      )
    } catch (error) {
      setStatus(error.message || 'MCP connection test failed.')
    } finally {
      setTestingId('')
    }
  }

  return (
    <div className="mcp-servers-editor">
      <div className="mcp-servers-header">
        <p className="setup-field-hint">
          Optional HTTP MCP servers. Elo discovers their tools and can call them during replies.
          Server must allow browser CORS or be reachable from this origin.
        </p>
        <button
          type="button"
          className="setup-btn setup-btn-secondary mcp-add-btn"
          onClick={handleAdd}
          disabled={disabled}
        >
          ADD MCP SERVER
        </button>
      </div>

      {servers.length === 0 && (
        <p className="setup-field-hint mcp-empty-hint">No MCP servers configured.</p>
      )}

      {servers.map((server) => (
        <div key={server.id} className="mcp-server-card">
          <div className="mcp-server-card-header">
            <label className="mcp-enabled-toggle">
              <input
                type="checkbox"
                checked={server.enabled}
                onChange={(event) => handleFieldChange(server.id, 'enabled', event.target.checked)}
                disabled={disabled}
              />
              <span>Enabled</span>
            </label>
            <button
              type="button"
              className="mcp-remove-btn"
              onClick={() => handleRemove(server.id)}
              disabled={disabled}
            >
              Remove
            </button>
          </div>

          <div className="setup-field">
            <label htmlFor={`mcp-name-${server.id}`}>Name</label>
            <SetupInput
              id={`mcp-name-${server.id}`}
              value={server.name}
              onChange={(event) => handleFieldChange(server.id, 'name', event.target.value)}
              placeholder="My MCP Server"
              disabled={disabled}
            />
          </div>

          <div className="setup-field">
            <label htmlFor={`mcp-url-${server.id}`}>HTTP MCP URL</label>
            <SetupInput
              id={`mcp-url-${server.id}`}
              value={server.url}
              onChange={(event) => handleFieldChange(server.id, 'url', event.target.value)}
              placeholder="https://example.com/mcp"
              disabled={disabled}
            />
          </div>

          <div className="setup-field">
            <label htmlFor={`mcp-auth-${server.id}`}>Auth header (optional)</label>
            <SetupInput
              id={`mcp-auth-${server.id}`}
              value={server.authHeader}
              onChange={(event) => handleFieldChange(server.id, 'authHeader', event.target.value)}
              placeholder="Bearer your-token"
              initiallyHidden
              disabled={disabled}
            />
          </div>

          <button
            type="button"
            className="setup-btn setup-btn-secondary"
            onClick={() => handleTest(server)}
            disabled={disabled || testingId === server.id}
          >
            {testingId === server.id ? 'TESTING...' : 'TEST CONNECTION'}
          </button>
        </div>
      ))}

      {status && <p className="setup-field-hint mcp-status-line">{status}</p>}
    </div>
  )
}

export default McpServersEditor
