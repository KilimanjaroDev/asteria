// Makes the trousers of the man and the woman of dark sackcloth: weaves the cloth picture of both models
// (public/models/clothes/*-trousers.glb, the image "trousers_weave") and dyes the drawings of the Inventory
// (img/clothes/*-trousers.webp) from the user's drawings img/1_pants.png and img/2_pants.png. The shape stays as it is.
// The woman's drawing is already of sackcloth, so it is only cut out by its outline, never dyed.
// Run `npm run trousers` after a new export of the trousers, which brings the old cloth back.
import fs from 'node:fs'
import sharp from 'sharp'

/** The colour of the sackcloth on average (sRGB): dark jute, a greyish brown. */
const SACKCLOTH = [57, 51, 42]
/** The cloth picture: its size, and threads across it in each direction; it repeats about every 28 cm on the trousers. */
const SIZE = 512
const THREADS = 64

const clamp = (x) => Math.min(Math.max(x, 0), 1)
const toLight = (value) => (value / 255) ** 2.2
const toValue = (light) => Math.round(255 * clamp(light) ** (1 / 2.2))
/** A fixed random number for whole numbers, 0 to 1, the same on every run. */
const random = (...keys) => {
  const s = Math.sin(keys.reduce((sum, key, i) => sum + key * [127.1, 311.7, 74.7, 269.5][i % 4], 0)) * 43758.5453
  return s - Math.floor(s)
}
/** A soft wave along a thread that comes round to itself at the end of the picture, so that the picture repeats without a seam. */
const wave = (along, key, turns = [1, 2, 3, 5]) => turns.reduce((sum, turn, i) => sum + Math.sin(((along / SIZE) * turn + random(key, i)) * 2 * Math.PI) / (i + 1.5), 0) / 1.6
/** Jute is thick and thin by turns along a short stretch of thread. */
const SLUBS = [7, 11, 17, 23]

/** Plain weave of coarse, uneven jute threads, with dark gaps between them where the weave is open. */
function weave() {
  const pitch = SIZE / THREADS
  const target = SACKCLOTH.map(toLight)
  const light = new Float32Array(SIZE * SIZE * 3)
  /** How thick and how light a thread is at a place along it. */
  const thread = (index, along, key) => {
    const slub = wave(along, index * 7 + key, SLUBS)
    return { width: 0.64 + 0.08 * random(index, key) + 0.16 * slub, shade: 0.95 + 0.08 * random(index, key, 3) + 0.12 * slub, tint: random(index, key, 9) }
  }
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const [column, row] = [Math.floor(x / pitch), Math.floor(y / pitch)]
      const [u, v] = [(x % pitch + 0.5) / pitch - 0.5, (y % pitch + 0.5) / pitch - 0.5]
      const warp = thread(column, y, 1)
      const weft = thread(row, x, 2)
      // The threads wander a little sideways, as jute does.
      const warpOff = Math.abs(u - 0.06 * wave(y, column + 101)) / (warp.width / 2)
      const weftOff = Math.abs(v - 0.06 * wave(x, row + 211)) / (weft.width / 2)
      const isWarpOver = (column + row) % 2 === 0
      const layers = isWarpOver ? [[warp, warpOff, v], [weft, weftOff, u]] : [[weft, weftOff, u], [warp, warpOff, v]]
      let shade = 0.22
      let tint = 0.5
      for (const [[{ shade: own, tint: hue }, off, across], depth] of layers.map((layer, i) => [layer, i])) {
        if (off >= 1) continue
        // Round across the thread, and darker where it dips under the next one.
        const round = 1 - 0.38 * off * off
        const dip = depth === 0 ? 0.78 + 0.22 * Math.cos(across * Math.PI) : 0.62
        // Every stretch of thread between two crossings is a little lighter or darker than the next, so that no lines run through the cloth.
        shade = own * round * dip * (0.84 + 0.32 * random(column, row, depth + 11))
        tint = hue
        break
      }
      // A few lighter and greyer threads, and a faint cloud over the cloth, as on sacking that has been used.
      const cloud = 1 + 0.07 * wave(x + y, 31) * wave(x - y + SIZE, 47)
      const warm = [1.02 + 0.06 * (tint - 0.5), 1, 0.96 - 0.1 * (tint - 0.5)]
      for (let i = 0; i < 3; i += 1) light[(y * SIZE + x) * 3 + i] = shade * cloud * warm[i]
    }
  }
  // The average is the colour of the sackcloth, for it is all that is left when the cloth is seen from afar.
  const mean = [0, 1, 2].map((i) => light.filter((_, k) => k % 3 === i).reduce((sum, value) => sum + value, 0) / (SIZE * SIZE))
  const pixels = Buffer.alloc(SIZE * SIZE * 3)
  for (let k = 0; k < pixels.length; k += 1) pixels[k] = toValue((light[k] * target[k % 3]) / mean[k % 3])
  return sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: 90 }).toBuffer()
}

