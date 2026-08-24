import SpeechMarquee from './SpeechMarquee'
import './Mascot.css'

function Eye() {
  return (
    <div className="eye">
      <div className="eye-inner" />
      <div className="eyelid eyelid-top" />
      <div className="eyelid eyelid-bottom" />
    </div>
  )
}

function Mascot({
  screenClasses,
  mascotClasses,
  speechText,
  speechWords,
  activeSpeechWord,
  showSpeech,
  hearts,
  showerDrops,
  voiceStatus,
  interimTranscript,
  onPoke,
}) {
  return (
    <div
      className={screenClasses}
      onClick={onPoke}
      role="img"
      aria-label="Elo cyber eyes display"
    >
      {voiceStatus && voiceStatus !== 'idle' && (
        <div className={`voice-status status-${voiceStatus}`}>
          {voiceStatus === 'listening' && 'LISTENING'}
          {voiceStatus === 'thinking' && 'THINKING'}
          {voiceStatus === 'speaking' && 'SPEAKING'}
        </div>
      )}

      <SpeechMarquee
        visible={showSpeech}
        text={speechText}
        words={speechWords}
        activeIndex={activeSpeechWord}
      />

      {interimTranscript ? (
        <div className="stt-caption">{interimTranscript}</div>
      ) : null}

      <div className="scan-laser" />

      <div className="particle-container">
        {hearts.map((heart) => (
          <span
            key={heart.id}
            className="floating-heart"
            style={{ left: `${heart.left}%`, animationDelay: `${heart.delay}ms` }}
          >
            ♥
          </span>
        ))}
      </div>

      <div className="particle-container">
        {showerDrops.map((drop) => (
          <span
            key={drop.id}
            className="shower-particle"
            style={{
              left: `${drop.left}%`,
              height: `${drop.height}px`,
              animationDuration: `${drop.duration}s`,
            }}
          />
        ))}
      </div>

      <div className={mascotClasses}>
        <div className="eyes-wrapper">
          <Eye />
          <Eye />
        </div>
      </div>
    </div>
  )
}

export default Mascot
