import * as ecs from '@8thwall/ecs'
import {WindowEvents} from './events'
import {injectStyle} from './overlay-ui'

interface CreditLink {
  href: string
  label: string
}

interface TeamMember {
  name: string
  role?: string
  link?: CreditLink
}

interface CreditedAsset {
  name: string
  creator: string
  link: CreditLink
}

const OVERLAY_ID = 'credits-page-overlay'
const STYLE_ID = 'credits-page-styles'
const BACK_BUTTON_ID = 'credits-back-btn'
const FADE_MS = 400
const LOAD_DELAY_MS = 350

const TEAM: TeamMember[] = [
  {name: 'Andrew Solis', role: 'Principal Investigator', link: {href: 'mailto:asolis@tacc.utexas.edu', label: 'asolis@tacc.utexas.edu'}},
  {name: 'MJ Johns', role: 'Senior UX Researcher', link: {href: 'http://www.mjjohnsdesigner.com/', label: 'mjjohnsdesigner.com'}},
  {name: 'Sanika Goyal', role: 'Experience Design Lead', link: {href: 'https://sanikagoyal.com/', label: 'sanikagoyal.com'}},
  {name: 'Ayon Das', role: 'Software Engineer', link: {href: 'https://www.linkedin.com/in/ayon-saneel-das/', label: 'linkedin.com/in/ayon-saneel-das'}},
  {name: 'Jo Wozniak', role: 'RESA IV', link: {href: 'https://tacc.utexas.edu/about/staff-directory/jo-wozniak/', label: 'tacc.utexas.edu/about/staff-directory/jo-wozniak'}},
  {name: 'Karen Heckel', role: 'Software Engineer', link: {href: 'https://www.linkedin.com/in/karen-heckel/', label: 'linkedin.com/in/karen-heckel'}},
  {name: 'Imelda Ishiekwene', role: 'UX Designer'},
  {name: 'Gloria Jang', role: 'Junior Visual/Experience Designer', link: {href: 'https://www.linkedin.com/in/minjoo-jang-056223243/', label: 'linkedin.com/in/minjoo-jang-056223243'}},
  {name: 'Pascal R Garcia'},
  {name: 'Tyler Henry'},
  {name: 'Dawn Hunter'},
]

const ASSETS: CreditedAsset[] = [
  {name: 'Music', creator: 'by Eric Matyas', link: {href: 'https://www.soundimage.org', label: 'soundimage.org \u2192'}},
  {name: 'Low Poly Sci-Fi Cyberpunk City', creator: 'by JustCreate (Licensed)', link: {href: 'https://www.fab.com/listings/c2ed30b1-8c40-4124-8c1e-08856766f4b3', label: 'View on Fab \u2192'}},
  {name: 'Low Poly Sci-Fi Cyberpunk Interior', creator: 'by JustCreate (Licensed)', link: {href: 'https://www.fab.com/listings/cb26b3c1-5ff4-4c48-9f31-c96c0dba4cfa', label: 'View on Fab \u2192'}},
]

const renderLink = ({href, label}: CreditLink): string => {
  const target = href.startsWith('mailto:') ? '' : ' target="_blank" rel="noopener"'
  return `<a href="${href}"${target} class="credit-link">${label}</a>`
}

const renderTeamMember = ({name, role, link}: TeamMember): string => `
  <div class="credit-item">
    <span class="credit-name">${name}</span>
    ${role ? `<span class="credit-role">${role}</span>` : ''}
    ${link ? renderLink(link) : ''}
  </div>`

const renderAsset = ({name, creator, link}: CreditedAsset): string => `
  <div class="asset-item">
    <span class="asset-name">${name}</span>
    <span class="asset-creator">${creator}</span>
    ${renderLink(link)}
  </div>`

