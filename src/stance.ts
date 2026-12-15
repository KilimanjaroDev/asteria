import type * as ThreeModule from 'three'

type Three = typeof ThreeModule
type Range = readonly [number, number]
type Bone = ThreeModule.Object3D

/**
 * The relaxed way the full-height figure stands. It rests on one leg, now and
 * then shifts its weight to the other, and sometimes puts a hand on its hip.
 *
 * The pose is worked out from the figure's present shape, not recorded: the
 * feet stay where they are, the legs reach for them, and the arms hang beside
 * the body, or rest on it, however wide it is.
 */
export type Stance = {
  /** Reads how wide the body is. Call whenever its shape changes. */
  measure: () => void
  update: (deltaSeconds: number) => void
  /**
   * Poses the bones on top of the running clip. `closeUp` (0 to 1) calms the
   * sway, so the face stays in view. `fat` (0 to 1) widens the stance. Returns
   * how far the body was raised, in the model's metres.
   */
  apply: (closeUp: number, fat: number) => number
  /** Gives the bones back as the clip left them. */
  restore: () => void
}

/** Seconds between two changes of pose, and the length of one. */
const CHANGE_GAP: Range = [6, 12]
const FIRST_CHANGE: Range = [3, 5]
const SHIFT_SECONDS = 1.9
const HAND_SECONDS = 1.5
const HAND_ON_HIP_CHANCE = 0.55

/** Metres from the middle to each ankle, for a slim and for the heaviest body. */
const FOOT_SPREAD: Range = [0.115, 0.185]
/** Metres the hips move over the standing leg. */
const HIP_SHIFT = 0.05
/** Radians the hips tilt, the chest tilts back, and both turn. */
const HIP_TILT = 0.075
const CHEST_TILT = 0.05
const TWIST = 0.05
/** Share of its full length that the standing leg reaches. */
const LEG_REACH = 0.997
/** Metres the free foot stands in front of the other. */
const FOOT_STEP = 0.035
const TOES_OUT = 0.1

/** Radians each finger joint bends when the hand hangs. */
const FINGER_CURL = { index: 0.16, middle: 0.22, ring: 0.28, pinky: 0.3 } as const

type Side = 1 | -1
type Tween = { from: number; to: number; age: number; seconds: number }

function between([min, max]: Range) {
  return min + Math.random() * (max - min)
}

function tweenValue({ from, to, age, seconds }: Tween) {
  const t = Math.min(age / seconds, 1)
  return from + (to - from) * t * t * t * (t * (t * 6 - 15) + 10)
}

function startTween(tween: Tween, to: number) {
  tween.from = tweenValue(tween)
  tween.to = to
  tween.age = 0
}

