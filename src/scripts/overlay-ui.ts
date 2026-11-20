export const HUD_BUTTON_CLASS = 'hud-btn'

const HUD_STYLE_ID = 'hud-button-styles'
const TOUCH_THEN_CLICK_WINDOW_MS = 600

const HUD_CSS = `
  .${HUD_BUTTON_CLASS} {
    background: rgba(77, 255, 255, 0.1);
    border: 1.5px solid #4DFFFF;
    color: #4DFFFF;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 0.85rem;
    padding: 10px 22px;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    transition: all 0.25s ease;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border-radius: 4px;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
  }

  .${HUD_BUTTON_CLASS}:hover,
  .${HUD_BUTTON_CLASS}:active {
    background: rgba(77, 255, 255, 0.22);
    box-shadow: 0 0 18px rgba(77, 255, 255, 0.45);
  }

  .${HUD_BUTTON_CLASS}:disabled {
    opacity: 0.35;
    box-shadow: none;
    cursor: default;
  }
`

export const injectStyle = (id: string, css: string): void => {
  if (document.getElementById(id)) return
  const style = document.createElement('style')
  style.id = id
  style.textContent = css
  document.head.appendChild(style)
}

export const makeHudButton = (label: string, onTap: () => void, id?: string): HTMLButtonElement => {
  injectStyle(HUD_STYLE_ID, HUD_CSS)

  const button = document.createElement('button')
  button.className = HUD_BUTTON_CLASS
  button.textContent = label
  if (id) button.id = id

  let lastTouchAt = 0
  for (const type of ['touchstart', 'pointerdown', 'pointerup']) {
    button.addEventListener(type, (e) => e.stopPropagation())
  }
  button.addEventListener('touchend', (e) => {
    e.preventDefault()
    e.stopPropagation()
    lastTouchAt = performance.now()
    if (!button.disabled) onTap()
  }, {passive: false})
  button.addEventListener('click', (e) => {
    e.stopPropagation()
    if (performance.now() - lastTouchAt < TOUCH_THEN_CLICK_WINDOW_MS) return
    if (!button.disabled) onTap()
  })

  return button
}
