import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CONTEXT_TOKEN_BUDGET, ELO_GREET_CUE } from '../constants/elo'
import { speakWithElevenLabs, stopElevenLabsTts } from '../utils/elevenlabsTts'
import { generateEloReply, getEloAiDisplayName } from '../utils/eloChat'
import { AI_PROVIDER_GROQ, AI_PROVIDER_OPTIONS, normalizeAiProviderId } from '../constants/aiProviders'
import { decodeMcpToolName } from '../constants/mcpServers'
import { createWebSearchTab } from '../utils/contentStack'
import {
  getAiProviderId,
  getElevenLabsApiKey,
  getElevenLabsVoiceId,
  getEnabledMcpServers,
  getMcpServers,
  hasGroqKey,
  hasGeminiKey,
  saveAiProvider,
} from '../utils/configStorage'
import { useSpeechToText, isLikelyEcho } from './useSpeechToText'

let logSeq = 0

function createLog(source, message, { level = 'info', detail = '' } = {}) {
  logSeq += 1
  return {
    id: `${Date.now()}-${logSeq}`,
    ts: Date.now(),
    source,
    level,
    message,
    detail,
  }
}

export function useEloConversation({
  soundEnabled,
  onEmotion,
  onSpeechText,
  onSpeechWords,
  onSpeechWordIndex,
  onSpeakingChange,
  onStatus,
  onContentTabs,
}) {
  const [logs, setLogs] = useState(() => [
    createLog('system', `Elo online. ${getEloAiDisplayName()} + ElevenLabs ready.`),
  ])
  const [history, setHistory] = useState([])
  const [memory, setMemory] = useState('')
  const [thinking, setThinking] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [status, setStatus] = useState('idle')
  const [lastUsage, setLastUsage] = useState(null)
  const [tokenEstimate, setTokenEstimate] = useState(0)
  const [lastReply, setLastReply] = useState('')
  const [aiProvider, setAiProvider] = useState(() => getAiProviderId())

  const turnIdRef = useRef(0)
  const abortRef = useRef(null)
  const historyRef = useRef([])
  const memoryRef = useRef('')
  const speakingRef = useRef(false)
  const lastReplyRef = useRef('')
  const listeningEnabledRef = useRef(false)
  const emotionScheduleRef = useRef(['neutral'])
  const speechWordCountRef = useRef(0)

  const addLog = useCallback((source, message, extra) => {
    setLogs((prev) => [...prev.slice(-300), createLog(source, message, extra)])
  }, [])

  const setVoiceStatus = useCallback(
    (next) => {
      setStatus(next)
      onStatus?.(next)
    },
    [onStatus],
  )

  const stopActiveTurn = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    stopElevenLabsTts()
    speakingRef.current = false
    setSpeaking(false)
    onSpeakingChange?.(false)
  }, [onSpeakingChange])

  const interruptSpeaking = useCallback(
    (reason = 'user') => {
      turnIdRef.current += 1
      stopActiveTurn()
      setThinking(false)
      addLog('system', `Interrupted (${reason}).`)
      setVoiceStatus(listeningEnabledRef.current ? 'listening' : 'idle')
    },
    [addLog, setVoiceStatus, stopActiveTurn],
  )

  const sendUserMessage = useCallback(
    async (rawText, { hidden = false, source = 'user' } = {}) => {
      const text = String(rawText || '').trim()
      if (!text) return

      turnIdRef.current += 1
      const turnId = turnIdRef.current
      stopActiveTurn()

      const controller = new AbortController()
      abortRef.current = controller

      if (!hidden) {
        addLog(source === 'stt' ? 'stt' : 'user', text)
      } else {
        addLog('system', 'Speak cue sent to Elo.')
      }

      setThinking(true)
      setVoiceStatus('thinking')
      onSpeechText?.('')

      try {
        const providerId = getAiProviderId()
        const modelLabel = getEloAiDisplayName(providerId)
        addLog('gemini', `Generating with ${modelLabel}.`)
        const reply = await generateEloReply({
          history: historyRef.current,
          memory: memoryRef.current,
          userText: text,
          signal: controller.signal,
          providerId,
        })

        if (turnId !== turnIdRef.current) return

        historyRef.current = reply.history
        memoryRef.current = reply.memory
        setHistory(reply.history)
        setMemory(reply.memory)
        setTokenEstimate(reply.tokenEstimate)
        setLastUsage(reply.usage)

        if (reply.trimmed) {
          addLog('system', 'Context window trimmed. Older turns folded into memory.')
        }

        if (reply.usedWeb) {
          addLog(
            'web',
            reply.webQueries.length
              ? `Web used: ${reply.webQueries.slice(0, 4).join(' · ')}`
              : 'Web grounding used.',
          )
        }

        if (reply.usedMcp) {
          const toolLabels = (reply.mcpToolsUsed || [])
            .map((name) => decodeMcpToolName(name)?.toolName || name)
            .slice(0, 4)
          addLog(
            'mcp',
            toolLabels.length
              ? `MCP used: ${toolLabels.join(' · ')}`
              : 'MCP tools used.',
          )
        }

        const contentTabs = [...(reply.contentTabs || [])]
        if (reply.usedWeb && !contentTabs.some((tab) => tab.type === 'web')) {
          const webTab = createWebSearchTab({
            webQueries: reply.webQueries || [],
            webSources: reply.webSources || [],
          })
          if (webTab) contentTabs.push(webTab)
        }
        if (contentTabs.length) {
          onContentTabs?.(contentTabs)
          addLog('system', `Content tabs opened: ${contentTabs.length}`)
        }

        const usage = reply.usage || {}
        const totalTokens =
          usage.totalTokenCount ||
          usage.total_tokens ||
          reply.tokenEstimate
        const promptTokens = usage.promptTokenCount || usage.prompt_tokens || '—'
        const outputTokens =
          usage.candidatesTokenCount || usage.completion_tokens || '—'
        addLog(
          'gemini',
          `Reply ready • ${totalTokens} tokens`,
          {
            detail: `prompt ${promptTokens} / output ${outputTokens}`,
          },
        )

        addLog('elo', reply.text)
        setLastReply(reply.text)
        lastReplyRef.current = reply.text

        const emotions = reply.emotions?.length ? reply.emotions : ['neutral']
        emotionScheduleRef.current = emotions
        onEmotion?.(emotions[0])
        onSpeechText?.(reply.text)

        if (!soundEnabled) {
          setThinking(false)
          setVoiceStatus(listeningEnabledRef.current ? 'listening' : 'idle')
          return
        }

        setThinking(false)
        speakingRef.current = true
        setSpeaking(true)
        onSpeakingChange?.(true)
        setVoiceStatus('speaking')
        addLog('tts', 'ElevenLabs speaking.')

        const result = await speakWithElevenLabs({
          apiKey: getElevenLabsApiKey(),
          voiceId: getElevenLabsVoiceId(),
          text: reply.text,
          signal: controller.signal,
          onWords: (words) => {
            speechWordCountRef.current = Array.isArray(words) ? words.length : 0
            onSpeechWords?.(words)
          },
          onWordIndex: (index) => {
            onSpeechWordIndex?.(index)
            const schedule = emotionScheduleRef.current
            const total = speechWordCountRef.current
            if (!schedule || schedule.length <= 1 || total <= 0) return
            const segment = Math.max(1, Math.ceil(total / schedule.length))
            const emotionIndex = Math.min(schedule.length - 1, Math.floor(index / segment))
            onEmotion?.(schedule[emotionIndex])
          },
        })

        if (turnId !== turnIdRef.current) return

        speakingRef.current = false
        setSpeaking(false)
        onSpeakingChange?.(false)

        if (result?.interrupted) {
          addLog('tts', 'TTS interrupted.')
          setVoiceStatus(listeningEnabledRef.current ? 'listening' : 'idle')
          return
        }

        addLog('tts', 'TTS complete.')
        setVoiceStatus(listeningEnabledRef.current ? 'listening' : 'idle')
      } catch (error) {
        if (error.name === 'AbortError' || turnId !== turnIdRef.current) return
        const message = error.message || 'Elo failed to reply.'
        addLog('error', message, { level: 'error' })
        onSpeechText?.(message)
        setThinking(false)
        speakingRef.current = false
        setSpeaking(false)
        onSpeakingChange?.(false)
        setVoiceStatus(listeningEnabledRef.current ? 'listening' : 'idle')
      }
    },
    [
      addLog,
      onContentTabs,
      onEmotion,
      onSpeakingChange,
      onSpeechText,
      onSpeechWords,
      onSpeechWordIndex,
      setVoiceStatus,
      soundEnabled,
      stopActiveTurn,
    ],
  )

  const lastUtteranceRef = useRef({ text: '', at: 0 })

  const handleFinalTranscript = useCallback(
    (transcript) => {
      const normalized = transcript.trim().toLowerCase()
      const now = Date.now()
      if (
        normalized &&
        normalized === lastUtteranceRef.current.text &&
        now - lastUtteranceRef.current.at < 1600
      ) {
        return
      }
      lastUtteranceRef.current = { text: normalized, at: now }
      if (isLikelyEcho(transcript, lastReplyRef.current)) return
      sendUserMessage(transcript, { source: 'stt' })
    },
    [sendUserMessage],
  )

  const handleBargeIn = useCallback(
    (partial) => {
      if (!speakingRef.current) return
      interruptSpeaking(partial ? 'voice' : 'vad')
    },
    [interruptSpeaking],
  )

  const speech = useSpeechToText({
    enabled: true,
    speaking,
    echoText: lastReply,
    onFinalTranscript: handleFinalTranscript,
    onBargeIn: handleBargeIn,
  })

  useEffect(() => {
    listeningEnabledRef.current = speech.listening
  }, [speech.listening])

  const toggleMic = useCallback(() => {
    if (speech.listening) {
      speech.stopListening()
      addLog('stt', 'Microphone closed.')
      if (speakingRef.current) setVoiceStatus('speaking')
      else if (thinking) setVoiceStatus('thinking')
      else setVoiceStatus('idle')
      return
    }

    if (speakingRef.current || thinking) {
      interruptSpeaking('mic')
    }

    const started = speech.startListening()
    if (started) {
      addLog('stt', 'Microphone open. Speak to Elo.')
      setVoiceStatus('listening')
    } else {
      addLog('error', speech.error || 'Could not open microphone.', { level: 'error' })
    }
  }, [addLog, interruptSpeaking, setVoiceStatus, speech, thinking])

  const stopSpeaking = useCallback(() => {
    if (!speakingRef.current && !thinking) return
    interruptSpeaking('stop')
  }, [interruptSpeaking, thinking])

  const greet = useCallback(() => {
    sendUserMessage(ELO_GREET_CUE, { hidden: true, source: 'system' })
  }, [sendUserMessage])

  const clearLogs = useCallback(() => {
    setLogs([createLog('system', 'Logs cleared.')])
  }, [])

  const resetMemory = useCallback(() => {
    interruptSpeaking('reset')
    historyRef.current = []
    memoryRef.current = ''
    setHistory([])
    setMemory('')
    setLastUsage(null)
    setTokenEstimate(0)
    addLog('system', 'Conversation memory cleared.')
  }, [addLog, interruptSpeaking])

  const changeAiProvider = useCallback(
    (nextProvider) => {
      const normalized = normalizeAiProviderId(nextProvider)
      const hasKey = normalized === AI_PROVIDER_GROQ ? hasGroqKey() : hasGeminiKey()
      if (!hasKey) {
        addLog(
          'error',
          `No ${normalized} API key saved. Open Update Config to add one.`,
          { level: 'error' },
        )
        return false
      }

      saveAiProvider(normalized)
      setAiProvider(normalized)
      addLog('system', `Switched AI provider to ${normalized}.`)
      return true
    },
    [addLog],
  )

  const contextPercent = useMemo(() => {
    const tokens =
      lastUsage?.promptTokenCount ||
      lastUsage?.prompt_tokens ||
      tokenEstimate
    return Math.min(100, Math.round((tokens / CONTEXT_TOKEN_BUDGET) * 100))
  }, [lastUsage, tokenEstimate])

  return {
    logs,
    history,
    memory,
    thinking,
    speaking,
    status,
    lastUsage,
    tokenEstimate,
    contextPercent,
    contextBudget: CONTEXT_TOKEN_BUDGET,
    listening: speech.listening,
    interimTranscript: speech.interimTranscript,
    sttSupported: speech.supported,
    sttError: speech.error,
    aiProvider,
    aiProviderOptions: AI_PROVIDER_OPTIONS,
    mcpEnabledCount: getEnabledMcpServers().length,
    mcpTotalCount: getMcpServers().length,
    changeAiProvider,
    addLog,
    sendUserMessage,
    greet,
    toggleMic,
    stopSpeaking,
    interruptSpeaking,
    clearLogs,
    resetMemory,
  }
}
