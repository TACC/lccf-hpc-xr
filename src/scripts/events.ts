export const WorldEvents = {
  PLAY_AUDIO_TRIGGER: 'play-audio-trigger',
  STOP_ALL_AUDIO: 'stop-all-audio',
  NARRATION_STEP: 'narration-step',
  NARRATION_CHANGED: 'narration-changed',
  CARD_OPENED: 'card-opened',
  CARD_CLOSED: 'card-closed',
  DRAG_START: 'on-drag-start',
  DRAG: 'on-drag',
  DRAG_END: 'on-drag-end',
  DRAG_STATE: 'drag-state',
} as const

export const WindowEvents = {
  SHOW_CREDITS: 'show-credits',
  CREDITS_CLOSED: 'credits-closed',
  SPLASH_VISIBLE: 'splash-visible',
  SPLASH_HIDDEN: 'splash-hidden',
} as const

export interface CardEventData {
  rootEid: unknown
}

export interface NarrationStepData extends CardEventData {
  direction: number
}

export interface NarrationChangedData {
  sourceEid: unknown
  index: number
  total: number
}

export interface StopAllAudioData {
  excludeEid?: unknown
}
