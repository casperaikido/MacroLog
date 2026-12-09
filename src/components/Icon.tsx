import type { ReactElement } from 'react'

/**
 * The icon set: plain stroked SVG, no icon library. Every icon is drawn on a
 * 24×24 grid and takes its colour from the text around it.
 */

export type IconName =
  | 'today'
  | 'scan'
  | 'foods'
  | 'meals'
  | 'history'
  | 'settings'
  | 'chevronLeft'
  | 'chevronRight'
  | 'calendar'
  | 'star'
  | 'starFilled'
  | 'plus'
  | 'trash'
  | 'close'
  | 'search'
  | 'camera'
  | 'keyboard'
  | 'edit'
  | 'copy'
  | 'check'
  | 'warning'

const paths: Record<IconName, ReactElement> = {
  today: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 7.6 4.7" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  scan: (
    <>
      <path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16" />
      <path d="M7 12h10" />
    </>
  ),
  foods: (
    <>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </>
  ),
  meals: (
    <>
      <path d="M3.5 11h17a8.5 8.5 0 0 1-17 0Z" />
      <path d="M8 7.5c0-1.5 1-2 1-3M12 7c0-1.5 1-2 1-3M16 7.5c0-1.5 1-2 1-3" strokeLinecap="round" />
      <path d="M3 20h18" strokeLinecap="round" />
    </>
  ),
  history: (
    <>
      <path d="M5 20V12M10 20V7M15 20V14M20 20V9" strokeLinecap="round" />
    </>
  ),
  settings: (
    <>
      <path
        d="M19.3 13.1a7.6 7.6 0 0 0 0-2.2l2-1.5-2-3.4-2.3 1a7.6 7.6 0 0 0-1.9-1.1L14.7 3H10.3l-.4 2.9c-.7.2-1.3.6-1.9 1.1l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 2.2l-2 1.5 2 3.4 2.3-1c.6.5 1.2.9 1.9 1.1l.4 2.9h4.4l.4-2.9c.7-.2 1.3-.6 1.9-1.1l2.3 1 2-3.4z"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.9" />
    </>
  ),
  chevronLeft: <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />,
  chevronRight: <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" strokeLinecap="round" />
    </>
  ),
  star: (
    <path
      d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.7l5.4-.8z"
      strokeLinejoin="round"
    />
  ),
  starFilled: (
    <path
      d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.7l5.4-.8z"
      strokeLinejoin="round"
      fill="currentColor"
    />
  ),
  plus: <path d="M12 5v14M5 12h14" strokeLinecap="round" />,
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V7" strokeLinecap="round" />
      <path d="M6.5 7l.9 12.2c.1 1 .9 1.8 1.9 1.8h5.4c1 0 1.8-.8 1.9-1.8L17.5 7" strokeLinecap="round" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" strokeLinecap="round" />
    </>
  ),
  camera: (
    <>
      <path d="M3.5 8.5A2 2 0 0 1 5.5 6.5h2L9 4.5h6l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" strokeLinecap="round" />
    </>
  ),
  edit: (
    <path
      d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"
      strokeLinejoin="round"
    />
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M15.5 5.5A2 2 0 0 0 13.5 3.5h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" strokeLinecap="round" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" strokeLinecap="round" strokeLinejoin="round" />,
  warning: (
    <>
      <path d="M12 4.5 21 19.5H3Z" strokeLinejoin="round" />
      <path d="M12 10v4M12 16.8v.2" strokeLinecap="round" />
    </>
  ),
}

export function Icon({
  name,
  size = 22,
  strokeWidth = 1.7,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  )
}
