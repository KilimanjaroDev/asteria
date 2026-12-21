import type * as ThreeModule from 'three'

type Three = typeof ThreeModule
type Bone = ThreeModule.Object3D

/** How much longer or shorter the legs are at the ends of the slider, as a share of the height of the hips. */
const LEG_RANGE = 0.07

const LEG_BONES = /^(thigh|calf)_[lr]$/
const TRUNK_BONES = /^(pelvis|spine_0[123])$/

/**
 * Longer or shorter legs on a body of the same height: what the legs gain the trunk gives up, and the other
 * way round. The feet, the head and the arms keep their size, and the shoulders and the head their place.
 *
 * Each bone of the legs and the trunk is stretched along itself, for the skin and for all that is worn on it, so
 * neither the models nor the clothes need shapes of their own. The joints move with it only between `place` and
 * `restore`, because the clips write the bones too.
 */
export type LegLength = {
  /** -1 for the shortest legs, 1 for the longest. */
  set: (amount: number) => void
  /** Stretches everything that hangs on the figure. Call when hair or clothes have come. */
  adopt: () => void
  /** Moves the joints to their new places, on top of the running clip. */
  place: () => void
  /** Gives the joints back as the clip left them. */
  restore: () => void
  /** How many times longer a bone is. */
  stretchOf: (bone: Bone) => number
  /** Metres the hips stand higher than in the model's rest shape. */
  rise: () => number
  /** The height in the rest shape that has moved to this height. */
  toRest: (height: number) => number
}

export function createLegLength(THREE: Three, model: ThreeModule.Object3D): LegLength | undefined {
  // Everything is measured in the rest pose, in the model's own space.
  model.updateMatrixWorld(true)
  const toModel = model.matrixWorld.clone().invert()
  const heightOf = (bone: Bone) => bone.getWorldPosition(new THREE.Vector3()).applyMatrix4(toModel).y
  const find = (name: string) => model.getObjectByName(name)
  const [pelvis, neck, thigh, foot] = ['pelvis', 'neck_01', 'thigh_l', 'foot_l'].map(find)
  if (!pelvis || !neck || !thigh || !foot) return undefined

  const stretched: { bone: Bone; isLeg: boolean }[] = []
  model.traverse((bone) => {
    if (LEG_BONES.test(bone.name)) stretched.push({ bone, isLeg: true })
    else if (TRUNK_BONES.test(bone.name)) stretched.push({ bone, isLeg: false })
  })
  const isLegBone = new Map(stretched.map(({ bone, isLeg }) => [bone, isLeg]))
  /** The joints that sit on a stretched bone; bones run along their own Y axis. */
  const joints = stretched.flatMap(({ bone, isLeg }) => bone.children.map((child) => ({ child, isLeg, y: child.position.y })))

  const hipHeight = heightOf(thigh)
  const legSpan = hipHeight - heightOf(foot)
  // The part of the way from the hips to the neck that the stretch of the trunk changes.
  let trunkSpan = 0
  for (let bone: Bone = neck; bone !== pelvis && bone.parent; bone = bone.parent) {
    const along = new THREE.Vector3(0, 1, 0).transformDirection(bone.parent.matrixWorld).transformDirection(toModel)
    trunkSpan += bone.position.y * along.y
  }

  let legs = 1
  let trunk = 1
  let rise = 0

  const skeletons = new Map<ThreeModule.Skeleton, ThreeModule.Matrix4[]>()
  const stretch = new THREE.Matrix4()
  function fitSkeleton(skeleton: ThreeModule.Skeleton, inverses: readonly ThreeModule.Matrix4[]) {
    skeleton.bones.forEach((bone, i) => {
      const isLeg = isLegBone.get(bone)
      if (isLeg === undefined) return
      stretch.makeScale(1, isLeg ? legs : trunk, 1)
      skeleton.boneInverses[i].multiplyMatrices(stretch, inverses[i])
    })
  }

  function adopt() {
    model.traverse((object) => {
      if (!(object instanceof THREE.SkinnedMesh) || skeletons.has(object.skeleton)) return
      const { skeleton } = object
      const inverses = skeleton.boneInverses
      skeletons.set(skeleton, inverses)
      // Several skeletons may share one list.
      skeleton.boneInverses = inverses.map((inverse) => inverse.clone())
      fitSkeleton(skeleton, inverses)
    })
  }
  adopt()

  return {
    set(amount) {
      const wanted = amount * LEG_RANGE * hipHeight
      if (wanted === rise) return
      rise = wanted
      legs = 1 + rise / legSpan
      trunk = 1 - rise / trunkSpan
      for (const [skeleton, inverses] of skeletons) fitSkeleton(skeleton, inverses)
    },
    adopt,
    place() {
      for (const joint of joints) {
        joint.y = joint.child.position.y
        joint.child.position.y *= joint.isLeg ? legs : trunk
      }
    },
    restore() {
      for (const { child, y } of joints) child.position.y = y
    },
    stretchOf(bone) {
      const isLeg = isLegBone.get(bone)
      return isLeg === undefined ? 1 : isLeg ? legs : trunk
    },
    rise: () => rise,
    toRest(height) {
      const fromHips = height - hipHeight - rise
      return hipHeight + fromHips / (fromHips > 0 ? trunk : legs)
    },
  }
}
