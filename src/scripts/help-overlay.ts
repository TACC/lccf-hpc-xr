import * as ecs from '@8thwall/ecs'
import {WindowEvents} from './events'
import {HUD_BUTTON_CLASS, injectStyle, makeHudButton} from './overlay-ui'

interface HelpStep {
  title: string
  body: string
}

const BUTTON_ID = 'ui-help-button'
const OVERLAY_ID = 'help-overlay'
const STYLE_ID = 'help-overlay-styles'
const APPEAR_DELAY_MS = 500

const chip = (label: string): string => `<span class="help-chip">${label}</span>`

const STEPS: HelpStep[] = [
  {title: 'Scan', body: 'Point your camera at a SuperCity image to open its card.'},
  {title: 'Spin', body: 'Drag the 3D model with your finger to turn it around.'},
  {title: 'Resize', body: `Use ${chip('−')} ${chip('+')} to make the card smaller or bigger.`},
  {title: 'Listen', body: `Tap the speaker panel or use ${chip('Prev')} ${chip('Next')} to play the narration and read along.`},
  {title: 'Move on', body: `Tap ${chip('Close')} when you are done, then scan the next image.`},
]

const CSS = `
  #${BUTTON_ID} {
    position: fixed;
    top: calc(16px + env(safe-area-inset-top));
    right: 16px;
    z-index: 99999;
  }

  #${BUTTON_ID}.hidden {
    opacity: 0;
    pointer-events: none;
  }

  #${OVERLAY_ID} {
    position: fixed;
    inset: 0;
    z-index: 999998;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    box-sizing: border-box;
    background: rgba(5, 10, 25, 0.75);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
    touch-action: manipulation;
  }

  #${OVERLAY_ID}.visible {
    opacity: 1;
    pointer-events: auto;
  }

  #${OVERLAY_ID} .help-panel {
    width: 100%;
    max-width: 460px;
    max-height: 100%;
    overflow-y: auto;
    box-sizing: border-box;
    padding: 24px 20px 20px;
    background: linear-gradient(180deg, #3A3249 0%, #0B2044 100%);
    border: 1.5px solid #4DFFFF;
    border-radius: 6px;
    color: #eaf7ff;
    font-family: Inter, system-ui, sans-serif;
    transform: translateY(12px);
    transition: transform 0.3s ease;
  }

  #${OVERLAY_ID}.visible .help-panel {
    transform: translateY(0);
  }

  #${OVERLAY_ID} .help-title {
    margin: 0 0 18px;
    color: #4DFFFF;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 1.1rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    text-align: center;
  }

  #${OVERLAY_ID} .help-steps {
    list-style: none;
    margin: 0 0 20px;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  #${OVERLAY_ID} .help-step {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }

  #${OVERLAY_ID} .help-number {
    flex: none;
    width: 28px;
    height: 28px;
    border: 1.5px solid #4DFFFF;
    border-radius: 50%;
    color: #4DFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 0.85rem;
  }

  #${OVERLAY_ID} .help-step-title {
    display: block;
    margin-bottom: 2px;
    color: #4DFFFF;
    font-weight: 700;
    font-size: 0.95rem;
  }

  #${OVERLAY_ID} .help-step-body {
    font-size: 0.9rem;
    line-height: 1.5;
  }

  #${OVERLAY_ID} .help-chip {
    display: inline-block;
    padding: 1px 8px;
    margin: 0 1px;
    border: 1px solid #4DFFFF;
    border-radius: 3px;
    background: rgba(77, 255, 255, 0.1);
    color: #4DFFFF;
    font-family: 'Orbitron', 'Share Tech Mono', monospace;
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  #${OVERLAY_ID} .help-done {
    display: block;
    margin: 0 auto;
  }

  #${OVERLAY_ID} .help-done.${HUD_BUTTON_CLASS} {
    padding: 10px 32px;
  }
`

const PANEL_HTML = `
  <div class="help-panel" role="dialog" aria-label="How to explore">
    <h2 class="help-title">How to explore</h2>
    <ol class="help-steps">
      ${STEPS.map((step, i) => `
        <li class="help-step">
          <span class="help-number">${i + 1}</span>
          <span class="help-step-body">
            <span class="help-step-title">${step.title}</span>
            ${step.body}
          </span>
        </li>`).join('')}
    </ol>
  </div>`

const cleanups = new Map<unknown, () => void>()

ecs.registerComponent({
  name: 'help-overlay',
  add: (world, component) => {
    let button: HTMLButtonElement | null = null
    let overlay: HTMLDivElement | null = null

    const closeHelp = (): void => overlay?.classList.remove('visible')

    const buildOverlay = (): HTMLDivElement => {
      const el = document.createElement('div')
      el.id = OVERLAY_ID
      el.innerHTML = PANEL_HTML
      const done = makeHudButton('Got it', closeHelp)
      done.classList.add('help-done')
      el.querySelector('.help-panel')?.append(done)
      for (const type of ['touchstart', 'touchend', 'pointerdown', 'pointerup']) {
        el.addEventListener(type, (e) => e.stopPropagation())
      }
      el.addEventListener('click', (e) => {
        e.stopPropagation()
        if (e.target === el) closeHelp()
      })
      document.body.appendChild(el)
      return el
    }

    const openHelp = (): void => {
      overlay ??= buildOverlay()
      overlay.classList.add('visible')
    }

    const showButton = (): void => button?.classList.remove('hidden')

    const hideButton = (): void => {
      closeHelp()
      button?.classList.add('hidden')
    }

    const timer = window.setTimeout(() => {
      injectStyle(STYLE_ID, CSS)
      document.getElementById(BUTTON_ID)?.remove()
      document.getElementById(OVERLAY_ID)?.remove()
      button = makeHudButton('Help', openHelp, BUTTON_ID)
      document.body.appendChild(button)
    }, APPEAR_DELAY_MS)

    window.addEventListener(WindowEvents.SHOW_CREDITS, hideButton)
    window.addEventListener(WindowEvents.CREDITS_CLOSED, showButton)
    window.addEventListener(WindowEvents.SPLASH_HIDDEN, showButton)

    cleanups.set(component.eid, () => {
      window.clearTimeout(timer)
      button?.remove()
      overlay?.remove()
      window.removeEventListener(WindowEvents.SHOW_CREDITS, hideButton)
      window.removeEventListener(WindowEvents.CREDITS_CLOSED, showButton)
      window.removeEventListener(WindowEvents.SPLASH_HIDDEN, showButton)
    })
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})