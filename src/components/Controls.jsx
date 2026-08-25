import { useState } from 'react'
import './Controls.css'

const EMOTION_LABELS = {
  neutral: 'NEUTRAL',
  happy: 'HAPPY',
  talking: 'TALKING',
  sad: 'SAD',
  angry: 'ANGRY',
  surprised: 'SURPRISED',
  sleepy: 'SLEEPY',
  love: 'LOVE',
  confused: 'CONFUSED',
  dizzy: 'DIZZY',
}

function Controls({
  emotions,
  activeEmotion,
  isDancing,
  soundEnabled,
  listening,
  thinking,
  speaking,
  sttSupported,
  onEmotion,
  onSpeak,
  onWink,
  onScan,
  onGlitch,
  onDance,
  onShower,
  onPoke,
  onReset,
  onSendTalk,
  onToggleSound,
  onToggleMic,
  onStop,
  onUpdateConfig,
  aiProvider,
  aiProviderOptions,
  onAiProviderChange,
  mcpEnabledCount = 0,
  mcpTotalCount = 0,
}) {
  const [talkInput, setTalkInput] = useState('')

  const handleSend = () => {
    if (talkInput.trim()) {
      onSendTalk(talkInput)
      setTalkInput('')
    }
  }

  return (
    <footer className="controls">
      <section className="controls-section">
        <div className="controls-heading">
          <span>EMOTION PROTOCOLS</span>
          <span className="controls-count">MODES ({emotions.length})</span>
        </div>
        <div className="controls-grid emotions-grid">
          {emotions.map((emotion) => (
            <button
              key={emotion}
              type="button"
              className={`btn-cyber ${activeEmotion === emotion ? 'active' : ''}`}
              onClick={() => onEmotion(emotion)}
            >
              <span>{EMOTION_LABELS[emotion]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="controls-section">
        <div className="controls-heading action-heading">
          <span>ACTION COMMANDS</span>
          <span className="controls-count action-count">ACTIONS (8)</span>
        </div>
        <div className="controls-grid actions-grid">
          <button type="button" className="btn-cyber btn-action" onClick={onSpeak}>
            SPEAK
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onWink}>
            WINK
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onScan}>
            SCAN
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onGlitch}>
            GLITCH
          </button>
          <button
            type="button"
            className={`btn-cyber btn-action ${isDancing ? 'active' : ''}`}
            onClick={onDance}
          >
            DANCE
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onShower}>
            SHOWER
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onPoke}>
            POKE
          </button>
          <button type="button" className="btn-cyber btn-action" onClick={onReset}>
            RESET
          </button>
        </div>

        <div className="talk-row">
          <input
            type="text"
            value={talkInput}
            onChange={(event) => setTalkInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleSend()
            }}
            placeholder="Talk to Elo..."
            maxLength={2000}
            className="talk-input"
          />
          <button
            type="button"
            className={`btn-cyber talk-mic ${listening ? 'active' : ''}`}
            onClick={onToggleMic}
            disabled={!sttSupported}
            aria-label={listening ? 'Stop microphone' : 'Start microphone'}
          >
            {listening ? 'LIVE' : 'MIC'}
          </button>
          {(speaking || thinking) && (
            <button
              type="button"
              className="btn-cyber talk-stop active"
              onClick={onStop}
              aria-label="Stop Elo speaking"
            >
              STOP
            </button>
          )}
          <button type="button" className="btn-cyber talk-send" onClick={handleSend}>
            SEND
          </button>
        </div>
      </section>

      <button type="button" className="btn-cyber sound-toggle" onClick={onToggleSound}>
        {soundEnabled ? 'AUDIO ON' : 'AUDIO OFF'}
      </button>

      <section className="controls-section">
        <div className="controls-heading">
          <span>AI PROVIDER</span>
        </div>
        <select
          className="provider-select"
          value={aiProvider}
          onChange={(event) => onAiProviderChange?.(event.target.value)}
          aria-label="AI provider"
        >
          {aiProviderOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="controls-section">
        <div className="controls-heading">
          <span>MCP SERVERS</span>
          <span className="controls-count">
            {mcpEnabledCount}/{mcpTotalCount} ON
          </span>
        </div>
        <p className="mcp-controls-hint">
          {mcpTotalCount === 0
            ? 'No MCP servers configured.'
            : mcpEnabledCount === 0
              ? 'MCP servers configured but none enabled.'
              : `${mcpEnabledCount} server(s) active for tool calls.`}
        </p>
      </section>

      <section className="controls-section">
        <div className="controls-heading">
          <span>API CONFIG</span>
        </div>
        <button type="button" className="btn-cyber btn-config" onClick={onUpdateConfig}>
          UPDATE CONFIG
        </button>
      </section>
    </footer>
  )
}

export default Controls
