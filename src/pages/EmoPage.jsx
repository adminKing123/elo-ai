import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Mascot from '../components/Mascot'
import ConfigPanel from '../components/ConfigPanel'
import ContentStackPanel from '../components/ContentStackPanel'
import LogsPanel from '../components/LogsPanel'
import VoiceDock from '../components/MicButton'
import { useContentStack } from '../hooks/useContentStack'
import { useHorizontalSplit } from '../hooks/useHorizontalSplit'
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
  const contentStack = useContentStack()
  const {
    stageRef,
    splitStyle,
    isDragging,
    startDrag,
    onDrag,
    endDrag,
  } = useHorizontalSplit(contentStack.hasTabs)
  const [configOpen, setConfigOpen] = useState(false)
  const [logsOpen, setLogsOpen] = useState(false)

  const handleContentTabs = useCallback(
    (tabs) => {
      contentStack.pushTabs(tabs)
    },
    [contentStack],
  )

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
    onContentTabs: handleContentTabs,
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
    contentStack.clearStack()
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

  const stageClassName = [
    'app-stage',
    contentStack.hasTabs && 'app-stage-split',
  ]
    .filter(Boolean)
    .join(' ')

  const screenClasses = [
    mascot.screenClasses,
    contentStack.hasTabs && 'display-screen-split',
  ]
    .filter(Boolean)
    .join(' ')

  const mascotNode = (
    <Mascot
      screenClasses={screenClasses}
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
  )

  return (
    <>
      <div className="scanlines" aria-hidden="true" />

      <div className={`app ${contentStack.hasTabs ? 'app-with-content' : ''}`}>
        <div
          ref={stageRef}
          className={stageClassName}
          style={splitStyle}
        >
          {contentStack.hasTabs ? (
            <>
              <div className="split-pane-left">{mascotNode}</div>

              <div
                className={`split-pane-resizer ${isDragging ? 'dragging' : ''}`}
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize content panel"
                onPointerDown={startDrag}
                onPointerMove={onDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              />

              <ContentStackPanel
                tabs={contentStack.tabs}
                activeTabId={contentStack.activeTabId}
                onSelectTab={contentStack.setActiveTabId}
                onCloseTab={contentStack.closeTab}
              />
            </>
          ) : (
            mascotNode
          )}
        </div>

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
