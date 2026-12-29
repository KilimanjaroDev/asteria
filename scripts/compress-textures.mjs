// Turns the pictures in the models of the scene into KTX2, which stays compressed on the graphics card:
// npm run textures. Run it after every new export of a model into public/models/scene; pictures that are
// KTX2 already are left alone. It takes some minutes.
//
// Colours become ETC1S (an eighth of the memory). Relief (normal) pictures become UASTC (a quarter), because
// ETC1S leaves steps on smooth stone and metal. So do the colours of the wardrobe: it stands close, and on its
// plain niches ETC1S shows as faint pink and green spots. The face of the merchant is as close.
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { encodeToKTX2 } from 'ktx2-encoder'
import sharp from 'sharp'

const root = new URL('..', import.meta.url)
const scene = new URL('public/models/scene/', root)
const JSON_CHUNK = 0x4e4f534a
const BINARY_CHUNK = 0x004e4942

async function imageDecoder(picture) {
  const { data, info } = await sharp(picture).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data: new Uint8Array(data), width: info.width, height: info.height }
}

const MODES = {
  color: { isUASTC: false, qualityLevel: 255, compressionLevel: 2, isPerceptual: true, isSetKTX2SRGBTransferFunc: true },
  data: { isUASTC: false, qualityLevel: 255, compressionLevel: 2, isPerceptual: false, isSetKTX2SRGBTransferFunc: false },
  closeColor: {
    isUASTC: true, uastcLDRQualityLevel: 2, needSupercompression: true, enableRDO: true, rdoQualityLevel: 3,
    isPerceptual: true, isSetKTX2SRGBTransferFunc: true,
  },
  relief: {
    isUASTC: true, uastcLDRQualityLevel: 2, needSupercompression: true, enableRDO: true, rdoQualityLevel: 1,
    isNormalMap: true, isPerceptual: false, isSetKTX2SRGBTransferFunc: false,
  },
}

/** What each picture is for, by its number. */
function usesOf(gltf) {
  const uses = new Map()
  const note = (info, use) => {
    if (!info) return
    const { source, extensions } = gltf.textures[info.index]
    uses.set(extensions?.EXT_texture_webp?.source ?? source, use)
  }
  for (const { pbrMetallicRoughness: surface, normalTexture, occlusionTexture, emissiveTexture } of gltf.materials ?? []) {
    note(surface?.metallicRoughnessTexture, 'data')
    note(occlusionTexture, 'data')
    note(surface?.baseColorTexture, 'color')
    note(emissiveTexture, 'color')
    note(normalTexture, 'relief')
  }
  return uses
}

const CLOSE = /^(wardrobe|archtop|merchant)_/
const modeOf = (use, name) => MODES[use === 'color' && CLOSE.test(name) ? 'closeColor' : use]

const padded = (bytes, filler) => Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4, filler)])
function chunk(type, bytes) {
  const head = Buffer.alloc(8)
  head.writeUInt32LE(bytes.length, 0)
  head.writeUInt32LE(type, 4)
  return Buffer.concat([head, bytes])
}

async function compress(name) {
  const file = new URL(name, scene)
  const glb = await readFile(file)
  const jsonLength = glb.readUInt32LE(12)
  const gltf = JSON.parse(glb.toString('utf8', 20, 20 + jsonLength))
  const binary = glb.subarray(28 + jsonLength)
  if (!gltf.images?.some(({ mimeType }) => mimeType !== 'image/ktx2')) return

  const parts = gltf.bufferViews.map(({ byteOffset = 0, byteLength }) => binary.subarray(byteOffset, byteOffset + byteLength))
  const uses = usesOf(gltf)
  for (const [index, image] of gltf.images.entries()) {
    if (image.mimeType === 'image/ktx2') continue
    const use = uses.get(index)
    if (!use) throw new Error(`${name}: nothing uses the picture ${image.name}.`)
    const picture = new Uint8Array(parts[image.bufferView])
    parts[image.bufferView] = Buffer.from(await encodeToKTX2(picture, { ...modeOf(use, image.name), generateMipmap: true, imageDecoder }))
    image.mimeType = 'image/ktx2'
  }
  for (const texture of gltf.textures) {
    const source = texture.extensions?.KHR_texture_basisu?.source ?? texture.extensions?.EXT_texture_webp?.source ?? texture.source
    delete texture.source
    texture.extensions = { KHR_texture_basisu: { source } }
  }
  const withBasis = (names = []) => [...names.filter((other) => !/EXT_texture_webp|KHR_texture_basisu/.test(other)), 'KHR_texture_basisu']
  gltf.extensionsUsed = withBasis(gltf.extensionsUsed)
  gltf.extensionsRequired = withBasis(gltf.extensionsRequired)

  let offset = 0
  const pieces = parts.map((part, index) => {
    const piece = padded(part, 0)
    Object.assign(gltf.bufferViews[index], { byteOffset: offset, byteLength: part.length })
    offset += piece.length
    return piece
  })
  gltf.buffers[0].byteLength = offset
  const body = Buffer.concat([chunk(JSON_CHUNK, padded(Buffer.from(JSON.stringify(gltf)), 0x20)), chunk(BINARY_CHUNK, Buffer.concat(pieces))])
  const head = Buffer.alloc(12)
  head.write('glTF', 0, 'latin1')
  head.writeUInt32LE(2, 4)
  head.writeUInt32LE(12 + body.length, 8)
  await writeFile(file, Buffer.concat([head, body]))
  console.log(`${name}: ${(glb.length / 2 ** 20).toFixed(1)} -> ${((12 + body.length) / 2 ** 20).toFixed(1)} MB`)
}

// The unpacker must be of the same version as three.js, so it is taken from there.
const unpacker = new URL('public/models/basis/', root)
await mkdir(unpacker, { recursive: true })
for (const name of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  await copyFile(fileURLToPath(new URL(`node_modules/three/examples/jsm/libs/basis/${name}`, root)), new URL(name, unpacker))
}
for (const name of (await readdir(scene)).filter((other) => other.endsWith('.glb'))) await compress(name)
