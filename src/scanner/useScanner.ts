import { useCallback, useEffect, useRef, useState } from 'react'
import { getDetector, normaliseScan, warmUpDetector } from './detector.ts'

export type ScannerStatus = 'idle' | 'starting' | 'scanning' | 'denied' | 'unavailable' | 'failed'

/** The same code is ignored for this long, so one barcode logs once. */
const DUPLICATE_WINDOW_MS = 2000
const FRAME_INTERVAL_MS = 160

/**
 * The camera and the detection loop.
 *
 * The stream is only ever opened from a user tap, and every track is stopped
 * when the scanner goes away — a camera left running on a phone is both a
 * battery drain and a green light nobody asked for.
 */
export function useScanner(onDetected: (code: string) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)
  const detectingRef = useRef(false)
  const onDetectedRef = useRef(onDetected)

  const [status, setStatus] = useState<ScannerStatus>('idle')
  const [flash, setFlash] = useState(false)

  onDetectedRef.current = onDetected

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setStatus('idle')
  }, [])

  const tick = useCallback(async () => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || detectingRef.current) return

    detectingRef.current = true
    try {
      const results = await getDetector().detect(video)
      const first = results[0]
      if (!first) return

      const code = normaliseScan(first.rawValue)
      if (code === '') return

      const last = lastScanRef.current
      const now = Date.now()
      // The camera sees the same barcode many times a second; one scan is one
      // result until it has been away for a moment.
      if (last && last.code === code && now - last.at < DUPLICATE_WINDOW_MS) return
      lastScanRef.current = { code, at: now }

      if ('vibrate' in navigator) navigator.vibrate?.(40)
      setFlash(true)
      window.setTimeout(() => setFlash(false), 180)

      onDetectedRef.current(code)
    } catch {
      // A dropped frame is not worth reporting; the next one is 160 ms away.
    } finally {
      detectingRef.current = false
    }
  }, [])

  const start = useCallback(async () => {
    if (streamRef.current) return
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unavailable')
      return
    }

    setStatus('starting')
    warmUpDetector()

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      streamRef.current = stream

      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        return
      }

      video.srcObject = stream
      await video.play()

      setStatus('scanning')
      timerRef.current = window.setInterval(() => void tick(), FRAME_INTERVAL_MS)
    } catch (error) {
      streamRef.current = null
      const name = error instanceof DOMException ? error.name : ''
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
        : name === 'NotFoundError' ? 'unavailable'
        : 'failed')
    }
  }, [tick])

  // Whatever happens — leaving the screen, closing the sheet, unmounting —
  // the camera stops.
  useEffect(() => stop, [stop])

  // iOS suspends a backgrounded tab's camera; restarting beats a frozen frame.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [stop])

  return { videoRef, status, flash, start, stop }
}
