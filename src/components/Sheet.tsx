import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { Icon } from './Icon.tsx'
import { t } from '../strings.ts'
import './Sheet.css'

/** Drag the grab handle at least this far down and the sheet closes. */
const CLOSE_DRAG_PX = 90

/**
 * The visible part of the window.
 *
 * On iOS the keyboard does not resize the page, it covers it: `innerHeight`
 * stays the same and whatever was at the bottom ends up underneath the keys.
 * `visualViewport` is the only thing that reports what can actually be seen,
 * so the sheet is sized and placed from it.
 */
function useVisibleViewport() {
  const read = useCallback(() => {
    const viewport = window.visualViewport
    return viewport
      ? { top: viewport.offsetTop, height: viewport.height }
      : { top: 0, height: window.innerHeight }
  }, [])

  const [box, setBox] = useState(read)

  useEffect(() => {
    const update = () => setBox(read())
    update()
    const viewport = window.visualViewport
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [read])

  return box
}

/*
 * Freezing the screen behind a sheet.
 *
 * The scroll position has to be put back by hand: setting `overflow: hidden`
 * on an element that is scrolled snaps it to the top, so closing a sheet would
 * otherwise throw you back to the start of a long food list. The depth counter
 * is for the sheets that open on top of each other — only the outermost one
 * records and restores.
 */
let lockDepth = 0
let lockedPanes: { pane: HTMLElement; scrollTop: number }[] = []

function lockBackground() {
  if (lockDepth++ > 0) return
  lockedPanes = [...document.querySelectorAll<HTMLElement>('.screen')].map((pane) => ({
    pane,
    scrollTop: pane.scrollTop,
  }))
  for (const { pane } of lockedPanes) pane.classList.add('is-scroll-locked')
}

function unlockBackground() {
  if (--lockDepth > 0) return
  for (const { pane, scrollTop } of lockedPanes) {
    pane.classList.remove('is-scroll-locked')
    pane.scrollTop = scrollTop
  }
  lockedPanes = []
}

/**
 * A sheet that slides up from the bottom, the way iOS does it.
 *
 * It is rendered into `document.body` rather than into the screen that opened
 * it, so that it and its dimmed backdrop sit above the tab bar instead of
 * being clipped and overlapped by it. The header and the footer stay put; only
 * the middle scrolls.
 */
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
  fullHeight = false,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode | undefined
  /** Lists open at their full height rather than hugging their content. */
  fullHeight?: boolean | undefined
}) {
  const body = useRef<HTMLDivElement>(null)
  const viewport = useVisibleViewport()
  const [drag, setDrag] = useState(0)
  const dragFrom = useRef<number | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    lockBackground()
    return unlockBackground
  }, [open])

  // Every sheet opens at the top of its content. Without this a long form can
  // come up already scrolled past its first field.
  useLayoutEffect(() => {
    if (open) body.current?.scrollTo(0, 0)
  }, [open])

  // Keep whatever is being typed into in view, both when it is focused and
  // when the keyboard afterwards changes how much of the sheet is left.
  const revealFocused = useCallback(() => {
    const focused = document.activeElement
    if (focused instanceof HTMLElement && body.current?.contains(focused)) {
      focused.scrollIntoView({ block: 'nearest' })
    }
  }, [])

  useEffect(() => {
    const pane = body.current
    if (!pane) return
    const onFocusIn = () => window.setTimeout(revealFocused, 160)
    pane.addEventListener('focusin', onFocusIn)
    return () => pane.removeEventListener('focusin', onFocusIn)
  }, [open, revealFocused])

  useEffect(revealFocused, [viewport.height, revealFocused])

  if (!open) return null

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragFrom.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragFrom.current === null) return
    setDrag(Math.max(0, event.clientY - dragFrom.current))
  }

  const endDrag = () => {
    const travelled = drag
    dragFrom.current = null
    setDrag(0)
    // Far enough down counts as a dismissal, exactly like the close button.
    if (travelled > CLOSE_DRAG_PX) onClose()
  }

  return createPortal(
    <div
      className="sheet-backdrop"
      style={{ top: viewport.top, height: viewport.height }}
      onPointerDown={(event) => {
        // Only a tap on the dimmed area behind the sheet closes it.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`sheet${fullHeight ? ' sheet--full' : ''}${footer ? ' sheet--footed' : ''}${
          drag > 0 ? ' sheet--dragging' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={drag > 0 ? { transform: `translateY(${drag}px)` } : undefined}
      >
        <div
          className="sheet__grab"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="sheet__grip" aria-hidden="true" />
        </div>
        <header className="sheet__header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.common.close}>
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet__body" ref={body}>{children}</div>
        {footer ? <div className="sheet__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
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
