import { useEffect, useState } from 'react'
import { useScanner } from '../scanner/useScanner.ts'
import { Icon } from './Icon.tsx'
import { isValidBarcode } from '../lib/validation.ts'
import { t } from '../strings.ts'
import './BarcodeScanner.css'

/**
 * The camera view, with a frame to aim through and a way in without one.
 *
 * The camera is never opened on load: it starts on a tap, which is both what
 * iOS wants and what anybody holding a phone expects.
 */
export function BarcodeScanner({
  onDetected,
  autoStart = false,
}: {
  onDetected: (code: string) => void
  autoStart?: boolean
}) {
  const { videoRef, status, flash, start } = useScanner(onDetected)
  const [manual, setManual] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [manualError, setManualError] = useState<string | null>(null)

  // Coming from a tap on "Scan" is itself the user gesture, so the camera may
  // start straight away rather than asking for a second tap.
  useEffect(() => {
    if (autoStart) void start()
  }, [autoStart, start])

  const submitManual = () => {
    const code = manual.trim()
    if (!isValidBarcode(code)) {
      setManualError(t.scan.invalidBarcode)
      return
    }
    setManualError(null)
    setManual('')
    setManualOpen(false)
    onDetected(code)
  }

  const blocked = status === 'denied' || status === 'unavailable' || status === 'failed'

  return (
    <div className="scanner">
      <div className="scanner__view">
        <video
          ref={videoRef}
          className="scanner__video"
          playsInline
          muted
          autoPlay
          // Keeps iOS from putting the stream into its own fullscreen player.
          disablePictureInPicture
        />

        <div className={`scanner__frame ${flash ? 'scanner__frame--hit' : ''}`} aria-hidden="true">
          <span /><span /><span /><span />
        </div>

        {status === 'idle' ? (
          <div className="scanner__overlay">
            <button type="button" className="btn btn--primary" onClick={() => void start()}>
              <Icon name="camera" size={19} />
              {t.scan.start}
            </button>
          </div>
        ) : null}

        {status === 'starting' ? (
          <div className="scanner__overlay"><p className="dim">{t.scan.starting}</p></div>
        ) : null}

        {blocked ? (
          <div className="scanner__overlay scanner__overlay--message">
            <Icon name="warning" size={26} />
            <p className="strong">
              {status === 'denied' ? t.scan.permissionDenied
                : status === 'unavailable' ? t.scan.noCamera
                : t.scan.cameraFailed}
            </p>
            {status === 'denied' ? <p className="small dim">{t.scan.permissionDeniedHint}</p> : null}
          </div>
        ) : null}

        {status === 'scanning' ? (
          <div className="scanner__hint">{t.scan.point}</div>
        ) : null}
      </div>

      <div className="scanner__controls">
        {manualOpen ? (
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              submitManual()
            }}
          >
            <div className="field">
              <label htmlFor="manual-barcode">{t.scan.manualTitle}</label>
              <input
                id="manual-barcode"
                type="text"
                inputMode="numeric"
                enterKeyHint="search"
                placeholder={t.scan.manualPlaceholder}
                value={manual}
                onChange={(event) => {
                  setManual(event.target.value)
                  setManualError(null)
                }}
                autoFocus
                autoComplete="off"
              />
              {manualError ? <div className="field-hint field-error">{manualError}</div> : null}
            </div>
            <div className="row">
              <button type="button" className="btn btn--block" onClick={() => setManualOpen(false)}>
                {t.common.cancel}
              </button>
              <button type="submit" className="btn btn--primary btn--block">{t.scan.lookUp}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn--block" onClick={() => setManualOpen(true)}>
            <Icon name="keyboard" size={19} />
            {t.scan.typeInstead}
          </button>
        )}
      </div>
    </div>
  )
}
