import { useCallback, useEffect, useRef, useState } from 'react'

function getSpeechRecognition() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

function getRms(analyser, buffer) {
  analyser.getByteTimeDomainData(buffer)
  let sum = 0
  for (let i = 0; i < buffer.length; i += 1) {
    const value = (buffer[i] - 128) / 128
    sum += value * value
  }
  return Math.sqrt(sum / buffer.length)
}

function normalizeUtterance(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isLikelyEcho(transcript, echoText) {
  const spoken = normalizeUtterance(transcript)
  const echo = normalizeUtterance(echoText)
  if (!spoken || !echo || spoken.length < 8) return false
  if (echo.includes(spoken)) return true
  const echoHead = echo.slice(0, Math.min(echo.length, 48))
  return Boolean(echoHead) && spoken.includes(echoHead)
}

export function useSpeechToText({
  enabled,
  speaking,
  echoText,
  onFinalTranscript,
  onBargeIn,
}) {
  const [supported] = useState(() => Boolean(getSpeechRecognition()))
  const [listening, setListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState('')
  const [error, setError] = useState('')

  const recognitionRef = useRef(null)
  const shouldListenRef = useRef(false)
  const speakingRef = useRef(speaking)
  const restartTimerRef = useRef(null)
  const onFinalRef = useRef(onFinalTranscript)
  const onBargeInRef = useRef(onBargeIn)
  const echoTextRef = useRef(echoText)
  const speakingStartedAtRef = useRef(0)

  useEffect(() => {
    speakingRef.current = speaking
    if (speaking) speakingStartedAtRef.current = Date.now()
  }, [speaking])

  useEffect(() => {
    echoTextRef.current = echoText
  }, [echoText])

  useEffect(() => {
    onFinalRef.current = onFinalTranscript
    onBargeInRef.current = onBargeIn
  }, [onBargeIn, onFinalTranscript])

  const stopRecognition = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    const recognition = recognitionRef.current
    if (!recognition) return
    try {
      recognition.stop()
    } catch {
      // already stopped
    }
  }, [])

  const startRecognition = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition || !shouldListenRef.current) return
    try {
      recognition.start()
    } catch {
      // InvalidStateError when already started
    }
  }, [])

  useEffect(() => {
    const Recognition = getSpeechRecognition()
    if (!Recognition) return undefined

    const recognition = new Recognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'
    recognition.maxAlternatives = 1
    recognitionRef.current = recognition

    recognition.onresult = (event) => {
      let interim = ''
      let finals = ''

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || ''
        if (event.results[i].isFinal) finals += piece
        else interim += piece
      }

      setInterimTranscript(interim.trim())

      const spoken = finals.trim()
      if (!spoken) return

      if (speakingRef.current) {
        if (Date.now() - speakingStartedAtRef.current < 650) return
        if (isLikelyEcho(spoken, echoTextRef.current)) return
        onBargeInRef.current?.(spoken)
      }

      setInterimTranscript('')
      onFinalRef.current?.(spoken)
    }

    recognition.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied.')
        shouldListenRef.current = false
        setListening(false)
        return
      }
      setError(event.error || 'Speech recognition error.')
    }

    recognition.onend = () => {
      if (!shouldListenRef.current) return
      restartTimerRef.current = setTimeout(() => {
        startRecognition()
      }, 90)
    }

    return () => {
      shouldListenRef.current = false
      stopRecognition()
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      recognitionRef.current = null
    }
  }, [startRecognition, stopRecognition])

  useEffect(() => {
    if (!listening) {
      stopRecognition()
      return
    }
    startRecognition()
  }, [listening, startRecognition, stopRecognition])

  useEffect(() => {
    if (!listening || !speaking || !enabled) return undefined

    let cancelled = false
    let audioContext = null
    let stream = null
    let rafId = 0
    let aboveFrames = 0

    const startVad = async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      if (cancelled) return

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        audioContext = new (window.AudioContext || window.webkitAudioContext)()
        const source = audioContext.createMediaStreamSource(stream)
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 512
        source.connect(analyser)
        const buffer = new Uint8Array(analyser.fftSize)

        const loop = () => {
          if (cancelled) return
          const rms = getRms(analyser, buffer)
          if (rms > 0.09) {
            aboveFrames += 1
            if (aboveFrames > 10) {
              aboveFrames = 0
              onBargeInRef.current?.('')
            }
          } else {
            aboveFrames = 0
          }
          rafId = requestAnimationFrame(loop)
        }

        loop()
      } catch {
        // VAD optional; mic button still interrupts
      }
    }

    startVad()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      stream?.getTracks().forEach((track) => track.stop())
      audioContext?.close?.()
    }
  }, [enabled, listening, speaking])

  const startListening = useCallback(() => {
    if (!supported) {
      setError('Speech recognition is not supported in this browser.')
      return false
    }
    setError('')
    shouldListenRef.current = true
    setListening(true)
    return true
  }, [supported])

  const stopListening = useCallback(() => {
    shouldListenRef.current = false
    setListening(false)
    setInterimTranscript('')
    stopRecognition()
  }, [stopRecognition])

  const toggleListening = useCallback(() => {
    if (shouldListenRef.current) {
      stopListening()
      return false
    }
    return startListening()
  }, [startListening, stopListening])

  return {
    supported,
    listening,
    interimTranscript,
    error,
    startListening,
    stopListening,
    toggleListening,
  }
}
