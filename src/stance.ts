import type * as ThreeModule from 'three'
import type { LegLength } from './legLength'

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
 *
 * Muscles change the bearing: a strong figure stands firmly on both legs, with
 * the chest up, the shoulders back, the arms held wider and the hands half
 * closed, and it may put both hands on its hips.
 */
export type Stance = {
  /** Reads how wide the body is, with the clothes it wears. Call whenever either changes. */
  measure: (clothes?: readonly ThreeModule.SkinnedMesh[]) => void
  /** Reads the width in one shape of a sway too, from the points of the meshes there. Call while the body rests, after `measure`. */
  prepareSway: (clothes: readonly ThreeModule.SkinnedMesh[], places: ReadonlyMap<ThreeModule.SkinnedMesh, ArrayLike<number>>) => void
  /** Mixes the two widths instead of measuring: 0 at rest, 1 in the shape of `prepareSway`. */
  sway: (amount: number) => void
  update: (deltaSeconds: number) => void
  /**
   * Poses the bones on top of the running clip. `closeUp` (0 to 1) calms the
   * sway, so the face stays in view. `fat` (0 to 1) widens the stance, and
   * `strength` (0 to 1) makes the bearing proud. Returns how far the body was raised, in the model's metres.
   */
  apply: (closeUp: number, fat: number, strength: number) => number
  /** The middle between the hip joints and between the knees, as last posed. */
  hipsMiddle: ThreeModule.Vector3
  kneesMiddle: ThreeModule.Vector3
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
const FOOT_SPREAD: Range = [0.115, 0.165]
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

/** The bearing of the strongest body: metres each foot stands further out, radians the toes turn out more. */
const PROUD_SPREAD = 0.05
const PROUD_TOES = 0.14
/** Share of the shifting from leg to leg that is left. */
const PROUD_LEAN = 0.35
/** Radians the parts of the back bend forward, from the hips up: the chest rises. The neck brings the head level. */
const PROUD_BACK = [0.03, -0.06, -0.085] as const
const PROUD_NECK = 0.085
/** Radians the shoulders go back and down. */
const PROUD_SHOULDERS_BACK = 0.16
const PROUD_SHOULDERS_DOWN = 0.03
/** Metres the elbows stand further out, and radians the finger joints close more. */
const PROUD_ELBOWS = 0.03
const PROUD_CURL = 0.5
/** From this strength on both hands may go to the hips together. */
const PROUD_HANDS = 0.5
const BOTH_HANDS_CHANCE = 0.6

/** Metres from the skin to the middle of the wrist, the knuckles and the fingers of a hand resting on it. */
const WRIST_CLEARANCE = 0.034
const KNUCKLE_CLEARANCE = 0.021
const FINGER_CLEARANCE = 0.0145

/**
 * How far a finger joint may turn from its relaxed place, in radians: towards
 * the palm, and (the knuckle only) a little back. Fingers never bend backwards.
 */
const FINGER_BEND = 0.75
const KNUCKLE_BACK = 0.15
/** Metres the palm may lift off the hip to make room for the fingers. */
const PALM_LIFT = 0.03
/** How far the thumb may swing out of the way at its root. */
const THUMB_SWING = 0.5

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

export function createStance(THREE: Three, model: ThreeModule.Object3D, body: ThreeModule.SkinnedMesh, legLength?: LegLength): Stance | undefined {
  const { clamp, lerp } = THREE.MathUtils
  // The body is measured in its rest shape; longer or shorter legs move its parts up or down.
  const stretchOf = (bone: Bone) => legLength?.stretchOf(bone) ?? 1
  const toRest = (height: number) => legLength?.toRest(height) ?? height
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
        thighPlace: placeOf(thigh),
        thighTurn: turnOf(thigh),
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
    const shoulder = find(`clavicle_${suffix}`)
    if (!shoulder || !upperarm || !lowerarm || !hand || !index || !middle || !pinky) return []
    const fingers = middle.position.clone().normalize()
    const palm = fingers.clone().cross(index.position.clone().sub(pinky.position)).normalize().multiplyScalar(side)
    const joints = Object.entries(FINGER_CURL).flatMap(([finger, curl]) =>
      [1, 2, 3].flatMap((joint) => {
        const bone = find(`${finger}_0${joint}_${suffix}`)
        return bone ? [{ bone, curl }] : []
      }),
    )
    const digits = ['thumb', ...Object.keys(FINGER_CURL)].map((finger) =>
      [1, 2, 3].flatMap((joint) => find(`${finger}_0${joint}_${suffix}`) ?? []),
    )
    return [
      {
        side,
        shoulder,
        upperarm,
        lowerarm,
        hand,
        /** The hand's own directions: along the fingers, and out of the palm. */
        fingers,
        palm,
        joints,
        digits,
        /** From the wrist to the knuckles. */
        palmLength: middle.position.length(),
        upper: placeOf(lowerarm).distanceTo(placeOf(upperarm)),
        lower: placeOf(hand).distanceTo(placeOf(lowerarm)),
        onHip: { from: 0, to: 0, age: 1, seconds: HAND_SECONDS } as Tween,
      },
    ]
  })
  if (legs.length < 2 || arms.length < 2) return undefined

  const restPelvis = placeOf(pelvis)
  const restPelvisTurn = turnOf(pelvis)

  // How far the hip and thigh stand out at each height and depth, from its triangles
  // (the two sides are alike; the left one is read).
  const CELL = 0.015
  const HIP_LOW = restPelvis.y - 0.36
  const HIP_BACK = restPelvis.z - 0.3
  const ROWS = 40
  const COLUMNS = 42
  const hipOut = new Float32Array(ROWS * COLUMNS)

  // The trunk and the thighs, bare and in clothes: what the arms must keep clear of.
  // They are read in every frame while the body wobbles, so as plain lists of numbers.
  type Layer = { place: () => ArrayLike<number>; trunk: Uint32Array; hipCorners: Uint32Array }
  function readLayer(body: ThreeModule.SkinnedMesh): Layer {
    const { skinIndex, skinWeight } = body.geometry.attributes
    const restPlace = body.geometry.attributes.position
    const trunk: number[] = []
    for (let vertex = 0; vertex < restPlace.count; vertex += 1) {
      let strongest = 0
      for (let i = 1; i < 4; i += 1) {
        if (skinWeight.getComponent(vertex, i) > skinWeight.getComponent(vertex, strongest)) strongest = i
      }
      const bone = body.skeleton.bones[skinIndex.getComponent(vertex, strongest)]
      if (/^(pelvis|spine|thigh|breast)/.test(bone?.name ?? '')) trunk.push(vertex)
    }
    const isTrunk = new Set(trunk)
    const bodyIndex = body.geometry.index
    const hipCorners: number[] = []
    for (let i = 0; bodyIndex && i < bodyIndex.count; i += 3) {
      const triangle: [number, number, number] = [bodyIndex.getX(i), bodyIndex.getX(i + 1), bodyIndex.getX(i + 2)]
      const isHip = triangle.every((vertex) => {
        const y = restPlace.getY(vertex)
        return isTrunk.has(vertex) && restPlace.getX(vertex) > 0 && y > HIP_LOW - 0.1 && y < HIP_LOW + ROWS * CELL + 0.2
      })
      if (isHip) hipCorners.push(...triangle)
    }
    return { place: () => body.geometry.attributes.position.array, trunk: Uint32Array.from(trunk), hipCorners: Uint32Array.from(hipCorners) }
  }
  const knownLayers = new Map<ThreeModule.SkinnedMesh, Layer>()
  function layerOf(mesh: ThreeModule.SkinnedMesh) {
    const layer = knownLayers.get(mesh) ?? readLayer(mesh)
    knownLayers.set(mesh, layer)
    return layer
  }
  /** Half the body's width in slices from LOW upwards, and where its side is. */
  const SLICE = 0.03
  const LOW = restPelvis.y - 0.4
  const widths = new Float32Array(32)
  const sideDepths = new Float32Array(32)
  const sliceAt = (y: number) => clamp(Math.floor((y - LOW) / SLICE), 0, widths.length - 1)
  /** Changes evenly with the heights, so nothing that rests on it jumps. */
  function widthBetween(low: number, high: number) {
    const last = widths.length - 1
    const from = clamp((low - LOW) / SLICE - 0.5, 0, last - 0.001)
    const to = clamp((high - LOW) / SLICE - 0.5, 0, last - 0.001)
    const widthAt = (slice: number) => lerp(widths[Math.floor(slice)], widths[Math.floor(slice) + 1], slice % 1)
    let width = Math.max(widthAt(from), widthAt(to))
    for (let slice = Math.ceil(from); slice <= to; slice += 1) width = Math.max(width, widths[slice])
    return width
  }
  function measure(clothes: readonly ThreeModule.SkinnedMesh[] = [], places?: ReadonlyMap<ThreeModule.SkinnedMesh, ArrayLike<number>>) {
    const layers = [body, ...clothes].map((mesh) => {
      const place = places?.get(mesh)
      return place ? { ...layerOf(mesh), place: () => place } : layerOf(mesh)
    })
    widths.fill(0)
    for (const { place: placeNow, trunk } of layers) {
      const place = placeNow()
      for (const vertex of trunk) {
        const slice = Math.floor((place[vertex * 3 + 1] - LOW) / SLICE)
        if (slice < 0 || slice >= widths.length) continue
        const x = Math.abs(place[vertex * 3])
        if (x <= widths[slice]) continue
        widths[slice] = x
        sideDepths[slice] = place[vertex * 3 + 2]
      }
    }
    measureHip(layers)
  }

  function measureHip(layers: readonly Layer[]) {
    hipOut.fill(0)
    for (const { place: placeNow, hipCorners } of layers) {
      const place = placeNow()
      for (let corner = 0; corner < hipCorners.length; corner += 3) {
        const a = hipCorners[corner] * 3
        const b = hipCorners[corner + 1] * 3
        const c = hipCorners[corner + 2] * 3
        const ax = place[a]
        const ay = place[a + 1]
        const az = place[a + 2]
        const bx = place[b]
        const by = place[b + 1]
        const bz = place[b + 2]
        const cx = place[c]
        const cy = place[c + 1]
        const cz = place[c + 2]
        const size = Math.sqrt(Math.max((ay - by) ** 2 + (az - bz) ** 2, (by - cy) ** 2 + (bz - cz) ** 2, (cy - ay) ** 2 + (cz - az) ** 2))
        const steps = Math.min(Math.ceil(size / (CELL * 0.6)), 8)
        for (let i = 0; i <= steps; i += 1) {
          for (let j = 0; i + j <= steps; j += 1) {
            const u = i / steps
            const v = j / steps
            const w = 1 - u - v
            const row = Math.round((ay * u + by * v + cy * w - HIP_LOW) / CELL)
            const column = Math.round((az * u + bz * v + cz * w - HIP_BACK) / CELL)
            if (row < 0 || row >= ROWS || column < 0 || column >= COLUMNS) continue
            const cell = row * COLUMNS + column
            const x = ax * u + bx * v + cx * w
            if (x > hipOut[cell]) hipOut[cell] = x
          }
        }
      }
    }
  }
  const swaying = [widths, hipOut].map((now) => ({ now, resting: now.slice(), change: now.slice() }))
  function prepareSway(...[clothes, places]: Parameters<Stance['prepareSway']>) {
    const depths = sideDepths.slice()
    for (const { now, resting } of swaying) resting.set(now)
    measure(clothes, places)
    for (const { now, resting, change } of swaying) {
      // Where the body is in only one of the two shapes there is nothing to mix.
      for (let i = 0; i < now.length; i += 1) change[i] = now[i] > 0 && resting[i] > 0 ? now[i] - resting[i] : 0
      now.set(resting)
    }
    sideDepths.set(depths)
  }
  function sway(amount: number) {
    for (const { now, resting, change } of swaying) {
      for (let i = 0; i < now.length; i += 1) now[i] = resting[i] + change[i] * amount
    }
  }
  /** Metres from the middle to the side of the hip at a height and depth. */
  function hipSurface(y: number, z: number) {
    const row = clamp((y - HIP_LOW) / CELL, 0, ROWS - 1.001)
    const column = clamp((z - HIP_BACK) / CELL, 0, COLUMNS - 1.001)
    const cell = Math.floor(row) * COLUMNS + Math.floor(column)
    return lerp(
      lerp(hipOut[cell], hipOut[cell + 1], column % 1),
      lerp(hipOut[cell + COLUMNS], hipOut[cell + COLUMNS + 1], column % 1),
      row % 1,
    )
  }
  measure()

  const posed = [
    pelvis,
    ...(spine as Bone[]),
    neck,
    ...legs.flatMap(({ thigh, calf, foot }) => [thigh, calf, foot]),
    ...arms.flatMap(({ shoulder, upperarm, lowerarm, hand, joints, digits }) => [shoulder, upperarm, lowerarm, hand, ...joints.map(({ bone }) => bone), ...digits[0]]),
  ].map((bone) => ({ bone, turn: bone.quaternion.clone(), place: bone.position.clone() }))

  /** Which leg carries the weight: the left one (1) or the right one (-1). */
  const firstLeg: Side = Math.random() < 0.5 ? 1 : -1
  const weight: Tween = { from: firstLeg, to: firstLeg, age: 1, seconds: SHIFT_SECONDS }
  let time = 0
  let changeAt = between(FIRST_CHANGE)
  let changes = 0
  let proud = 0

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
    if (!raise) return
    const both = proud > PROUD_HANDS && Math.random() < BOTH_HANDS_CHANCE
    for (const arm of arms) if (both || arm.side === weight.to) startTween(arm.onHip, 1)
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

  /** Moves a point beside the body out of the hip and the thigh, as they are posed now. Returns how far. */
  function keepOut(point: ThreeModule.Vector3, side: Side, clearance: number) {
    const before = point.x
    const leg = legs.find((other) => other.side === side) ?? legs[0]
    const parts = [
      { bone: pelvis as Bone, place: restPelvis, turn: restPelvisTurn },
      { bone: leg.thigh, place: leg.thighPlace, turn: leg.thighTurn },
    ]
    for (const { bone, place, turn } of parts) {
      // Into the rest shape, where the surface was measured, and back.
      const moved = turnOf(bone).multiply(turn.clone().invert())
      const now = placeOf(bone)
      const stretch = stretchOf(bone)
      point.sub(now).applyQuaternion(moved.clone().invert())
      point.y /= stretch
      point.add(place)
      // Above its joint the thigh no longer shapes the body; that is the hip's part.
      const above = bone === leg.thigh ? Math.max(point.y - place.y, 0) : 0
      point.x = side * Math.max(point.x * side, hipSurface(point.y, point.z) + clearance - above)
      point.sub(place)
      point.y *= stretch
      point.applyQuaternion(moved).add(now)
    }
    return (point.x - before) * side
  }

  /** Where a finger's joint ends. Bones run along their own Y axis. */
  function endOf(digit: Bone[], joint: number) {
    const bone = digit[joint]
    const length = digit[joint + 1]?.position.length() ?? bone.position.length() * 0.8
    return new THREE.Vector3(0, length, 0).applyQuaternion(turnOf(bone)).add(placeOf(bone))
  }
  /** How deep the hand, without its thumb, is in the body. */
  function handDepth({ side, digits }: (typeof arms)[number]) {
    let depth = 0
    for (const digit of digits.slice(1)) {
      depth = Math.max(depth, keepOut(placeOf(digit[0]), side, KNUCKLE_CLEARANCE))
      digit.forEach((_, joint) => {
        depth = Math.max(depth, keepOut(endOf(digit, joint), side, FINGER_CLEARANCE))
      })
    }
    return depth
  }

  /** Swings the thumb, at its root only, out of the body. */
  function freeThumb({ side, digits }: (typeof arms)[number]) {
    const [root] = digits[0]
    if (!root) return
    const start = placeOf(root)
    const tip = endOf(digits[0], digits[0].length - 1)
    const freeTip = tip.clone()
    if (keepOut(freeTip, side, FINGER_CLEARANCE) < 0.0005) return
    const swing = new THREE.Quaternion().setFromUnitVectors(tip.sub(start).normalize(), freeTip.sub(start).normalize())
    turnBy(root, new THREE.Quaternion().rotateTowards(swing, THUMB_SWING))
  }

  function hangArm(arm: (typeof arms)[number], hipX: number, fat: number) {
    const { side, upperarm, lowerarm, hand, upper, lower } = arm
    const shoulder = placeOf(upperarm)
    const sway = 0.012 * Math.sin(time * 1.1 + side)
    const shoulderX = shoulder.x * side
    const elbowRoom = widthBetween(toRest(shoulder.y - upper - 0.03), toRest(shoulder.y - upper * 0.75)) + hipX * side + lerp(0.048, 0.085, fat) + PROUD_ELBOWS * proud
    const out = clamp(Math.asin(clamp((elbowRoom - shoulderX) / upper, 0, 0.8)), 0.1, 0.9) + sway
    const elbowX = shoulderX + Math.sin(out) * upper
    const wristY = shoulder.y - upper - lower
    const handRoom = widthBetween(toRest(wristY - 0.14), toRest(wristY + 0.1)) + hipX * side + 0.035
    let lowOut = clamp(Math.asin(clamp((handRoom - elbowX) / lower, -0.1, 0.8)), -0.06, out + 0.25) + sway

    aim(upperarm, lowerarm, new THREE.Vector3(side * Math.sin(out), -Math.cos(out), -0.07).normalize())
    const placeHand = () => {
      aim(lowerarm, hand, new THREE.Vector3(side * Math.sin(lowOut), -Math.cos(lowOut), 0.24).normalize())
      turnHand(
        arm,
        new THREE.Vector3(side * Math.sin(lowOut) * 0.4, -1, 0.14),
        new THREE.Vector3(-side, 0, -0.35),
      )
    }
    for (const { bone, curl } of arm.joints) bone.quaternion.multiply(turnAbout(1, 0, 0, curl + PROUD_CURL * proud))
    placeHand()
    // The fingers keep their relaxed bend. If they would touch the body, the
    // whole forearm opens until they hang beside it.
    for (let round = 0; round < 3; round += 1) {
      const depth = handDepth(arm)
      if (depth < 0.0005) break
      lowOut += depth / (lower + 0.07)
      placeHand()
    }

    freeThumb(arm)
  }

  function putHandOnHip(arm: (typeof arms)[number], pelvisPlace: ThreeModule.Vector3, pelvisTurn: ThreeModule.Quaternion) {
    const relaxed = arm.digits.map((digit) => digit.map((bone) => bone.quaternion.clone()))
    // Where the hip stands out under the fingers, the palm lifts off a little.
    let lift = 0
    for (let round = 0; round < 4; round += 1) {
      arm.digits.forEach((digit, i) => digit.forEach((bone, joint) => bone.quaternion.copy(relaxed[i][joint])))
      layHand(arm, pelvisPlace, pelvisTurn, lift)
      const depth = handDepth(arm)
      if (depth < 0.002) break
      lift = Math.min(lift + depth, PALM_LIFT)
    }
    freeThumb(arm)
  }

  function layHand(
    arm: (typeof arms)[number],
    pelvisPlace: ThreeModule.Vector3,
    pelvisTurn: ThreeModule.Quaternion,
    lift: number,
  ) {
    const { side, upperarm, lowerarm, hand, upper, lower } = arm
    const pelvisBack = pelvisTurn.clone().invert()
    /** To and from the upright hips, where the surface was measured. */
    const upright = new THREE.Vector3(1, stretchOf(pelvis as Bone), 1)
    const toHip = (place: ThreeModule.Vector3) => place.sub(pelvisPlace).applyQuaternion(pelvisBack).divide(upright).add(restPelvis)
    const fromHip = (place: ThreeModule.Vector3) => place.sub(restPelvis).multiply(upright).applyQuaternion(pelvisTurn).add(pelvisPlace)
    const onSurface = (y: number, z: number, clearance: number) =>
      new THREE.Vector3(side * (hipSurface(y, z) + clearance), y, z)

    // The palm lies on the hip bone's crest, so the wrist is above and behind it.
    const y = restPelvis.y + 0.105
    const z = clamp(sideDepths[sliceAt(restPelvis.y + 0.06)], -0.02, 0.05) - 0.06
    const wrist = onSurface(y, z, WRIST_CLEARANCE + lift * 0.5)
    const knuckles = onSurface(y - arm.palmLength * 0.5, z + arm.palmLength * 0.85, KNUCKLE_CLEARANCE + lift)
    // The palm faces the skin under its middle.
    const midY = (wrist.y + knuckles.y) / 2
    const midZ = (wrist.z + knuckles.z) / 2
    const rise = (hipSurface(midY + 0.03, midZ) - hipSurface(midY - 0.03, midZ)) / 0.06
    const palm = new THREE.Vector3(-side, clamp(rise, -0.6, 0.6), 0).applyQuaternion(pelvisTurn)
    const fingers = knuckles.sub(wrist).applyQuaternion(pelvisTurn).normalize()
    fromHip(wrist)

    const shoulder = placeOf(upperarm)
    const elbow = bendPoint(shoulder, wrist, upper, lower, new THREE.Vector3(side, 0.1, -0.55))
    aim(upperarm, lowerarm, elbow.sub(shoulder).normalize())
    aim(lowerarm, hand, wrist.sub(placeOf(lowerarm)).normalize())
    turnHand(arm, fingers, palm)

    // Each finger bends towards the palm until it meets the skin, joint by joint.
    for (const digit of arm.digits.slice(1)) {
      digit.forEach((bone, joint) => {
        const start = placeOf(bone)
        const end = endOf(digit, joint)
        const along = end.clone().sub(start).normalize()
        const inward = arm.palm.clone().applyQuaternion(turnOf(hand))
        const hinge = along.clone().cross(inward).normalize()
        const target = toHip(end.clone())
        target.x = 0
        keepOut(fromHip(target), side, FINGER_CLEARANCE)
        const wanted = target.sub(start)
        wanted.addScaledVector(hinge, -wanted.dot(hinge)).normalize()
        const bend = Math.atan2(along.clone().cross(wanted).dot(hinge), along.dot(wanted))
        turnBy(
          bone,
          new THREE.Quaternion().setFromAxisAngle(hinge, clamp(bend, joint === 0 ? -KNUCKLE_BACK : 0, FINGER_BEND)),
        )
      })
    }
  }

  const hipsMiddle = new THREE.Vector3()
  const kneesMiddle = new THREE.Vector3()

  return {
    measure: (clothes) => measure(clothes),
    prepareSway,
    sway,
    hipsMiddle,
    kneesMiddle,
    update(deltaSeconds) {
      time += deltaSeconds
      weight.age += deltaSeconds
      for (const arm of arms) arm.onHip.age += deltaSeconds
      if (time >= changeAt) change()
    },
    apply(closeUp, fat, strength) {
      proud = clamp(strength, 0, 1)
      for (const saved of posed) {
        saved.turn.copy(saved.bone.quaternion)
        saved.place.copy(saved.bone.position)
      }
      const lean = (tweenValue(weight) + 0.06 * Math.sin(time * 0.7)) * (1 - closeUp) * lerp(1, PROUD_LEAN, proud)

      // Hips: over the standing leg, and higher on that side.
      const tilt = turnAbout(0, 0, 1, lean * HIP_TILT).multiply(turnAbout(0, 1, 0, -lean * TWIST))
      const hips = restPelvis.clone().setX(lean * HIP_SHIFT)
      const spread = lerp(FOOT_SPREAD[0], FOOT_SPREAD[1], clamp(fat, 0, 1)) + PROUD_SPREAD * proud
      const feet = legs.map((leg) =>
        leg.footPlace
          .clone()
          .setX(leg.side * spread)
          .add(step.set(0, 0, leg.side === firstLeg ? -FOOT_STEP / 2 : FOOT_STEP / 2)),
      )
      // As high as both legs allow: the standing one is then almost straight.
      const lengths = legs.map((leg) => ({ upper: leg.upper * stretchOf(leg.thigh), lower: leg.lower * stretchOf(leg.calf) }))
      const heights = legs.map((leg, i) => {
        const hip = placeOf(leg.thigh).sub(placeOf(pelvis)).applyQuaternion(tilt)
        const across = Math.hypot(hips.x + hip.x - feet[i].x, hips.z + hip.z - feet[i].z)
        return feet[i].y + Math.sqrt(((lengths[i].upper + lengths[i].lower) * LEG_REACH) ** 2 - across ** 2) - hip.y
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
      ;(spine as Bone[]).forEach((bone, i) => turnBy(bone, turnAbout(1, 0, 0, PROUD_BACK[i] * proud).premultiply(bend)))
      turnBy(neck, turnAbout(0, 0, 1, lean * CHEST_TILT).multiply(turnAbout(0, 1, 0, -lean * TWIST)).multiply(turnAbout(1, 0, 0, PROUD_NECK * proud)))
      for (const { side, shoulder } of arms) {
        turnBy(shoulder, turnAbout(0, 1, 0, side * PROUD_SHOULDERS_BACK * proud).multiply(turnAbout(0, 0, 1, -side * PROUD_SHOULDERS_DOWN * proud)))
      }

      legs.forEach((leg, i) => {
        const hip = placeOf(leg.thigh)
        const knee = bendPoint(hip, feet[i], lengths[i].upper, lengths[i].lower, new THREE.Vector3(leg.side * 0.22, 0, 1))
        aim(leg.thigh, leg.calf, knee.sub(hip).normalize())
        aim(leg.calf, leg.foot, feet[i].clone().sub(placeOf(leg.calf)).normalize())
        setTurn(leg.foot, leg.footTurn.clone().premultiply(turnAbout(0, 1, 0, leg.side * (TOES_OUT + PROUD_TOES * proud))))
      })

      hipsMiddle.copy(placeOf(legs[0].thigh)).add(placeOf(legs[1].thigh)).multiplyScalar(0.5)
      kneesMiddle.copy(placeOf(legs[0].calf)).add(placeOf(legs[1].calf)).multiplyScalar(0.5)

      const pelvisTurn = turnOf(pelvis).multiply(restPelvisTurn.clone().invert())
      for (const arm of arms) {
        const chain = [...new Set([arm.upperarm, arm.lowerarm, arm.hand, ...arm.digits.flat()])]
        const start = chain.map((bone) => bone.quaternion.clone())
        const onHip = tweenValue(arm.onHip)
        hangArm(arm, hips.x, fat)
        if (onHip > 0) {
          const hanging = chain.map((bone) => bone.quaternion.clone())
          chain.forEach((bone, i) => bone.quaternion.copy(start[i]))
          putHandOnHip(arm, hips, pelvisTurn)
          chain.forEach((bone, i) => bone.quaternion.copy(hanging[i].slerp(bone.quaternion, onHip)))
        }
      }
      return hips.y - restPelvis.y - (legLength?.rise() ?? 0)
    },
    restore() {
      for (const { bone, turn, place } of posed) {
        bone.quaternion.copy(turn)
        bone.position.copy(place)
      }
    },
  }
}
