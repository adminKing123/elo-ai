import { useState } from 'react'
import Controls from './Controls'
import './ConfigPanel.css'

function ConfigPanel({
  open,
  onClose,
  moodText,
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
}) {
  const [showOverview, setShowOverview] = useState(false)

  const handleClose = () => {
    setShowOverview(false)
    onClose()
  }

  return (
    <>
      <div
        className={`config-backdrop ${open ? 'open' : ''}`}
        onClick={handleClose}
        aria-hidden={!open}
      />

      <aside
        className={`config-panel ${open ? 'open' : ''}`}
        aria-hidden={!open}
        aria-label="Elo settings panel"
      >
        <header className="config-panel-header">
          <div>
            <p className="config-panel-label">ELO SETTINGS</p>
            <p className="config-panel-status">{moodText}</p>
          </div>
          <button
            type="button"
            className="config-close"
            onClick={handleClose}
            aria-label="Close config panel"
          >
            ✕
          </button>
        </header>

        <div className="config-panel-body">
          <Controls
            emotions={emotions}
            activeEmotion={activeEmotion}
            isDancing={isDancing}
            soundEnabled={soundEnabled}
            listening={listening}
            thinking={thinking}
            speaking={speaking}
            sttSupported={sttSupported}
            onEmotion={onEmotion}
            onSpeak={onSpeak}
            onWink={onWink}
            onScan={onScan}
            onGlitch={onGlitch}
            onDance={onDance}
            onShower={onShower}
            onPoke={onPoke}
            onReset={onReset}
            onSendTalk={onSendTalk}
            onToggleSound={onToggleSound}
            onToggleMic={onToggleMic}
            onStop={onStop}
            onUpdateConfig={onUpdateConfig}
            showingConfigView={showOverview}
            onToggleConfigView={() => setShowOverview((current) => !current)}
          />
        </div>
      </aside>
    </>
  )
}

export default ConfigPanel
