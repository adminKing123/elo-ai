import { useCallback, useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'mascotai_content_split_ratio'
const DEFAULT_RATIO = 0.38
const MIN_RATIO = 0.22
const MAX_RATIO = 0.68

function readStoredRatio() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const value = Number(raw)
    if (Number.isFinite(value) && value >= MIN_RATIO && value <= MAX_RATIO) {
      return value
    }
  } catch {
    // ignore
  }
  return DEFAULT_RATIO
}

export function useHorizontalSplit(enabled) {
  const stageRef = useRef(null)
  const draggingRef = useRef(false)
  const [leftRatio, setLeftRatio] = useState(readStoredRatio)
  const [isDragging, setIsDragging] = useState(false)

  const updateRatioFromPointer = useCallback((clientX) => {
    const stage = stageRef.current
    if (!stage) return

    const rect = stage.getBoundingClientRect()
    if (rect.width <= 0) return

    const nextRatio = Math.min(MAX_RATIO, Math.max(MIN_RATIO, (clientX - rect.left) / rect.width))
    setLeftRatio(nextRatio)
  }, [])

  const startDrag = useCallback((event) => {
    if (!enabled) return
    draggingRef.current = true
    setIsDragging(true)
    event.currentTarget.setPointerCapture?.(event.pointerId)
    updateRatioFromPointer(event.clientX)
  }, [enabled, updateRatioFromPointer])

  const onDrag = useCallback((event) => {
    if (!draggingRef.current) return
    updateRatioFromPointer(event.clientX)
  }, [updateRatioFromPointer])

  const endDrag = useCallback((event) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setIsDragging(false)
    event.currentTarget.releasePointerCapture?.(event.pointerId)

    setLeftRatio((current) => {
      try {
        localStorage.setItem(STORAGE_KEY, String(current))
      } catch {
        // ignore
      }
      return current
    })
  }, [])

  useEffect(() => {
    if (!enabled) return undefined

    const handlePointerMove = (event) => {
      if (!draggingRef.current) return
      updateRatioFromPointer(event.clientX)
    }

    const handlePointerUp = () => {
      if (!draggingRef.current) return
      draggingRef.current = false
      setIsDragging(false)
      setLeftRatio((current) => {
        try {
          localStorage.setItem(STORAGE_KEY, String(current))
        } catch {
          // ignore
        }
        return current
      })
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
    }
  }, [enabled, updateRatioFromPointer])

  const splitStyle = enabled
    ? { '--split-left': `${leftRatio * 100}%` }
    : undefined

  return {
    stageRef,
    splitStyle,
    isDragging,
    startDrag,
    onDrag,
    endDrag,
  }
}
