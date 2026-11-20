import * as ecs from '@8thwall/ecs'
import {NarrationStepData, CardEventData, StopAllAudioData, WorldEvents} from './events'
import {NARRATION} from './narration-content'
import {Eid, findChildWithLabel, isDescendant} from './scene-utils'

const TEXT_LABEL = 'text'
const STEP_DEBOUNCE_MS = 250
const FULL_SIZE_MAX_CHARS = 200
const DEFAULT_FONT_SIZE = 6

const fittedFontSize = (baseSize: number, text: string): number => {
  if (text.length <= FULL_SIZE_MAX_CHARS) return baseSize
  return Math.round(baseSize * Math.sqrt(FULL_SIZE_MAX_CHARS / text.length) * 10) / 10
}

ecs.registerComponent({
  name: 'play-audio',
  schema: {
    type: ecs.string,
    mode: ecs.string,
    triggerEventName: ecs.string,
  },
  schemaDefaults: {
    type: 'heatsink',
    mode: 'technical',
    triggerEventName: WorldEvents.PLAY_AUDIO_TRIGGER,
  },
  stateMachine: ({world, eid, schemaAttribute}) => {
    const {type, mode, triggerEventName} = schemaAttribute.get(eid)
    const content = NARRATION[type]
    const isAnalogy = mode === 'analogy'
    const segments = content ? (isAnalogy ? content.analogy : content.technical) : []
    const fileSuffix = isAnalogy ? '-analogy' : ''
    const globalId = world.events.globalId

    let index = -1
    let lastStepAt = 0
    let initialText: string | null = null
    let baseFontSize = DEFAULT_FONT_SIZE

    const textEntity = (): Eid | null => {
      const parent = world.getParent(eid)
      return parent ? findChildWithLabel(world, parent, TEXT_LABEL) : null
    }

    const setText = (text: string): void => {
      const target = textEntity()
      if (!target) return
      if (initialText === null) {
        const ui = ecs.Ui.get(world, target)
        initialText = String(ui.text ?? '')
        baseFontSize = Number(ui.fontSize) || DEFAULT_FONT_SIZE
      }
      const fontSize = fittedFontSize(baseFontSize, text)
      ecs.Ui.mutate(world, target, (cursor) => {
        cursor.text = text
        cursor.fontSize = fontSize
      })
    }

    const stopAudio = (): void => {
      if (ecs.Audio.has(world, eid)) ecs.Audio.remove(world, eid)
    }

    const report = (): void => {
      world.events.dispatch(globalId, WorldEvents.NARRATION_CHANGED, {sourceEid: eid, index, total: segments.length})
    }

    const show = (next: number): void => {
      index = next
      world.events.dispatch(globalId, WorldEvents.STOP_ALL_AUDIO, {excludeEid: eid})
      setText(segments[index])
      stopAudio()
      ecs.Audio.set(world, eid, {
        url: `assets/audio/${content!.audioBase}${fileSuffix}-${index + 1}.mp3`,
        volume: 1,
        loop: false,
        paused: false,
        positional: false,
      })
      report()
    }

    const step = (direction: number): void => {
      if (!segments.length) return
      const now = Date.now()
      if (now - lastStepAt < STEP_DEBOUNCE_MS) return
      lastStepAt = now
      show(direction < 0 ? Math.max(index - 1, 0) : (index + 1) % segments.length)
    }

    const reset = (): void => {
      stopAudio()
      if (index >= 0 && initialText !== null) setText(initialText)
      index = -1
      report()
    }

    const isInCard = (data: CardEventData | undefined): boolean => (
      data?.rootEid != null && isDescendant(world, eid, data.rootEid as Eid)
    )

    return ecs.defineState('on')
      .listen(eid, triggerEventName || WorldEvents.PLAY_AUDIO_TRIGGER, () => step(1))
      .listen(globalId, WorldEvents.NARRATION_STEP, (event) => {
        const data = event.data as NarrationStepData | undefined
        if (data && isInCard(data)) step(data.direction)
      })
      .listen(globalId, WorldEvents.CARD_OPENED, (event) => {
        if (isInCard(event.data as CardEventData | undefined)) report()
      })
      .listen(globalId, WorldEvents.CARD_CLOSED, (event) => {
        if (isInCard(event.data as CardEventData | undefined)) reset()
      })
      .listen(globalId, WorldEvents.STOP_ALL_AUDIO, (event) => {
        if ((event.data as StopAllAudioData | undefined)?.excludeEid !== eid) stopAudio()
      })
      .initial()
  },
})