/** Puts a new picture in the place of the named one in a GLB file. */
function replaceImage(file, name, picture) {
  const data = fs.readFileSync(file)
  const jsonLength = data.readUInt32LE(12)
  const json = JSON.parse(data.subarray(20, 20 + jsonLength))
  const binary = data.subarray(28 + jsonLength)
  const parts = json.bufferViews.map((view) => binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength))
  const image = json.images.find((one) => one.name === name)
  if (!image) throw new Error(`${file} has no picture ${name}`)
  parts[image.bufferView] = picture
  image.mimeType = 'image/webp'
  let at = 0
  const chunks = parts.map((part, i) => {
    json.bufferViews[i].byteOffset = at
    json.bufferViews[i].byteLength = part.length
    const pad = (4 - (part.length % 4)) % 4
    at += part.length + pad
    return Buffer.concat([part, Buffer.alloc(pad)])
  })
  json.buffers[0].byteLength = at
  let text = Buffer.from(JSON.stringify(json))
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)])
  const head = Buffer.alloc(20)
  head.write('glTF', 0)
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(28 + text.length + at, 8)
  head.writeUInt32LE(text.length, 12)
  head.write('JSON', 16)
  const binaryHead = Buffer.alloc(8)
  binaryHead.writeUInt32LE(at, 0)
  binaryHead.write('BIN\0', 4)
  fs.writeFileSync(file, Buffer.concat([head, text, binaryHead, ...chunks]))
}

/**
 * The drawing of the Inventory: the user's drawing dyed (its light and shade stay, the colour becomes that of the
 * sackcloth, a little coarser in grain), then cut to the garment and made 512 pixels at most, as the other pictures.
 */
