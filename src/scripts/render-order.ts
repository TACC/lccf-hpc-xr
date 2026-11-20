import * as ecs from '@8thwall/ecs'

ecs.registerComponent({
  name: 'render-order',
  schema: {
    order: ecs.i32,
  },
  schemaDefaults: {
    order: 1,
  },
  tick: (world, component) => {
    const object = world.three.entityToObject.get(component.eid)
    if (!object) return
    const {order} = component.schema
    object.traverse((child) => {
      child.renderOrder = order
    })
  },
})
