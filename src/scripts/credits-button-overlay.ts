import * as ecs from '@8thwall/ecs'
import {WindowEvents} from './events'
import {injectStyle, makeHudButton} from './overlay-ui'

const BUTTON_ID = 'ui-credits-button'
const STYLE_ID = 'ui-credits-button-styles'
const APPEAR_DELAY_MS = 500

const CSS = `
  #${BUTTON_ID} {
    position: fixed;
    bottom: 24px;
    left: 24px;
    z-index: 99999;
  }

  #${BUTTON_ID}.hidden {
    opacity: 0;
    pointer-events: none;
    transform: translateY(10px);
  }
`

const cleanups = new Map<unknown, () => void>()

ecs.registerComponent({
  name: 'credits-button-overlay',
  add: (world, component) => {
    let button: HTMLButtonElement | null = null

    const show = (): void => button?.classList.remove('hidden')

    const openCredits = (): void => {
      window.dispatchEvent(new CustomEvent(WindowEvents.SHOW_CREDITS))
      button?.classList.add('hidden')
    }

    const timer = window.setTimeout(() => {
      injectStyle(STYLE_ID, CSS)
      document.getElementById(BUTTON_ID)?.remove()
      button = makeHudButton('Credits', openCredits, BUTTON_ID)
      document.body.appendChild(button)
    }, APPEAR_DELAY_MS)

    window.addEventListener(WindowEvents.CREDITS_CLOSED, show)
    window.addEventListener(WindowEvents.SPLASH_HIDDEN, show)

    cleanups.set(component.eid, () => {
      window.clearTimeout(timer)
      button?.remove()
      window.removeEventListener(WindowEvents.CREDITS_CLOSED, show)
      window.removeEventListener(WindowEvents.SPLASH_HIDDEN, show)
    })
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})
