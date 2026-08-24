let audioCtx = null

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
  return audioCtx
}

export function playSound(type, soundEnabled, customFreq = null) {
  if (!soundEnabled) return

  try {
    const ctx = getAudioContext()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.connect(gain)
    gain.connect(ctx.destination)

    if (type === 'beep') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(customFreq || 520, now)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1)
      osc.start(now)
      osc.stop(now + 0.1)
    } else if (type === 'chirp') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(400, now)
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.12)
      gain.gain.setValueAtTime(0.1, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)
      osc.start(now)
      osc.stop(now + 0.12)
    } else if (type === 'scan') {
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(200, now)
      osc.frequency.linearRampToValueAtTime(1200, now + 0.4)
      gain.gain.setValueAtTime(0.05, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)
      osc.start(now)
      osc.stop(now + 0.4)
    } else if (type === 'glitch') {
      osc.type = 'square'
      osc.frequency.setValueAtTime(120 + Math.random() * 600, now)
      gain.gain.setValueAtTime(0.12, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.start(now)
      osc.stop(now + 0.08)
    } else if (type === 'surprised') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(300, now)
      osc.frequency.exponentialRampToValueAtTime(950, now + 0.25)
      gain.gain.setValueAtTime(0.12, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
      osc.start(now)
      osc.stop(now + 0.25)
    } else if (type === 'shower') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(1200 + Math.random() * 400, now)
      gain.gain.setValueAtTime(0.02, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
      osc.start(now)
      osc.stop(now + 0.05)
    }
  } catch {
    // Audio unavailable
  }
}

export function playRoboVoiceTone(soundEnabled, freq = 450, duration = 0.06) {
  if (!soundEnabled) return

  try {
    const ctx = getAudioContext()
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = Math.random() > 0.5 ? 'square' : 'triangle'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.2, now + duration)
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration)
  } catch {
    // Audio unavailable
  }
}

export function playEmotionSound(emotion, soundEnabled) {
  switch (emotion) {
    case 'happy':
      playSound('chirp', soundEnabled)
      break
    case 'angry':
      playSound('beep', soundEnabled, 180)
      break
    case 'sad':
      playSound('beep', soundEnabled, 280)
      break
    case 'surprised':
      playSound('surprised', soundEnabled)
      break
    case 'love':
      playSound('beep', soundEnabled, 784)
      break
    case 'dizzy':
      playSound('glitch', soundEnabled)
      break
    default:
      playSound('beep', soundEnabled, 440)
      break
  }
}
