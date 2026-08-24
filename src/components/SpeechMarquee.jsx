import { useEffect, useRef } from 'react'

function SpeechMarquee({ words, activeIndex, text, visible }) {
  const trackRef = useRef(null)
  const innerRef = useRef(null)
  const wordRefs = useRef([])

  const tokens =
    words?.length > 0
      ? words
      : String(text || '')
          .split(/\s+/)
          .filter(Boolean)
          .map((word, index) => ({ text: word, index, sentence: 0 }))

  const activeSentence =
    activeIndex >= 0 && tokens[activeIndex] ? tokens[activeIndex].sentence : -1

  useEffect(() => {
    const track = trackRef.current
    const inner = innerRef.current
    const wordEl = wordRefs.current[Math.max(0, activeIndex)]
    if (!track || !inner || !wordEl) return

    const target = wordEl.offsetLeft + wordEl.offsetWidth / 2 - track.clientWidth / 2
    inner.style.transform = `translateX(${-target}px)`
  }, [activeIndex, tokens.length, visible])

  return (
    <div
      className={`speech-marquee ${visible && tokens.length ? 'visible' : ''}`}
      aria-hidden={!visible}
    >
      <div className="speech-marquee-fade left" />
      <div className="speech-marquee-track" ref={trackRef}>
        <div className="speech-marquee-inner" ref={innerRef}>
          {tokens.map((word, index) => {
            const isNow = index === activeIndex
            const isSpoken = activeIndex >= 0 && index < activeIndex
            const inSentence = word.sentence === activeSentence
            return (
              <span
                key={`${word.start ?? 'x'}-${index}-${word.text}`}
                ref={(node) => {
                  wordRefs.current[index] = node
                }}
                className={[
                  'speech-word',
                  isNow && 'is-now',
                  isSpoken && 'is-spoken',
                  inSentence && 'is-sentence',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {word.text}
              </span>
            )
          })}
        </div>
      </div>
      <div className="speech-marquee-fade right" />
    </div>
  )
}

export default SpeechMarquee
