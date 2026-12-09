import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { t } from '../strings.ts'
import './Sheet.css'

/**
 * A sheet that slides up from the bottom, the way iOS does it.
 *
 * Used for anything that interrupts a screen without leaving it: entering
 * grams, adding a food, confirming a delete.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode | undefined
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="sheet-backdrop" onPointerDown={(event) => {
      // Only a tap on the dimmed area behind the sheet closes it.
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={panel}>
        <div className="sheet__grip" aria-hidden="true" />
        <header className="sheet__header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.common.close}>
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
        {footer ? <div className="sheet__footer">{footer}</div> : null}
      </div>
    </div>
  )
}

/** A sheet that asks before doing something that cannot be undone. */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
  danger = true,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
  danger?: boolean | undefined
}) {
  return (
    <Sheet
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <div className="sheet__actions">
          <button type="button" className="btn btn--block" onClick={onClose}>
            {t.common.cancel}
          </button>
          <button
            type="button"
            className={`btn btn--block ${danger ? 'btn--danger' : 'btn--primary'}`}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="dim" style={{ margin: 0 }}>{message}</p>
    </Sheet>
  )
}
