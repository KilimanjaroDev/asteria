import type { FaceLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import wasmBinaryPath from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import type { Gender } from './bodyShape'
import type { FaceSliderId, FaceSliderValues, HeritageId } from './faceShape'

/**
 * Reads the player's face from a picture and finds the sliders that come
 * closest to it. All of it happens on the player's device: no picture is
 * stored or sent anywhere.
 *
 * The same detector was run on our own 3D faces, once per type and once per
 * slider end (`faceReaderData.json`). So we know where its points lie on a face
 * with all sliders at 0, and how each slider moves them; what is left is to
 * solve for the sliders.
 */

/** Points of the detector's face mesh that are used: outline, eyes, brows, nose, mouth. */
export const FACE_POINTS = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
  33, 160, 158, 133, 153, 144, 159, 145, 362, 385, 387, 263, 373, 380, 386, 374,
  70, 63, 105, 66, 107, 336, 296, 334, 293, 300,
  168, 6, 197, 195, 5, 4, 1, 2, 98, 327, 129, 358, 48, 278,
  61, 291, 0, 17, 13, 14, 37, 267, 40, 270, 84, 314, 91, 321, 50, 280, 205, 425,
] as const

export type FaceReaderData = {
  /** x, y, z of every point with all sliders at 0. */
  base: Record<Gender, Record<HeritageId | 'none', number[]>>
  /** How far a slider moved from 0 to 1 takes every coordinate. */
  moves: Record<Gender, Partial<Record<FaceSliderId, number[]>>>
}

/** The detector only guesses the depth, so it counts for less. */
const DEPTH_WEIGHT = 0.4
/** Holds the sliders near the middle unless the picture says otherwise. */
const CAUTION = 0.005
/** Sideways and up-down turn of the head (radians) that still gives a good reading. */
const MAX_TURN = 0.3

export type FaceScanProblem = 'noFace' | 'turnedAway'

// Keep the library at 0.10.21: later versions (1.4.0 for one) report usage to
// Google every minute, and we promise the player that nothing is sent.
let landmarker: Promise<FaceLandmarker> | undefined

/** Loads the detector; about 13 MB, so only once the player asks for it. */
export function loadFaceDetector() {
  landmarker ??= import('@mediapipe/tasks-vision').then(({ FaceLandmarker }) =>
    FaceLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      { baseOptions: { modelAssetPath: `${import.meta.env.BASE_URL}models/face/face_landmarker.task` }, runningMode: 'IMAGE', numFaces: 1 },
    ),
  )
  // A failed download may be tried again.
  landmarker.catch(() => {
    landmarker = undefined
  })
  return landmarker
}

/** The chosen points in a space with equal axes, y up and z towards the viewer. */
export function pickPoints(landmarks: NormalizedLandmark[], aspect: number) {
  return FACE_POINTS.flatMap((index) => {
    const { x, y, z } = landmarks[index]
    return [x * aspect, -y, -z * aspect]
  })
}

/** Moved to the middle and scaled to a mean radius of 1. */
export function normalize(points: number[]) {
  const count = points.length / 3
  const middle = [0, 0, 0]
  points.forEach((value, i) => (middle[i % 3] += value / count))
  const centred = points.map((value, i) => value - middle[i % 3])
  const radius = Math.sqrt(centred.reduce((sum, value) => sum + value * value, 0) / count)
  return centred.map((value) => value / radius)
}

/**
 * Turns and scales the points to lie on the reference as well as they can
 * (Horn's method: the best turn is the main eigenvector of a 4×4 matrix).
 */
export function alignTo(reference: number[], raw: number[]) {
  const points = normalize(raw)
  const s = Array.from({ length: 9 }, () => 0)
  for (let i = 0; i < points.length; i += 3) {
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s[a * 3 + b] += points[i + a] * reference[i + b]
  }
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = s
  const matrix = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, zz - xx - yy],
  ]
  // The shift makes the wanted eigenvalue the largest in size as well.
  const shift = points.length
  let q = [1, 0, 0, 0]
  for (let step = 0; step < 200; step++) {
    const next = matrix.map((row, i) => row.reduce((sum, value, j) => sum + value * q[j], shift * q[i]))
    const length = Math.hypot(...next)
    q = next.map((value) => value / length)
  }
  const [w, x, y, z] = q
  const turn = [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ]
  const turned = points.map((_, i) => {
    const start = i - (i % 3)
    return turn[i % 3].reduce((sum, value, axis) => sum + value * points[start + axis], 0)
  })
  const scale = turned.reduce((sum, value, i) => sum + value * reference[i], 0) / turned.reduce((sum, value) => sum + value * value, 0)
  return { points: turned.map((value) => value * scale), yaw: Math.asin(Math.min(Math.max(turn[0][2], -1), 1)), pitch: Math.atan2(turn[1][2], turn[2][2]) }
}

/** Least squares with the sliders held between -1 and 1, one slider at a time. */
export function solveSliders(difference: number[], moves: Partial<Record<FaceSliderId, number[]>>, caution = CAUTION): FaceSliderValues {
  const weight = (i: number) => (i % 3 === 2 ? DEPTH_WEIGHT ** 2 : 1)
  const sliders = (Object.entries(moves) as [FaceSliderId, number[]][]).map(([id, move]) => ({
    id,
    move,
    size: move.reduce((sum, value, i) => sum + value * value * weight(i), 0),
    value: 0,
  }))
  const rest = [...difference]
  for (let round = 0; round < 300; round++) {
    for (const slider of sliders) {
      const pull = slider.move.reduce((sum, value, i) => sum + value * rest[i] * weight(i), 0)
      const value = Math.min(Math.max((pull + slider.size * slider.value) / (slider.size + caution), -1), 1)
      const change = value - slider.value
      if (change === 0) continue
      slider.value = value
      slider.move.forEach((move, i) => (rest[i] -= move * change))
    }
  }
  return Object.fromEntries(sliders.map(({ id, value }) => [id, Math.round(value * 20) / 20]))
}

/** Reads one face from several pictures of it, taken moments apart. */
export async function scanFace(
  pictures: (HTMLCanvasElement | ImageBitmap)[],
  gender: Gender,
  heritageId: HeritageId | null,
): Promise<FaceSliderValues | FaceScanProblem> {
  const [detector, data] = await Promise.all([loadFaceDetector(), import('./faceReaderData.json').then((file) => file.default as FaceReaderData)])
  const base = data.base[gender][heritageId ?? 'none']
  const readings = pictures.flatMap((picture) => {
    const [landmarks] = detector.detect(picture).faceLandmarks
    return landmarks ? [alignTo(base, pickPoints(landmarks, picture.width / picture.height))] : []
  })
  if (readings.length === 0) return 'noFace'
  const straight = readings.filter(({ yaw, pitch }) => Math.abs(yaw) < MAX_TURN && Math.abs(pitch) < MAX_TURN)
  if (straight.length === 0) return 'turnedAway'
  const difference = base.map((value, i) => straight.reduce((sum, { points }) => sum + points[i], 0) / straight.length - value)
  return solveSliders(difference, data.moves[gender])
}
