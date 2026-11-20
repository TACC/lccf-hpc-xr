import * as ecs from '@8thwall/ecs'
import {WorldEvents} from './events'
import {Eid, isDescendant, labelOf} from './scene-utils'

interface TouchData {
  target?: Eid
  targetEid?: Eid
  position?: {x: number, y: number}
  vx?: number
  vy?: number
  speed?: number
}

type Hit = {kind: 'audio', eid: Eid} | {kind: 'model'} | null

const cleanups = new Map<Eid, () => void>()

const hitEntity = (data: TouchData | undefined): Eid | undefined => data?.target ?? data?.targetEid

ecs.registerComponent({
  name: 'unified-input-controller',
  schema: {
    targetEid: ecs.eid,
    blockDragLabel: ecs.string,
    modelLabel: ecs.string,
    audioEventName: ecs.string,
  },
  schemaDefaults: {
    blockDragLabel: 'audio',
    modelLabel: 'model',
    audioEventName: WorldEvents.PLAY_AUDIO_TRIGGER,
  },
  add: (world, component) => {
    type Listener = Parameters<typeof world.events.addListener>[2]

    const {eid} = component
    const {targetEid, blockDragLabel, modelLabel, audioEventName} = component.schema
    const target = targetEid || eid
    const globalId = world.events.globalId

    let dragging = false
    let pressedAudio: Eid | null = null
    let last = {x: 0, y: 0}

    const classify = (hit: Eid): Hit => {
      let result: Hit = null
      let current: Eid | undefined = hit
      while (current) {
        const label = labelOf(world, current)
        if (label === blockDragLabel) return {kind: 'audio', eid: current}
        if (label === modelLabel) result = {kind: 'model'}
        if (current === target) break
        current = world.getParent(current)
      }
      return result
    }

    const setDragging = (value: boolean): void => {
      dragging = value
      world.events.dispatch(target, WorldEvents.DRAG_STATE, {active: value})
    }

    const onTouchStart: Listener = (event) => {
      const data = event.data as TouchData | undefined
      const hit = hitEntity(data)
      const position = data?.position
      if (!hit || !position || !isDescendant(world, hit, target)) return

      const result = classify(hit)
      if (result?.kind === 'audio') {
        pressedAudio = result.eid
        setDragging(false)
      } else if (result?.kind === 'model') {
        last = {x: position.x, y: position.y}
        setDragging(true)
        world.events.dispatch(globalId, WorldEvents.DRAG_START, {targetEid: target, x: position.x, y: position.y})
      }
    }

    const onTouchMove: Listener = (event) => {
      if (!dragging) return
      const position = (event.data as TouchData | undefined)?.position
      if (!position) return
      const deltaX = position.x - last.x
      const deltaY = position.y - last.y
      last = {x: position.x, y: position.y}
      world.events.dispatch(globalId, WorldEvents.DRAG, {
        targetEid: target, deltaX, deltaY, x: position.x, y: position.y,
      })
    }

    const onTouchEnd: Listener = (event) => {
      const data = event.data as TouchData | undefined

      if (pressedAudio && !dragging) {
        const releasedOn = hitEntity(data)
        if (releasedOn && isDescendant(world, releasedOn, pressedAudio)) {
          world.events.dispatch(pressedAudio, audioEventName, {sourceEid: eid})
        }
      }

      if (dragging) {
        world.events.dispatch(globalId, WorldEvents.DRAG_END, {
          targetEid: target,
          x: data?.position?.x ?? last.x,
          y: data?.position?.y ?? last.y,
          vx: data?.vx || 0,
          vy: data?.vy || 0,
          speed: data?.speed || 0,
        })
        setDragging(false)
      }

      dragging = false
      pressedAudio = null
    }

    world.events.addListener(globalId, ecs.input.SCREEN_TOUCH_START, onTouchStart)
    world.events.addListener(globalId, ecs.input.SCREEN_TOUCH_MOVE, onTouchMove)
    world.events.addListener(globalId, ecs.input.SCREEN_TOUCH_END, onTouchEnd)

    cleanups.set(eid, () => {
      world.events.removeListener(globalId, ecs.input.SCREEN_TOUCH_START, onTouchStart)
      world.events.removeListener(globalId, ecs.input.SCREEN_TOUCH_MOVE, onTouchMove)
      world.events.removeListener(globalId, ecs.input.SCREEN_TOUCH_END, onTouchEnd)
    })
  },
  remove: (world, component) => {
    cleanups.get(component.eid)?.()
    cleanups.delete(component.eid)
  },
})
