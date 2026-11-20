import {ObjectLabel} from './object-label'

export type World = Parameters<typeof ObjectLabel.has>[0]
export type Eid = Parameters<typeof ObjectLabel.has>[1]

export const labelOf = (world: World, eid: Eid): string | null => (
  ObjectLabel.has(world, eid) ? String(ObjectLabel.get(world, eid).name) : null
)

export const isDescendant = (world: World, eid: Eid, ancestor: Eid): boolean => {
  let current: Eid | undefined = eid
  while (current) {
    if (current === ancestor) return true
    current = world.getParent(current)
  }
  return false
}

export const findChildWithLabel = (world: World, parent: Eid, label: string): Eid | null => {
  for (const child of world.getChildren(parent)) {
    if (labelOf(world, child) === label) return child
  }
  return null
}
