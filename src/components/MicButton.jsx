function VoiceDock({
  listening,
  speaking,
  thinking,
  supported,
  onMicClick,
  onStopClick,
}) {
  const busy = speaking || thinking

  return (
    <div className="voice-dock">
      {busy && (
        <button
          type="button"
          className="stop-btn active"
          onClick={onStopClick}
          aria-label="Stop Elo speaking"
        >
          STOP
        </button>
      )}

      <button
        type="button"
        className={`mic-btn ${listening ? 'listening' : ''} ${thinking ? 'thinking' : ''}`}
        onClick={onMicClick}
        aria-label={listening ? 'Stop listening' : 'Start listening'}
        aria-pressed={listening}
        disabled={!supported}
      >
        <span className="mic-btn-ring" aria-hidden="true" />
        {listening ? 'LIVE' : 'MIC'}
      </button>
    </div>
  )
}

export default VoiceDock