async function dyeDrawing(from, to) {
  const { data, info } = await sharp(from).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const count = width * height
  let mean = 0
  let solid = 0
  for (let i = 0; i < count; i += 1) {
    if (data[i * 4 + 3] < 200) continue
    mean += (toLight(data[i * 4]) * 0.3 + toLight(data[i * 4 + 1]) * 0.55 + toLight(data[i * 4 + 2]) * 0.15)
    solid += 1
  }
  mean /= solid
  // The drawings are seen without the warm light of the evening, so they are a little warmer themselves, to look like the trousers on the figure.
  const target = SACKCLOTH.map(toLight).map((value, k) => value * [1.1, 1, 0.86][k])
  const color = new Float32Array(count * 3)
  const isKnown = new Uint8Array(count)
  for (let i = 0; i < count; i += 1) {
    if (data[i * 4 + 3] <= 200) continue
    const x = i % width
    const y = Math.floor(i / width)
    const brightness = (toLight(data[i * 4]) * 0.3 + toLight(data[i * 4 + 1]) * 0.55 + toLight(data[i * 4 + 2]) * 0.15) / mean
    // The coarse grain of jute: short uneven threads across and down.
    const grain = 1 + 0.09 * (random(Math.floor(x / 3), Math.floor(y / 9), 5) - 0.5) + 0.09 * (random(Math.floor(x / 9), Math.floor(y / 3), 6) - 0.5)
    for (let k = 0; k < 3; k += 1) color[i * 3 + k] = 255 * clamp(target[k] * brightness * grain) ** (1 / 2.2)
    isKnown[i] = 1
  }
  // The colour of the edge is carried outwards, so that no halo shows when the picture is made smaller.
  let box = [width, height, 0, 0]
  for (let i = 0; i < count; i += 1) {
    if (data[i * 4 + 3] <= 8) continue
    const x = i % width
    const y = Math.floor(i / width)
    box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]
  }
  for (let round = 0; round < 24; round += 1) {
    const added = []
    for (let i = 0; i < count; i += 1) {
      if (isKnown[i]) continue
      const x = i % width
      const sum = [0, 0, 0]
      let near = 0
      for (const other of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (other < 0 || other >= count || !isKnown[other]) continue
        near += 1
        for (let k = 0; k < 3; k += 1) sum[k] += color[other * 3 + k]
      }
      if (near) added.push([i, sum.map((value) => value / near)])
    }
    for (const [i, value] of added) {
      isKnown[i] = 1
      color.set(value, i * 3)
    }
  }
  const rgb = Buffer.alloc(count * 3)
  const alpha = Buffer.alloc(count)
  for (let i = 0; i < count; i += 1) {
    alpha[i] = data[i * 4 + 3] < 8 ? 0 : data[i * 4 + 3]
    for (let k = 0; k < 3; k += 1) rgb[i * 3 + k] = isKnown[i] ? color[i * 3 + k] : 60
  }
  const left = Math.max(box[0] - 4, 0)
  const top = Math.max(box[1] - 4, 0)
  const cut = { left, top, width: Math.min(box[2] + 5, width) - left, height: Math.min(box[3] + 5, height) - top }
  const size = { width: 512, height: 512, fit: 'inside' }
  const colours = await sharp(rgb, { raw: { width, height, channels: 3 } }).extract(cut).resize(size).raw().toBuffer({ resolveWithObject: true })
  const clear = await sharp(alpha, { raw: { width, height, channels: 1 } }).extract(cut).resize(size).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true })
  const pixels = colours.info.width * colours.info.height
  const out = Buffer.alloc(pixels * 4)
  for (let i = 0; i < pixels; i += 1) {
    for (let k = 0; k < 3; k += 1) out[i * 4 + k] = colours.data[i * 3 + k]
    out[i * 4 + 3] = clear.data[i * clear.info.channels]
  }
  await sharp(out, { raw: { width: colours.info.width, height: colours.info.height, channels: 4 } }).webp({ quality: 90, exact: true }).toFile(to)
}

// Cuts a drawing that already has its colours by its outline (the faint haze round it is dropped) to 512 pixels.
async function cutDrawing(from, to) {
  const { data, info } = await sharp(from).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const box = [info.width, info.height, -1, -1]
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 4 + 3
      if (data[i] < 8) {
        data[i] = 0
        continue
      }
      box[0] = Math.min(box[0], x)
      box[1] = Math.min(box[1], y)
      box[2] = Math.max(box[2], x)
      box[3] = Math.max(box[3], y)
    }
  }
  const left = Math.max(box[0] - 4, 0)
  const top = Math.max(box[1] - 4, 0)
  const cut = { left, top, width: Math.min(box[2] + 5, info.width) - left, height: Math.min(box[3] + 5, info.height) - top }
  await sharp(data, { raw: info }).extract(cut).resize({ width: 512, height: 512, fit: 'inside' }).webp({ quality: 90, alphaQuality: 100 }).toFile(to)
}

const cloth = await weave()
for (const who of ['male', 'female']) replaceImage(`public/models/clothes/${who}-trousers.glb`, 'trousers_weave', cloth)
await dyeDrawing('img/1_pants.png', 'img/clothes/male-trousers.webp')
await cutDrawing('img/2_pants.png', 'img/clothes/female-trousers.webp')