export function createStance(THREE: Three, model: ThreeModule.Object3D, body: ThreeModule.SkinnedMesh): Stance | undefined {
  const { clamp, lerp } = THREE.MathUtils
  const find = (name: string) => model.getObjectByName(name)

  // Everything is worked out in the model's own space: +Y up, +Z forward, and
  // the figure's left at +X.
  const step = new THREE.Vector3()
  function placeOf(bone: Bone, out = new THREE.Vector3()) {
    out.copy(bone.position)
    for (let parent = bone.parent; parent && parent !== model; parent = parent.parent) {
      out.multiply(parent.scale).applyQuaternion(parent.quaternion).add(parent.position)
    }
    return out
  }
  function turnOf(bone: Bone, out = new THREE.Quaternion()) {
    out.copy(bone.quaternion)
    for (let parent = bone.parent; parent && parent !== model; parent = parent.parent) out.premultiply(parent.quaternion)
    return out
  }
  const parentTurn = new THREE.Quaternion()
  function setTurn(bone: Bone, turn: ThreeModule.Quaternion) {
    if (bone.parent && bone.parent !== model) turnOf(bone.parent, parentTurn).invert()
    else parentTurn.identity()
    bone.quaternion.copy(parentTurn).multiply(turn)
  }
  function turnBy(bone: Bone, turn: ThreeModule.Quaternion) {
    setTurn(bone, turnOf(bone).premultiply(turn))
  }
  /** Points a bone, which runs to `child`, in a direction. */
  function aim(bone: Bone, child: Bone, direction: ThreeModule.Vector3) {
    const now = placeOf(child).sub(placeOf(bone)).normalize()
    turnBy(bone, new THREE.Quaternion().setFromUnitVectors(now, direction))
  }
  /** The bend point of a two-part limb from `start` to `end`, bending towards `pole`. */
  function bendPoint(
    start: ThreeModule.Vector3,
    end: ThreeModule.Vector3,
    upper: number,
    lower: number,
    pole: ThreeModule.Vector3,
  ) {
    const reach = end.clone().sub(start)
    const distance = clamp(reach.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.0001)
    reach.normalize()
    const along = (upper * upper - lower * lower + distance * distance) / (2 * distance)
    const out = pole.clone().addScaledVector(reach, -pole.dot(reach)).normalize()
    return start
      .clone()
      .addScaledVector(reach, along)
      .addScaledVector(out, Math.sqrt(Math.max(upper * upper - along * along, 0)))
  }

  const pelvis = find('pelvis')
  const spine = ['spine_01', 'spine_02', 'spine_03'].map(find)
  const neck = find('neck_01')
  if (!pelvis || !neck || spine.some((bone) => !bone)) return undefined

  const legs = ([1, -1] as const).flatMap((side) => {
    const suffix = side > 0 ? 'l' : 'r'
    const [thigh, calf, foot] = ['thigh', 'calf', 'foot'].map((name) => find(`${name}_${suffix}`))
    if (!thigh || !calf || !foot) return []
    return [
      {
        side,
        thigh,
        calf,
        foot,
        upper: placeOf(calf).distanceTo(placeOf(thigh)),
        lower: placeOf(foot).distanceTo(placeOf(calf)),
        footPlace: placeOf(foot),
        footTurn: turnOf(foot),
      },
    ]
  })
  const arms = ([1, -1] as const).flatMap((side) => {
    const suffix = side > 0 ? 'l' : 'r'
    const [upperarm, lowerarm, hand, index, middle, pinky] = [
      'upperarm',
      'lowerarm',
      'hand',
      'index_01',
      'middle_01',
      'pinky_01',
    ].map((name) => find(`${name}_${suffix}`))
    if (!upperarm || !lowerarm || !hand || !index || !middle || !pinky) return []
    const fingers = middle.position.clone().normalize()
    const palm = fingers.clone().cross(index.position.clone().sub(pinky.position)).normalize().multiplyScalar(side)
    const joints = Object.entries(FINGER_CURL).flatMap(([finger, curl]) =>
      [1, 2, 3].flatMap((joint) => {
        const bone = find(`${finger}_0${joint}_${suffix}`)
        return bone ? [{ bone, curl }] : []
      }),
    )
    return [
      {
        side,
        upperarm,
        lowerarm,
        hand,
        /** The hand's own directions: along the fingers, and out of the palm. */
        fingers,
        palm,
        joints,
        upper: placeOf(lowerarm).distanceTo(placeOf(upperarm)),
        lower: placeOf(hand).distanceTo(placeOf(lowerarm)),
        onHip: { from: 0, to: 0, age: 1, seconds: HAND_SECONDS } as Tween,
      },
    ]
  })
  if (legs.length < 2 || arms.length < 2) return undefined

  const restPelvis = placeOf(pelvis)
  const restPelvisTurn = turnOf(pelvis)

  // The trunk and the thighs: what the arms must keep clear of.
  const { skinIndex, skinWeight } = body.geometry.attributes
  const restPlace = body.geometry.attributes.position.clone()
  const trunk: number[] = []
  for (let vertex = 0; vertex < restPlace.count; vertex += 1) {
    let strongest = 0
    for (let i = 1; i < 4; i += 1) {
      if (skinWeight.getComponent(vertex, i) > skinWeight.getComponent(vertex, strongest)) strongest = i
    }
    const bone = body.skeleton.bones[skinIndex.getComponent(vertex, strongest)]
    if (/^(pelvis|spine|thigh|breast)/.test(bone?.name ?? '')) trunk.push(vertex)
  }
  /** Half the body's width in slices from LOW upwards, and where its side is. */
  const SLICE = 0.03
  const LOW = restPelvis.y - 0.4
  const widths = new Float32Array(32)
  const sideDepths = new Float32Array(32)
  const sliceAt = (y: number) => clamp(Math.floor((y - LOW) / SLICE), 0, widths.length - 1)
  function widthBetween(low: number, high: number) {
    let width = 0
    for (let slice = sliceAt(low); slice <= sliceAt(high); slice += 1) width = Math.max(width, widths[slice])
    return width
  }
  function measure() {
    widths.fill(0)
    const place = body.geometry.attributes.position
    for (const vertex of trunk) {
      const slice = Math.floor((place.getY(vertex) - LOW) / SLICE)
      if (slice < 0 || slice >= widths.length) continue
      const x = Math.abs(place.getX(vertex))
      if (x <= widths[slice]) continue
      widths[slice] = x
      sideDepths[slice] = place.getZ(vertex)
    }
  }
  measure()

  const posed = [
    pelvis,
    ...(spine as Bone[]),
    neck,
    ...legs.flatMap(({ thigh, calf, foot }) => [thigh, calf, foot]),
    ...arms.flatMap(({ upperarm, lowerarm, hand, joints }) => [upperarm, lowerarm, hand, ...joints.map(({ bone }) => bone)]),
  ].map((bone) => ({ bone, turn: bone.quaternion.clone(), place: bone.position.clone() }))

  /** Which leg carries the weight: the left one (1) or the right one (-1). */
  const firstLeg: Side = Math.random() < 0.5 ? 1 : -1
  const weight: Tween = { from: firstLeg, to: firstLeg, age: 1, seconds: SHIFT_SECONDS }
  let time = 0
  let changeAt = between(FIRST_CHANGE)
  let changes = 0

  function change() {
    changeAt = time + between(CHANGE_GAP)
    const raised = arms.filter((arm) => arm.onHip.to > 0)
    // The first change shows the hand on the hip; later ones vary.
    const raise = raised.length === 0 && (changes === 0 || Math.random() < HAND_ON_HIP_CHANCE)
    changes += 1
    for (const arm of raised) startTween(arm.onHip, 0)
    const shifts = !raise || Math.random() < 0.6
    if (shifts) startTween(weight, -weight.to)
    // The hand goes to the hip that stands out.
    if (raise) startTween((arms.find((arm) => arm.side === weight.to) ?? arms[0]).onHip, 1)
  }

  const turnAbout = (x: number, y: number, z: number, angle: number) =>
    new THREE.Quaternion().setFromAxisAngle(step.set(x, y, z), angle)

  /** Turns the hand so its fingers and palm face the given ways; the forearm takes part of the twist. */
  function turnHand(arm: (typeof arms)[number], fingers: ThreeModule.Vector3, palm: ThreeModule.Vector3) {
    const axis = placeOf(arm.hand).sub(placeOf(arm.lowerarm)).normalize()
    const now = arm.palm.clone().applyQuaternion(turnOf(arm.hand))
    const flatNow = now.addScaledVector(axis, -now.dot(axis)).normalize()
    const flatGoal = palm.clone().addScaledVector(axis, -palm.dot(axis)).normalize()
    const twist = Math.atan2(flatNow.clone().cross(flatGoal).dot(axis), flatNow.dot(flatGoal))
    turnBy(arm.lowerarm, new THREE.Quaternion().setFromAxisAngle(axis, clamp(twist * 0.55, -1.2, 1.2)))

    const basis = (along: ThreeModule.Vector3, out: ThreeModule.Vector3) => {
      const y = along.clone().normalize()
      const z = out.clone().addScaledVector(y, -out.dot(y)).normalize()
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z))
    }
    setTurn(arm.hand, basis(fingers, palm).multiply(basis(arm.fingers, arm.palm).invert()))
  }

  function hangArm(arm: (typeof arms)[number], hipX: number, fat: number) {
    const { side, upperarm, lowerarm, hand, upper, lower } = arm
    const shoulder = placeOf(upperarm)
    const sway = 0.012 * Math.sin(time * 1.1 + side)
    const shoulderX = shoulder.x * side
    const elbowRoom = widthBetween(shoulder.y - upper - 0.03, shoulder.y - upper * 0.75) + hipX * side + lerp(0.048, 0.085, fat)
    const out = clamp(Math.asin(clamp((elbowRoom - shoulderX) / upper, 0, 0.8)), 0.1, 0.9) + sway
    const elbowX = shoulderX + Math.sin(out) * upper
    const wristY = shoulder.y - upper - lower
    const handRoom = widthBetween(wristY - 0.14, wristY + 0.1) + hipX * side + 0.035
    const lowOut = clamp(Math.asin(clamp((handRoom - elbowX) / lower, -0.1, 0.8)), -0.06, out + 0.25) + sway

    aim(upperarm, lowerarm, new THREE.Vector3(side * Math.sin(out), -Math.cos(out), -0.07).normalize())
    aim(lowerarm, hand, new THREE.Vector3(side * Math.sin(lowOut), -Math.cos(lowOut), 0.24).normalize())
    turnHand(
      arm,
      new THREE.Vector3(side * Math.sin(lowOut) * 0.4, -1, 0.14),
      new THREE.Vector3(-side, 0, -0.35),
    )
  }

  function putHandOnHip(arm: (typeof arms)[number], pelvisPlace: ThreeModule.Vector3, pelvisTurn: ThreeModule.Quaternion) {
    const { side, upperarm, lowerarm, hand, upper, lower } = arm
    // The hip bone's crest, on the present surface of the body.
    const y = restPelvis.y + 0.06
    const slice = sliceAt(y)
    const contact = new THREE.Vector3(side * widthBetween(y - 0.03, y + 0.03), y, clamp(sideDepths[slice], -0.02, 0.05))
    // Beside it: the palm lies on the hip, so the wrist is above and behind.
    contact.add(step.set(side * 0.03, 0.045, -0.06))
    contact.sub(restPelvis).applyQuaternion(pelvisTurn).add(pelvisPlace)

    const shoulder = placeOf(upperarm)
    const elbow = bendPoint(shoulder, contact, upper, lower, new THREE.Vector3(side, 0.1, -0.55))
    aim(upperarm, lowerarm, elbow.sub(shoulder).normalize())
    aim(lowerarm, hand, contact.sub(placeOf(lowerarm)).normalize())
    turnHand(arm, new THREE.Vector3(-side * 0.12, -0.5, 0.85), new THREE.Vector3(-side, -0.1, -0.15))
  }

  return {
    measure,
    update(deltaSeconds) {
      time += deltaSeconds
      weight.age += deltaSeconds
      for (const arm of arms) arm.onHip.age += deltaSeconds
      if (time >= changeAt) change()
    },
    apply(closeUp, fat) {
      for (const saved of posed) {
        saved.turn.copy(saved.bone.quaternion)
        saved.place.copy(saved.bone.position)
      }
      const lean = (tweenValue(weight) + 0.06 * Math.sin(time * 0.7)) * (1 - closeUp)

      // Hips: over the standing leg, and higher on that side.
      const tilt = turnAbout(0, 0, 1, lean * HIP_TILT).multiply(turnAbout(0, 1, 0, -lean * TWIST))
      const hips = restPelvis.clone().setX(lean * HIP_SHIFT)
      const spread = lerp(FOOT_SPREAD[0], FOOT_SPREAD[1], clamp(fat, 0, 1))
      const feet = legs.map((leg) =>
        leg.footPlace
          .clone()
          .setX(leg.side * spread)
          .add(step.set(0, 0, leg.side === firstLeg ? -FOOT_STEP / 2 : FOOT_STEP / 2)),
      )
      // As high as both legs allow: the standing one is then almost straight.
      const heights = legs.map((leg, i) => {
        const hip = placeOf(leg.thigh).sub(placeOf(pelvis)).applyQuaternion(tilt)
        const across = Math.hypot(hips.x + hip.x - feet[i].x, hips.z + hip.z - feet[i].z)
        return feet[i].y + Math.sqrt(((leg.upper + leg.lower) * LEG_REACH) ** 2 - across ** 2) - hip.y
      })
      const softness = 0.008
      hips.y = -softness * Math.log(heights.reduce((sum, height) => sum + Math.exp(-(height - restPelvis.y) / softness), 0)) + restPelvis.y
      if (pelvis.parent) {
        pelvis.position.copy(hips).sub(placeOf(pelvis.parent)).applyQuaternion(turnOf(pelvis.parent, parentTurn).invert())
      }
      turnBy(pelvis, tilt)

      // The back bends the other way, so the shoulders tilt against the hips
      // and the head stays level.
      const bend = turnAbout(0, 0, 1, (-lean * (HIP_TILT + CHEST_TILT)) / 3).multiply(turnAbout(0, 1, 0, (lean * TWIST * 2) / 3))
      for (const bone of spine as Bone[]) turnBy(bone, bend)
      turnBy(neck, turnAbout(0, 0, 1, lean * CHEST_TILT).multiply(turnAbout(0, 1, 0, -lean * TWIST)))

      legs.forEach((leg, i) => {
        const hip = placeOf(leg.thigh)
        const knee = bendPoint(hip, feet[i], leg.upper, leg.lower, new THREE.Vector3(leg.side * 0.22, 0, 1))
        aim(leg.thigh, leg.calf, knee.sub(hip).normalize())
        aim(leg.calf, leg.foot, feet[i].clone().sub(placeOf(leg.calf)).normalize())
        setTurn(leg.foot, leg.footTurn.clone().premultiply(turnAbout(0, 1, 0, leg.side * TOES_OUT)))
      })

      const pelvisTurn = turnOf(pelvis).multiply(restPelvisTurn.clone().invert())
      for (const arm of arms) {
        const chain = [arm.upperarm, arm.lowerarm, arm.hand]
        const start = chain.map((bone) => bone.quaternion.clone())
        const onHip = tweenValue(arm.onHip)
        hangArm(arm, hips.x, fat)
        if (onHip > 0) {
          const hanging = chain.map((bone) => bone.quaternion.clone())
          chain.forEach((bone, i) => bone.quaternion.copy(start[i]))
          putHandOnHip(arm, hips, pelvisTurn)
          chain.forEach((bone, i) => bone.quaternion.copy(hanging[i].slerp(bone.quaternion, onHip)))
        }
        for (const { bone, curl } of arm.joints) {
          bone.quaternion.multiply(turnAbout(1, 0, 0, curl * (1 - 0.5 * onHip)))
        }
      }
      return hips.y - restPelvis.y
    },
    restore() {
      for (const { bone, turn, place } of posed) {
        bone.quaternion.copy(turn)
        bone.position.copy(place)
      }
    },
  }
}
