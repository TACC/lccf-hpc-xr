import {injectStyle} from './overlay-ui'

export type HintId = 'rotate' | 'listen'

export interface InteractionHints {
  show: () => void
  hide: () => void
  complete: (id: HintId) => void
}

const STYLE_ID = 'interaction-hints-styles'
const PANEL_ID = 'interaction-hints'
const VISIBLE_MS = 7000

const HINTS: Array<{id: HintId, icon: string, text: string}> = [
  {id: 'rotate', icon: '↻', text: 'Drag the model to spin it'},
  {id: 'listen', icon: '♪', text: 'Tap the speaker panel or use Prev / Next to listen'},
]

const CSS = `
  #${PANEL_ID} {
    position: fixed;
    top: calc(16px + env(safe-area-inset-top));
    left: 50%;
    transform: translate(-50%, -8px);
    z-index: 99999;
    box-sizing: border-box;
    width: calc(100vw - 24px);
    max-width: 640px;
    padding: 12px 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: rgba(11, 32, 68, 0.7);
    border: 1.5px solid #4DFFFF;
    border-radius: 4px;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    color: #4DFFFF;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 0.8rem;
    letter-spacing: 0.06em;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.4s ease, transform 0.4s ease;
  }

  #${PANEL_ID}.visible {
    opacity: 1;
    transform: translate(-50%, 0);
  }

  #${PANEL_ID} .hint-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  #${PANEL_ID} .hint-icon {
    font-size: 1.1rem;
    width: 1.2em;
    text-align: center;
  }
`

export const createInteractionHints = (): InteractionHints => {
  injectStyle(STYLE_ID, CSS)

  const panel = document.createElement('div')
  panel.id = PANEL_ID

  const rows = new Map<HintId, HTMLDivElement>()
  for (const {id, icon, text} of HINTS) {
    const row = document.createElement('div')
    row.className = 'hint-row'
    const iconEl = document.createElement('span')
    iconEl.className = 'hint-icon'
    iconEl.textContent = icon
    const textEl = document.createElement('span')
    textEl.textContent = text
    row.append(iconEl, textEl)
    panel.append(row)
    rows.set(id, row)
  }
  document.body.append(panel)

  const done = new Set<HintId>()
  let timer = 0

  const hide = (): void => {
    window.clearTimeout(timer)
    panel.classList.remove('visible')
  }

  return {
    show: () => {
      if (done.size === rows.size) return
      for (const [id, row] of rows) row.style.display = done.has(id) ? 'none' : 'flex'
      panel.classList.add('visible')
      window.clearTimeout(timer)
      timer = window.setTimeout(hide, VISIBLE_MS)
    },
    hide,
    complete: (id) => {
      if (done.has(id)) return
      done.add(id)
      const row = rows.get(id)
      if (row) row.style.display = 'none'
      if (done.size === rows.size) hide()
    },
  }
}