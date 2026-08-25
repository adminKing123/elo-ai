import { useEffect, useRef, useState } from 'react'
import { getConfigOverview, maskSecret } from '../utils/configOverview'

function SecretValue({ value }) {
  const [revealed, setRevealed] = useState(false)
  const hasValue = Boolean(String(value || '').trim())

  return (
    <span className="config-overview-secret">
      <code>{revealed && hasValue ? value : maskSecret(value)}</code>
      {hasValue && (
        <button
          type="button"
          className="config-overview-reveal"
          onClick={() => setRevealed((current) => !current)}
          aria-pressed={revealed}
        >
          {revealed ? 'HIDE' : 'SHOW'}
        </button>
      )}
    </span>
  )
}

function OverviewRow({ label, children }) {
  return (
    <div className="config-overview-row">
      <span className="config-overview-key">{label}</span>
      <span className="config-overview-value">{children}</span>
    </div>
  )
}

function ConfigOverview() {
  const rootRef = useRef(null)
  const overview = getConfigOverview()
  const enabledMcp = overview.mcpServers.filter((server) => server.enabled && server.url).length

  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [])

  return (
    <div className="config-overview" ref={rootRef}>
      <section className="config-overview-block">
        <h3 className="config-overview-title">AI PROVIDER</h3>
        {overview.providers.map((provider) => (
          <div
            key={provider.id}
            className={`config-overview-card ${provider.active ? 'active' : ''}`}
          >
            <div className="config-overview-card-head">
              <span>{provider.label}</span>
              <span className="config-overview-badge">
                {provider.active ? 'ACTIVE' : provider.apiKey ? 'SAVED' : 'NO KEY'}
              </span>
            </div>
            <OverviewRow label="Model">{provider.modelLabel}</OverviewRow>
            <OverviewRow label="Model ID">
              <code>{provider.modelId}</code>
            </OverviewRow>
            <OverviewRow label="API Key">
              <SecretValue value={provider.apiKey} />
            </OverviewRow>
          </div>
        ))}
      </section>

      <section className="config-overview-block">
        <h3 className="config-overview-title">
          MCP SERVER
          <span className="config-overview-count">
            {enabledMcp}/{overview.mcpServers.length} ON
          </span>
        </h3>
        {overview.mcpServers.length === 0 ? (
          <p className="config-overview-empty">No MCP servers configured.</p>
        ) : (
          overview.mcpServers.map((server) => (
            <div key={server.id} className="config-overview-card">
              <div className="config-overview-card-head">
                <span>{server.name || 'Unnamed server'}</span>
                <span className="config-overview-badge">
                  {server.enabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <OverviewRow label="URL">
                <code>{server.url || 'Not set'}</code>
              </OverviewRow>
              <OverviewRow label="Auth">
                <SecretValue value={server.authHeader} />
              </OverviewRow>
            </div>
          ))
        )}
      </section>

      <section className="config-overview-block">
        <h3 className="config-overview-title">TTS</h3>
        <div className="config-overview-card active">
          <OverviewRow label="Voice">{overview.tts.voiceLabel}</OverviewRow>
          <OverviewRow label="Voice ID">
            <code>{overview.tts.voiceId || 'Not set'}</code>
          </OverviewRow>
          <OverviewRow label="API Key">
            <SecretValue value={overview.tts.apiKey} />
          </OverviewRow>
        </div>
      </section>
    </div>
  )
}

export default ConfigOverview
