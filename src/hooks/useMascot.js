import { useCallback, useEffect, useRef, useState } from 'react'
import { playEmotionSound, playRoboVoiceTone, playSound } from '../utils/audio'
import { getEloAiDisplayName } from '../utils/eloChat'
import { sanitizeSpokenText } from '../utils/eloText'
import { MASCOT_ACTIONS } from '../constants/elo'

const PRESET_PHRASES = [
  'HELLO HUMAN! I AM ELO.',
  'SYSTEMS ONLINE AND OPTIMAL!',
  'I ENJOY COOLING SHOWERS!',
  'DID YOU KNOW I CAN TALK NOW?',
  'PROCESSING CYBERNETIC DATA...',
  'PLEASE DO NOT POKE MY SCREEN TOO HARD!',
  'ELO.OS FULLY OPERATIONAL!',
]

const EMOTIONS = [
  'neutral',
  'happy',
  'talking',
  'sad',
  'angry',
  'surprised',
  'sleepy',
  'love',
  'confused',
  'dizzy',
]

const ACTION_HOLD_MS = {
  wink: 700,
  scan: 3700,
  glitch: 1300,
  dance: 2500,
  shower: 5600,
  poke: 900,
  reset: 400,
}

export function useMascot() {
  const [emotion, setEmotionState] = useState('neutral')
  const [moodText, setMoodText] = useState('NEUTRAL // ACTIVE')
  const [isBlinking, setIsBlinking] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [isGlitching, setIsGlitching] = useState(false)
  const [isDancing, setIsDancing] = useState(false)
  const [winkSide, setWinkSide] = useState(null)
  const [thermalState, setThermalState] = useState(null)
  const [speechText, setSpeechText] = useState('')
  const [speechWords, setSpeechWords] = useState([])
  const [activeSpeechWord, setActiveSpeechWord] = useState(-1)
  const [showSpeech, setShowSpeech] = useState(false)
  const [showTalkingMouth, setShowTalkingMouth] = useState(false)
  const [hearts, setHearts] = useState([])
  const [showerDrops, setShowerDrops] = useState([])
  const [soundEnabled, setSoundEnabled] = useState(true)

  const activeEmotionRef = useRef('neutral')
  const isSpeakingRef = useRef(false)
  const isShoweringRef = useRef(false)
  const isDancingRef = useRef(false)
  const actionQueueRef = useRef([])
  const actionTimerRef = useRef(null)
  const danceIntervalRef = useRef(null)
  const speechTimeoutRef = useRef(null)
  const speakIntervalRef = useRef(null)
  const hideSpeechTimerRef = useRef(null)
  const timersRef = useRef([])
  const aiLabelRef = useRef('GEMINI')

  const setAiProviderLabel = useCallback((providerId) => {
    aiLabelRef.current = getEloAiDisplayName(providerId).split(' · ')[0].toUpperCase()
  }, [])

  const addTimer = useCallback((id) => {
    timersRef.current.push(id)
  }, [])

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    if (danceIntervalRef.current) {
      clearInterval(danceIntervalRef.current)
      danceIntervalRef.current = null
    }
    if (speakIntervalRef.current) {
      clearInterval(speakIntervalRef.current)
      speakIntervalRef.current = null
    }
    if (speechTimeoutRef.current) {
      clearTimeout(speechTimeoutRef.current)
      speechTimeoutRef.current = null
    }
    if (hideSpeechTimerRef.current) {
      clearTimeout(hideSpeechTimerRef.current)
      hideSpeechTimerRef.current = null
    }
  }, [])

  const clearSpecialModes = useCallback(() => {
    setIsDancing(false)
    isDancingRef.current = false
    setWinkSide(null)
    setThermalState(null)
    setIsScanning(false)
    setIsGlitching(false)
    setShowTalkingMouth(false)
    if (danceIntervalRef.current) {
      clearInterval(danceIntervalRef.current)
      danceIntervalRef.current = null
    }
  }, [])

  const spawnFloatingHearts = useCallback(() => {
    const newHearts = Array.from({ length: 6 }, (_, i) => ({
      id: `${Date.now()}-${i}`,
      left: 20 + Math.random() * 60,
      delay: i * 200,
    }))
    setHearts(newHearts)
    addTimer(
      setTimeout(() => setHearts([]), 3200),
    )
  }, [addTimer])

  const setEmotion = useCallback(
    (emotionStr, { silent = false } = {}) => {
      clearSpecialModes()
      activeEmotionRef.current = emotionStr
      setEmotionState(emotionStr)
      setMoodText(`${emotionStr.toUpperCase()} // ACTIVE`)
      setShowSpeech(false)
      setShowTalkingMouth(false)

      if (emotionStr === 'love') {
        spawnFloatingHearts()
      }

      if (!silent) {
        playEmotionSound(emotionStr, soundEnabled)
      }
    },
    [clearSpecialModes, soundEnabled, spawnFloatingHearts],
  )

  const speakPhrase = useCallback(
    (phrase) => {
      if (speakIntervalRef.current) clearInterval(speakIntervalRef.current)
      if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current)

      clearSpecialModes()
      isSpeakingRef.current = true

      const text = sanitizeSpokenText(
        phrase || PRESET_PHRASES[Math.floor(Math.random() * PRESET_PHRASES.length)],
      )
        .toUpperCase()
        .trim()

      setEmotionState('talking')
      setShowTalkingMouth(true)
      setMoodText('TALKING // SYNTHESIZING VOICE')
      setSpeechText('')
      setShowSpeech(true)

      let charIdx = 0
      speakIntervalRef.current = setInterval(() => {
        if (charIdx < text.length) {
          const char = text[charIdx]
          setSpeechText((prev) => prev + char)
          if (char !== ' ') {
            const basePitch = 380 + (char.charCodeAt(0) % 25) * 22
            playRoboVoiceTone(soundEnabled, basePitch, 0.07)
          }
          charIdx++
        } else {
          clearInterval(speakIntervalRef.current)
          speakIntervalRef.current = null

          speechTimeoutRef.current = setTimeout(() => {
            setShowSpeech(false)
            setShowTalkingMouth(false)
            isSpeakingRef.current = false
            setEmotion(activeEmotionRef.current)
          }, 1800)
        }
      }, 70)
    },
    [clearSpecialModes, setEmotion, soundEnabled],
  )

  const handleEmotionClick = useCallback(
    (emotionStr) => {
      if (emotionStr === 'talking') {
        activeEmotionRef.current = 'neutral'
        speakPhrase()
        return
      }
      setEmotion(emotionStr)
    },
    [setEmotion, speakPhrase],
  )

  const handleWink = useCallback(() => {
    clearSpecialModes()
    const side = Math.random() > 0.5 ? 'wink-left' : 'wink-right'
    setWinkSide(side)
    playSound('chirp', soundEnabled)
    addTimer(
      setTimeout(() => setWinkSide(null), 600),
    )
  }, [addTimer, clearSpecialModes, soundEnabled])

  const handleScan = useCallback(() => {
    clearSpecialModes()
    setIsScanning(true)
    playSound('scan', soundEnabled)
    addTimer(
      setTimeout(() => setIsScanning(false), 3600),
    )
  }, [addTimer, clearSpecialModes, soundEnabled])

  const handleGlitch = useCallback(() => {
    clearSpecialModes()
    setIsGlitching(true)
    playSound('glitch', soundEnabled)
    addTimer(setTimeout(() => playSound('glitch', soundEnabled), 100))
    addTimer(
      setTimeout(() => setIsGlitching(false), 1200),
    )
  }, [addTimer, clearSpecialModes, soundEnabled])

  const handleDance = useCallback(() => {
    if (isDancingRef.current) {
      clearSpecialModes()
      return
    }
    clearSpecialModes()
    isDancingRef.current = true
    setIsDancing(true)
    setMoodText('DANCE // PARTY MODE')

    const notes = [440, 554, 659, 880, 659, 554]
    let noteIdx = 0
    danceIntervalRef.current = setInterval(() => {
      playSound('beep', soundEnabled, notes[noteIdx % notes.length])
      noteIdx++
    }, 180)
  }, [clearSpecialModes, soundEnabled])

  const handleShower = useCallback(() => {
    if (isShoweringRef.current) return
    isShoweringRef.current = true
    clearSpecialModes()

    setThermalState('hot')
    setMoodText('OVERHEATED // 88.5°C')
    playSound('glitch', soundEnabled)

    addTimer(
      setTimeout(() => {
        setThermalState('cooling')
        setMoodText('COOLING SHOWER // ACTIVE')

        const showerInterval = setInterval(() => {
          const drops = Array.from({ length: 5 }, (_, i) => ({
            id: `${Date.now()}-${i}-${Math.random()}`,
            left: Math.random() * 100,
            height: 15 + Math.random() * 25,
            duration: 0.5 + Math.random() * 0.4,
          }))
          setShowerDrops((prev) => [...prev.slice(-40), ...drops])
          playSound('shower', soundEnabled)
        }, 140)

        addTimer(
          setTimeout(() => {
            clearInterval(showerInterval)
            setShowerDrops([])
            setThermalState(null)
            setEmotion('happy', { silent: true })
            setMoodText('SYSTEM COOLED // REFRESHED')
            playSound('chirp', soundEnabled)

            addTimer(
              setTimeout(() => {
                setEmotion('neutral')
                isShoweringRef.current = false
              }, 1800),
            )
          }, 2800),
        )
      }, 900),
    )
  }, [addTimer, clearSpecialModes, setEmotion, soundEnabled])

  const handlePoke = useCallback(() => {
    const previous = activeEmotionRef.current
    setIsGlitching(true)
    playSound('surprised', soundEnabled)
    setEmotionState('surprised')
    setMoodText('POKED! // REACTING')

    addTimer(
      setTimeout(() => {
        setIsGlitching(false)
        setEmotion(previous)
      }, 800),
    )
  }, [addTimer, setEmotion, soundEnabled])

  const stopActionQueue = useCallback(() => {
    if (actionTimerRef.current) {
      clearTimeout(actionTimerRef.current)
      actionTimerRef.current = null
    }
    actionQueueRef.current = []
  }, [])

  const handleReset = useCallback(() => {
    stopActionQueue()
    clearAllTimers()
    clearSpecialModes()
    isSpeakingRef.current = false
    isShoweringRef.current = false
    setShowSpeech(false)
    setShowTalkingMouth(false)
    setSpeechWords([])
    setActiveSpeechWord(-1)
    setHearts([])
    setShowerDrops([])
    setEmotion('neutral')
    setMoodText('NEUTRAL // READY')
  }, [clearAllTimers, clearSpecialModes, setEmotion, stopActionQueue])

  const performMascotActions = useCallback(
    (names) => {
      stopActionQueue()
      const list = (Array.isArray(names) ? names : [names])
        .map((value) => String(value || '').trim().toLowerCase())
        .filter((value) => MASCOT_ACTIONS.includes(value))
      if (!list.length) return

      const run = (action) => {
        if (action === 'wink') handleWink()
        else if (action === 'scan') handleScan()
        else if (action === 'glitch') handleGlitch()
        else if (action === 'dance') {
          if (!isDancingRef.current) handleDance()
        } else if (action === 'shower') handleShower()
        else if (action === 'poke') handlePoke()
        else if (action === 'reset') handleReset()
      }

      const drain = () => {
        const next = actionQueueRef.current.shift()
        if (!next) return
        run(next)
        if (!actionQueueRef.current.length) return
        actionTimerRef.current = setTimeout(drain, ACTION_HOLD_MS[next] || 800)
        addTimer(actionTimerRef.current)
      }

      actionQueueRef.current = list
      drain()
    },
    [
      addTimer,
      handleDance,
      handleGlitch,
      handlePoke,
      handleReset,
      handleScan,
      handleShower,
      handleWink,
      stopActionQueue,
    ],
  )


  const handleSpeak = useCallback(() => {
    speakPhrase()
  }, [speakPhrase])

  const handleSendTalk = useCallback(
    (text) => {
      if (text.trim()) speakPhrase(text)
    },
    [speakPhrase],
  )

  const applyAiEmotion = useCallback(
    (emotionInput) => {
      const list = Array.isArray(emotionInput) ? emotionInput : [emotionInput]
      const next = list.map((value) => (value === 'talking' ? 'happy' : value)).find(Boolean)
      if (!next || !EMOTIONS.includes(next)) return
      activeEmotionRef.current = next
      setEmotionState(next)
      if (next === 'love') spawnFloatingHearts()
    },
    [spawnFloatingHearts],
  )

  const setAiSpeechText = useCallback((text) => {
    if (hideSpeechTimerRef.current) {
      clearTimeout(hideSpeechTimerRef.current)
      hideSpeechTimerRef.current = null
    }
    const next = sanitizeSpokenText(text)
    setSpeechText(next)
    setShowSpeech(Boolean(next))
    setActiveSpeechWord(-1)
    setSpeechWords(
      next
        ? next.split(/\s+/).filter(Boolean).map((word, index) => ({
            text: word,
            start: index,
            end: index + 1,
            index,
            sentence: 0,
          }))
        : [],
    )
  }, [])

  const setSpeechWordsTimed = useCallback((words) => {
    if (!Array.isArray(words) || !words.length) return
    setSpeechWords(words)
    setSpeechText(sanitizeSpokenText(words.map((word) => word.text).join(' ')))
    setShowSpeech(true)
  }, [])

  const setActiveSpeechWordIndex = useCallback((index) => {
    setActiveSpeechWord((prev) => (prev === index ? prev : index))
  }, [])

  const setAiSpeaking = useCallback(
    (value) => {
      isSpeakingRef.current = value
      setShowTalkingMouth(value)
      if (hideSpeechTimerRef.current) {
        clearTimeout(hideSpeechTimerRef.current)
        hideSpeechTimerRef.current = null
      }
      if (!value) {
        hideSpeechTimerRef.current = setTimeout(() => {
          if (!isSpeakingRef.current) setShowSpeech(false)
        }, 2800)
        addTimer(hideSpeechTimerRef.current)
      }
    },
    [addTimer],
  )

  const setVoiceStatus = useCallback((status) => {
    const labels = {
      idle: `${activeEmotionRef.current.toUpperCase()} // ACTIVE`,
      listening: 'LISTENING // MIC OPEN',
      thinking: `THINKING // ${aiLabelRef.current}`,
      speaking: 'SPEAKING // ELEVENLABS',
    }
    setMoodText(labels[status] || labels.idle)
  }, [])

  const interruptLocalSpeech = useCallback(() => {
    if (speakIntervalRef.current) {
      clearInterval(speakIntervalRef.current)
      speakIntervalRef.current = null
    }
    if (speechTimeoutRef.current) {
      clearTimeout(speechTimeoutRef.current)
      speechTimeoutRef.current = null
    }
    isSpeakingRef.current = false
    setShowTalkingMouth(false)
    if (hideSpeechTimerRef.current) {
      clearTimeout(hideSpeechTimerRef.current)
      hideSpeechTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    let blinkTimeout

    const triggerBlink = () => {
      if (emotion !== 'sleepy' && emotion !== 'dizzy') {
        setIsBlinking(true)
        setTimeout(() => setIsBlinking(false), 120)
      }
      blinkTimeout = setTimeout(triggerBlink, Math.random() * 3500 + 2200)
    }

    blinkTimeout = setTimeout(triggerBlink, 1500)
    return () => clearTimeout(blinkTimeout)
  }, [emotion])

  useEffect(() => () => clearAllTimers(), [clearAllTimers])

  const mascotClasses = [
    'mascot-container',
    emotion,
    isBlinking && 'is-blinking',
    winkSide,
    isDancing && 'dance',
    thermalState,
    showTalkingMouth && 'is-speaking',
  ]
    .filter(Boolean)
    .join(' ')

  const screenClasses = [
    'display-screen',
    isScanning && 'scanning',
    isGlitching && 'glitch-active',
  ]
    .filter(Boolean)
    .join(' ')

  return {
    EMOTIONS,
    mascotClasses,
    screenClasses,
    moodText,
    speechText,
    speechWords,
    activeSpeechWord,
    showSpeech,
    showTalkingMouth,
    hearts,
    showerDrops,
    soundEnabled,
    isDancing,
    setSoundEnabled,
    handleEmotionClick,
    handleWink,
    handleScan,
    handleGlitch,
    handleDance,
    handleShower,
    handlePoke,
    handleReset,
    handleSpeak,
    handleSendTalk,
    performMascotActions,
    emotion,
    applyAiEmotion,
    setAiProviderLabel,
    setAiSpeechText,
    setSpeechWordsTimed,
    setActiveSpeechWordIndex,
    setAiSpeaking,
    setVoiceStatus,
    interruptLocalSpeech,
  }
}
