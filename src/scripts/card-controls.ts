import {HUD_BUTTON_CLASS, injectStyle, makeHudButton} from './overlay-ui'

export interface CardControlHandlers {
  onClose: () => void
  onSmaller: () => void
  onBigger: () => void
  onPrevious: () => void
  onNext: () => void
}

export interface CardControls {
  setVisible: (visible: boolean) => void
  setProgress: (index: number, total: number) => void
}

const STYLE_ID = 'card-controls-styles'

const CSS = `
  #card-close,
  #card-narration {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    z-index: 99999;
  }

  #card-close {
    bottom: 24px;
  }

  #card-narration {
    bottom: 80px;
    align-items: center;
    gap: 8px;
  }

  #card-size {
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 99999;
    gap: 8px;
  }

  #card-size .${HUD_BUTTON_CLASS} {
    padding: 10px 16px;
    letter-spacing: 0;
  }

  #card-progress {
    min-width: 4.5em;
    padding: 10px 8px;
    text-align: center;
    color: #4DFFFF;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 0.85rem;
    letter-spacing: 0.12em;
    background: rgba(11, 32, 68, 0.55);
    border-radius: 4px;
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }
`

export const createCardControls = (handlers: CardControlHandlers): CardControls => {
  injectStyle(STYLE_ID, CSS)

  const close = makeHudButton('Close', handlers.onClose, 'card-close')

  const size = document.createElement('div')
  size.id = 'card-size'
  size.append(
    makeHudButton('−', handlers.onSmaller),
    makeHudButton('+', handlers.onBigger),
  )

  const previous = makeHudButton('Prev', handlers.onPrevious)
  const next = makeHudButton('Next', handlers.onNext)
  const progress = document.createElement('span')
  progress.id = 'card-progress'

  const narration = document.createElement('div')
  narration.id = 'card-narration'
  narration.append(previous, progress, next)

  document.body.append(close, size, narration)

  let visible = false
  let total = 0

  const render = (): void => {
    close.style.display = visible ? 'block' : 'none'
    size.style.display = visible ? 'flex' : 'none'
    narration.style.display = visible && total > 0 ? 'flex' : 'none'
  }

  render()

  return {
    setVisible: (value) => {
      visible = value
      render()
    },
    setProgress: (index, count) => {
      total = count
      progress.textContent = `${Math.max(index + 1, 0)} / ${count}`
      previous.disabled = index <= 0
      render()
    },
  }
}