const OVERLAY_HTML = `
  <div id="${OVERLAY_ID}">
    <div class="credits-grid-background"></div>
    <div class="credits-gradient-overlay"></div>
    <div class="credits-scanline"></div>
    <button class="credits-back-btn" id="${BACK_BUTTON_ID}">\u2190 Back</button>
    <div class="credits-scroll-container">
      <div class="credits-content">
        <h1 class="credits-title">Credits</h1>
        <div class="credit-section">
          <h2 class="section-title">Team</h2>
          ${TEAM.map(renderTeamMember).join('')}
        </div>
        <div class="credit-section">
          <h2 class="section-title">Assets</h2>
          ${ASSETS.map(renderAsset).join('')}
        </div>
        <div class="credit-section">
          <p class="final-message">Thank You</p>
        </div>
      </div>
    </div>
  </div>`

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap');

  :root {
    --neon-blue: #00f3ff;
    --neon-pink: #ff006e;
    --neon-purple: #8b5cf6;
    --dark-bg: #0a0a0f;
    --gradient-start: rgba(139, 92, 246, 0.1);
    --gradient-end: rgba(0, 243, 255, 0.1);
  }

  #${OVERLAY_ID} {
    position: fixed;
    inset: 0;
    z-index: 999999;
    transition: opacity 0.35s ease;
    pointer-events: auto;
    font-family: 'Share Tech Mono', monospace;
    background: var(--dark-bg);
    color: #fff;
    overflow: hidden;
    height: 100vh;
    height: 100dvh;
  }

  #${OVERLAY_ID}.hidden {
    opacity: 0;
    pointer-events: none;
  }

  #${OVERLAY_ID} * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  .credits-grid-background {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: var(--dark-bg);
    background-image:
      linear-gradient(rgba(0, 243, 255, 0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0, 243, 255, 0.03) 1px, transparent 1px);
    background-size: 50px 50px;
    animation: creditsGridMove 20s linear infinite;
    z-index: 0;
  }

  @keyframes creditsGridMove {
    0% { transform: translateY(0); }
    100% { transform: translateY(50px); }
  }

  .credits-gradient-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: radial-gradient(ellipse at top, var(--gradient-start) 0%, transparent 50%),
                radial-gradient(ellipse at bottom, var(--gradient-end) 0%, transparent 50%);
    z-index: 1;
    pointer-events: none;
  }

  .credits-scanline {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: linear-gradient(to bottom, transparent 50%, rgba(0, 243, 255, 0.03) 50%);
    background-size: 100% 4px;
    animation: creditsScan 8s linear infinite;
    z-index: 2;
    pointer-events: none;
  }

  @keyframes creditsScan {
    0% { transform: translateY(0); }
    100% { transform: translateY(100vh); }
  }

  .credits-back-btn {
    position: fixed;
    top: 24px;
    left: 24px;
    z-index: 10;
    background: rgba(0, 243, 255, 0.1);
    border: 2px solid var(--neon-blue);
    color: var(--neon-blue);
    font-family: 'Orbitron', sans-serif;
    font-size: 0.9rem;
    padding: 12px 24px;
    cursor: pointer;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    transition: all 0.3s ease;
    backdrop-filter: blur(10px);
    border-radius: 4px;
  }

  .credits-back-btn:hover {
    background: rgba(0, 243, 255, 0.2);
    box-shadow: 0 0 20px rgba(0, 243, 255, 0.4);
    transform: translateY(-2px);
  }

  .credits-back-btn:active {
    transform: translateY(0);
  }

  .credits-scroll-container {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100vh;
    height: 100dvh;
    min-height: 100vh;
    min-height: 100dvh;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
    touch-action: pan-y;
    z-index: 3;
    display: flex;
    justify-content: center;
  }

  .credits-content {
    max-width: 900px;
    width: 100%;
    text-align: center;
    padding: 120px 40px calc(140px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }

  .credits-title {
    font-family: 'Orbitron', sans-serif;
    font-size: clamp(2.5rem, 8vw, 5rem);
    font-weight: 900;
    margin-bottom: 4rem;
    background: linear-gradient(135deg, var(--neon-blue), var(--neon-purple), var(--neon-pink));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    animation: creditsGlowPulse 3s ease-in-out infinite;
    text-shadow: 0 0 40px rgba(0, 243, 255, 0.5);
  }

  @keyframes creditsGlowPulse {
    0%, 100% {
      filter: brightness(1) drop-shadow(0 0 20px rgba(0, 243, 255, 0.6));
    }
    50% {
      filter: brightness(1.2) drop-shadow(0 0 30px rgba(0, 243, 255, 0.8));
    }
  }

  .credit-section {
    margin-bottom: 6rem;
    animation: creditsFadeInUp 1s ease-out forwards;
    opacity: 0;
  }

  .credit-section:nth-child(2) { animation-delay: 0.2s; }
  .credit-section:nth-child(3) { animation-delay: 0.4s; }
  .credit-section:nth-child(4) { animation-delay: 0.6s; }
  .credit-section:nth-child(5) { animation-delay: 0.8s; }

  @keyframes creditsFadeInUp {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .section-title {
    font-family: 'Orbitron', sans-serif;
    font-size: clamp(1.5rem, 4vw, 2.5rem);
    font-weight: 700;
    color: var(--neon-blue);
    margin-bottom: 2rem;
    text-transform: uppercase;
    letter-spacing: 0.15em;
    position: relative;
    display: inline-block;
  }

  .section-title::before,
  .section-title::after {
    content: '//';
    color: var(--neon-pink);
    font-size: 0.8em;
    opacity: 0.6;
  }

  .section-title::before {
    margin-right: 1rem;
  }

  .section-title::after {
    margin-left: 1rem;
  }

  .credit-item {
    margin-bottom: 2.5rem;
    font-size: clamp(1rem, 2.5vw, 1.25rem);
    line-height: 1.8;
  }

  .credit-name {
    color: #fff;
    font-weight: 700;
    font-size: 1.1em;
    display: block;
    margin-bottom: 0.3rem;
  }

  .credit-role {
    color: var(--neon-purple);
    font-style: italic;
    font-size: 0.9em;
    display: block;
    margin-bottom: 0.3rem;
  }

  .credit-link {
    color: var(--neon-blue);
    text-decoration: none;
    font-size: 0.85em;
    transition: all 0.3s ease;
    display: inline-block;
    border-bottom: 1px solid transparent;
  }

  .credit-link:hover {
    color: var(--neon-pink);
    border-bottom-color: var(--neon-pink);
    text-shadow: 0 0 10px rgba(255, 0, 110, 0.5);
  }

  .asset-item {
    margin-bottom: 2rem;
    padding: 1.5rem;
    background: rgba(139, 92, 246, 0.05);
    border: 1px solid rgba(0, 243, 255, 0.2);
    border-radius: 8px;
    transition: all 0.3s ease;
  }

  .asset-item:hover {
    background: rgba(139, 92, 246, 0.1);
    border-color: rgba(0, 243, 255, 0.4);
    transform: translateY(-2px);
    box-shadow: 0 10px 30px rgba(0, 243, 255, 0.2);
  }

  .asset-name {
    color: #fff;
    font-size: 1.1em;
    font-weight: 700;
    margin-bottom: 0.5rem;
    display: block;
  }

  .asset-creator {
    color: var(--neon-purple);
    font-size: 0.9em;
    display: block;
    margin-bottom: 0.5rem;
  }

  .final-message {
    margin-top: 6rem;
    font-family: 'Orbitron', sans-serif;
    font-size: clamp(1.5rem, 4vw, 2.5rem);
    font-weight: 700;
    color: var(--neon-pink);
    text-transform: uppercase;
    letter-spacing: 0.2em;
    animation: creditsGlowPulse 2s ease-in-out infinite;
  }

  @media (max-width: 1200px) {
    .credits-content {
      max-width: 700px;
      padding: 110px 40px calc(120px + env(safe-area-inset-bottom));
    }
  }

  @media (max-width: 768px) {
    .credits-content {
      max-width: 600px;
      padding: 100px 30px calc(100px + env(safe-area-inset-bottom));
    }

    .section-title::before,
    .section-title::after {
      display: none;
    }

    .credits-back-btn {
      top: 16px;
      left: 16px;
      padding: 10px 20px;
      font-size: 0.8rem;
    }

    .credit-section {
      margin-bottom: 5rem;
    }

    .credit-item {
      margin-bottom: 2rem;
    }
  }

  @media (max-width: 480px) {
    .credits-content {
      max-width: 100%;
      padding: 90px 24px calc(90px + env(safe-area-inset-bottom));
    }

    .credits-back-btn {
      padding: 8px 16px;
      font-size: 0.75rem;
    }

    .asset-item {
      padding: 1rem;
    }

    .credit-section {
      margin-bottom: 4rem;
    }

    .credit-item {
      margin-bottom: 1.8rem;
    }
  }

`

ecs.registerComponent({
  name: 'credits-page',
  schema: {
    backSpaceName: ecs.string,
  },
  schemaDefaults: {
    backSpaceName: 'Default',
  },
  stateMachine: ({world, eid, schemaAttribute}) => {
    const toShowing = ecs.defineTrigger()
    const toHidden = ecs.defineTrigger()

    const requestShow = (): void => toShowing.trigger()

    const closeOverlay = (): void => {
      const overlay = document.getElementById(OVERLAY_ID)
      if (overlay) {
        overlay.classList.add('hidden')
        setTimeout(() => overlay.remove(), FADE_MS)
      }
      document.body.style.overflow = ''

      const {backSpaceName} = schemaAttribute.get(eid)
      setTimeout(() => world.spaces.loadSpace(backSpaceName), LOAD_DELAY_MS)

      window.dispatchEvent(new CustomEvent(WindowEvents.CREDITS_CLOSED))
      toHidden.trigger()
    }

    ecs.defineState('hidden')
      .initial()
      .onEnter(() => window.addEventListener(WindowEvents.SHOW_CREDITS, requestShow))
      .onExit(() => window.removeEventListener(WindowEvents.SHOW_CREDITS, requestShow))
      .onTrigger(toShowing, 'showing')

    ecs.defineState('showing')
      .onEnter(() => {
        if (document.getElementById(OVERLAY_ID)) return
        injectStyle(STYLE_ID, CSS)
        document.body.insertAdjacentHTML('beforeend', OVERLAY_HTML)
        document.body.style.overflow = 'hidden'

        const scroller = document.querySelector<HTMLElement>('.credits-scroll-container')
        if (scroller) scroller.scrollTop = 0

        document.getElementById(BACK_BUTTON_ID)?.addEventListener('click', closeOverlay)
      })
      .onTrigger(toHidden, 'hidden')
  },
})
