import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Mascot from '../components/Mascot'
import ConfigPanel from '../components/ConfigPanel'
import LogsPanel from '../components/LogsPanel'
import VoiceDock from '../components/MicButton'
import { useMascot } from '../hooks/useMascot'
import { useEloConversation } from '../hooks/useEloConversation'
import {
  hasActiveAiKey,
  isFullyConfigured,
} from '../utils/configStorage'
import '../App.css'

function EmoPage() {
  const navigate = useNavigate()
  const mascot = useMascot()
  const [configOpen, setConfigOpen] = useState(false)
  const [logsOpen, setLogsOpen] = useState(false)

  const elo = useEloConversation({
    soundEnabled: mascot.soundEnabled,
    onEmotion: mascot.applyAiEmotion,
    onSpeechText: mascot.setAiSpeechText,
    onSpeechWords: mascot.setSpeechWordsTimed,
    onSpeechWordIndex: mascot.setActiveSpeechWordIndex,
    onSpeakingChange: (speaking) => {
      if (speaking) mascot.interruptLocalSpeech()
      mascot.setAiSpeaking(speaking)
    },
    onStatus: mascot.setVoiceStatus,
  })

  const { setAiProviderLabel } = mascot

  useEffect(() => {
    setAiProviderLabel(elo.aiProvider)
  }, [elo.aiProvider, setAiProviderLabel])

  if (!isFullyConfigured()) {
    if (!hasActiveAiKey()) {
      return <Navigate to="/setup/gemini" replace />
    }
    return <Navigate to="/setup/elevenlabs" replace />
  }

  const handleReset = () => {
    elo.interruptSpeaking('reset')
    mascot.handleReset()
  }

  const handleAiProviderChange = (nextProvider) => {
    if (elo.changeAiProvider(nextProvider)) {
      setAiProviderLabel(nextProvider)
    }
  }

  const handleUpdateConfig = () => {
    elo.interruptSpeaking('config')
    setConfigOpen(false)
    navigate('/setup/gemini?update=1')
  }

  const extraMascotClass = [
    elo.listening && 'listening',
    elo.thinking && 'thinking',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <div className="scanlines" aria-hidden="true" />

      <div className="app">
        <Mascot
          screenClasses={mascot.screenClasses}
          mascotClasses={`${mascot.mascotClasses} ${extraMascotClass}`.trim()}
          speechText={mascot.speechText}
          speechWords={mascot.speechWords}
          activeSpeechWord={mascot.activeSpeechWord}
          showSpeech={mascot.showSpeech}
          hearts={mascot.hearts}
          showerDrops={mascot.showerDrops}
          voiceStatus={elo.status}
          interimTranscript={elo.interimTranscript}
          onPoke={mascot.handlePoke}
        />

        <div className="panel-dock">
          {!logsOpen && (
            <button
              type="button"
              className="logs-open-btn"
              onClick={() => setLogsOpen(true)}
              aria-label="Open logs panel"
            >
              LOGS
            </button>
          )}

          {!configOpen && (
            <button
              type="button"
              className="config-open-btn"
              onClick={() => setConfigOpen(true)}
              aria-label="Open settings panel"
            >
              SET
            </button>
          )}
        </div>

        <VoiceDock
          listening={elo.listening}
          speaking={elo.speaking}
          thinking={elo.thinking}
          supported={elo.sttSupported}
          onMicClick={elo.toggleMic}
          onStopClick={elo.stopSpeaking}
        />

        <LogsPanel
          open={logsOpen}
          onClose={() => setLogsOpen(false)}
          logs={elo.logs}
          contextPercent={elo.contextPercent}
          tokenEstimate={elo.tokenEstimate}
          lastUsage={elo.lastUsage}
          memory={elo.memory}
          onClearLogs={elo.clearLogs}
          onResetMemory={elo.resetMemory}
        />

        <ConfigPanel
          open={configOpen}
          onClose={() => setConfigOpen(false)}
          moodText={mascot.moodText}
          emotions={mascot.EMOTIONS}
          activeEmotion={mascot.emotion}
          isDancing={mascot.isDancing}
          soundEnabled={mascot.soundEnabled}
          listening={elo.listening}
          thinking={elo.thinking}
          speaking={elo.speaking}
          sttSupported={elo.sttSupported}
          onEmotion={mascot.handleEmotionClick}
          onSpeak={elo.greet}
          onWink={mascot.handleWink}
          onScan={mascot.handleScan}
          onGlitch={mascot.handleGlitch}
          onDance={mascot.handleDance}
          onShower={mascot.handleShower}
          onPoke={mascot.handlePoke}
          onReset={handleReset}
          onSendTalk={elo.sendUserMessage}
          onToggleSound={() => mascot.setSoundEnabled((value) => !value)}
          onToggleMic={elo.toggleMic}
          onStop={elo.stopSpeaking}
          onUpdateConfig={handleUpdateConfig}
          aiProvider={elo.aiProvider}
          aiProviderOptions={elo.aiProviderOptions}
          onAiProviderChange={handleAiProviderChange}
          mcpEnabledCount={elo.mcpEnabledCount}
          mcpTotalCount={elo.mcpTotalCount}
        />
      </div>
    </>
  )
}

export default EmoPage
