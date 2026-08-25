import { useEffect, useRef } from 'react'
import './LogsPanel.css'

const SOURCE_LABELS = {
  system: 'SYS',
  user: 'YOU',
  elo: 'ELO',
  stt: 'STT',
  tts: 'TTS',
  gemini: 'GEM',
  web: 'WEB',
  mcp: 'MCP',
  error: 'ERR',
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function LogsPanel({
  open,
  onClose,
  logs,
  contextPercent,
  tokenEstimate,
  lastUsage,
  memory,
  onClearLogs,
  onResetMemory,
}) {
  const listRef = useRef(null)

  useEffect(() => {
    if (!open || !listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [logs, open])

  const promptTokens = lastUsage?.promptTokenCount || tokenEstimate || 0
  const outputTokens = lastUsage?.candidatesTokenCount || 0

  return (
    <>
      <div
        className={`logs-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />

      <aside
        className={`logs-panel ${open ? 'open' : ''}`}
        aria-hidden={!open}
        aria-label="Elo logs panel"
      >
        <header className="logs-panel-header">
          <div>
            <p className="logs-panel-label">ELO LOGS</p>
            <p className="logs-panel-status">
              CTX {contextPercent}% · {promptTokens} IN / {outputTokens} OUT
            </p>
          </div>
          <button
            type="button"
            className="logs-close"
            onClick={onClose}
            aria-label="Close logs panel"
          >
            ✕
          </button>
        </header>

        <div className="logs-context-meter" aria-hidden="true">
          <span style={{ width: `${Math.max(4, contextPercent)}%` }} />
        </div>

        <div className="logs-panel-actions">
          <button type="button" className="logs-action-btn" onClick={onClearLogs}>
            CLEAR LOGS
          </button>
          <button type="button" className="logs-action-btn" onClick={onResetMemory}>
            RESET MEMORY
          </button>
        </div>

        {memory ? (
          <p className="logs-memory">MEM: {memory}</p>
        ) : (
          <p className="logs-memory dim">MEM: empty — conversation will fold here when the window fills.</p>
        )}

        <div className="logs-panel-body" ref={listRef}>
          {logs.length === 0 && (
            <p className="logs-empty">No logs yet. Talk to Elo to begin.</p>
          )}
          {logs.map((entry) => (
            <article
              key={entry.id}
              className={`log-row source-${entry.source} level-${entry.level}`}
            >
              <header>
                <span className="log-source">{SOURCE_LABELS[entry.source] || entry.source}</span>
                <span className="log-time">{formatTime(entry.ts)}</span>
              </header>
              <p>{entry.message}</p>
              {entry.detail ? <p className="log-detail">{entry.detail}</p> : null}
            </article>
          ))}
        </div>
      </aside>
    </>
  )
}

export default LogsPanel
