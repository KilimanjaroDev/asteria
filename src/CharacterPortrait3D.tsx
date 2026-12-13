import { useEffect, useRef, useState, type ReactNode } from 'react'

type CharacterPortrait3DProps = {
  modelUrl: string
  /** Shown until the model is ready, and kept if WebGL or loading fails. */
  fallback: ReactNode
}

/** Clip that loops underneath everything else. */
const BASE_CLIP = 'Idle'
/** Seconds of calm between two random clips. */
const CLIP_GAP = [4, 10] as const
/** Seconds before the first random clip. */
const FIRST_CLIP_DELAY = [2, 4] as const
/** Seconds between random blinks. */
const BLINK_GAP = [2, 6] as const
const DOUBLE_BLINK_CHANCE = 0.15
const BLINK_CLOSE = 0.08
const BLINK_OPEN = 0.14

/**
 * Close head-and-shoulders shot (164 mm lens, 3:4), so the face reads larger
 * here than in the full-height character view later. The camera is placed
 * relative to the head bone, so every character gets the same framing
 * whatever their height. Matches the PortraitCam in the Blender working file.
 */
const CAMERA_FOV = 12.53
const HEAD_TO_CAMERA = [0, -0.021, 1.818] as const
const HEAD_TO_TARGET = [0, -0.01, 0] as const
const HEAD_BONE = 'head'

const SKIN_COLOR = 0xe2b08c

function randomBetween([min, max]: readonly [number, number]) {
  return min + Math.random() * (max - min)
}

function blinkAmount(elapsed: number) {
  if (elapsed < 0) return 0
  if (elapsed < BLINK_CLOSE) return elapsed / BLINK_CLOSE
  const opening = (elapsed - BLINK_CLOSE) / BLINK_OPEN
  return opening < 1 ? 1 - opening : 0
}

export function CharacterPortrait3D({ modelUrl, fallback }: CharacterPortrait3DProps) {
  const hostRef = useRef<HTMLSpanElement>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    let disposed = false
    let cleanup = () => {}

    async function start(container: HTMLSpanElement) {
      const THREE = await import('three')
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      if (disposed) return

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.NeutralToneMapping
      const canvas = renderer.domElement
      canvas.className = 'character-portrait-3d__canvas'
      canvas.setAttribute('aria-hidden', 'true')

      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 3 / 4, 0.1, 10)

      scene.add(new THREE.HemisphereLight(0xfff4e6, 0x6b4a3a, 1.3))
      const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
      keyLight.position.set(1.2, 2.2, 2.5)
      const rimLight = new THREE.DirectionalLight(0xffd9b0, 1.1)
      rimLight.position.set(-1.5, 1.8, -1)
      scene.add(keyLight, rimLight)

      const gltf = await new GLTFLoader().loadAsync(modelUrl)
      if (disposed) {
        renderer.dispose()
        return
      }

      const model = gltf.scene
      scene.add(model)

      model.updateMatrixWorld(true)
      const head = model.getObjectByName(HEAD_BONE)
      if (!head) throw new Error(`Model has no "${HEAD_BONE}" bone`)
      const headPosition = head.getWorldPosition(new THREE.Vector3())
      camera.position.copy(headPosition).add(new THREE.Vector3(...HEAD_TO_CAMERA))
      camera.lookAt(headPosition.clone().add(new THREE.Vector3(...HEAD_TO_TARGET)))

      // Meshes with face shape keys: the body carries the animation, the
      // eyelashes and eyebrows copy its values by shape key name.
      const morphMeshes: InstanceType<typeof THREE.Mesh>[] = []
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        if (object.morphTargetDictionary && object.morphTargetInfluences) morphMeshes.push(object)
      })
      const vertexCount = (mesh: InstanceType<typeof THREE.Mesh>) => mesh.geometry.attributes.position.count
      const body = morphMeshes.reduce<InstanceType<typeof THREE.Mesh> | undefined>(
        (largest, mesh) => (!largest || vertexCount(mesh) > vertexCount(largest) ? mesh : largest),
        undefined,
      )
      if (!body?.morphTargetDictionary || !body.morphTargetInfluences) throw new Error('Body mesh has no shape keys')
      const bodyDictionary = body.morphTargetDictionary
      const bodyInfluences = body.morphTargetInfluences
      const animatedInfluences = bodyInfluences.slice()
      const followers = morphMeshes.filter((mesh) => mesh !== body)
      const blinkIndices = ['eyeBlinkLeft', 'eyeBlinkRight']
        .map((name) => bodyDictionary[name])
        .filter((index): index is number => index !== undefined)

      // The draft has no skin material yet.
      body.material = new THREE.MeshStandardMaterial({ color: SKIN_COLOR, roughness: 0.6 })

      // Hair cards overlap, so sorted alpha blending flickers. Cut them out
      // with an alpha test and write depth instead.
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || !/hair/i.test(object.name)) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          material.transparent = false
          material.alphaTest = 0.5
          material.depthWrite = true
          material.alphaToCoverage = true
        }
      })

      const mixer = new THREE.AnimationMixer(model)
      const baseClip = gltf.animations.find((clip) => clip.name === BASE_CLIP)
      if (baseClip) mixer.clipAction(baseClip).play()

      // Random clips start and end in the neutral pose and play on top of the base loop.
      const randomActions = gltf.animations
        .filter((clip) => clip.name !== BASE_CLIP)
        .map((clip) => {
          THREE.AnimationUtils.makeClipAdditive(clip)
          const action = mixer.clipAction(clip)
          action.setLoop(THREE.LoopOnce, 1)
          return action
        })

      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

      let time = 0
      let lastFrame = performance.now()
      let nextClipAt = randomBetween(FIRST_CLIP_DELAY)
      let clipPlaying = false
      let lastClipIndex = -1
      let blinkStartedAt = -1
      let nextBlinkAt = randomBetween(BLINK_GAP)

      mixer.addEventListener('finished', () => {
        clipPlaying = false
        nextClipAt = time + randomBetween(CLIP_GAP)
      })

      function startRandomClip() {
        if (randomActions.length === 0) return
        let index = Math.floor(Math.random() * randomActions.length)
        if (randomActions.length > 1 && index === lastClipIndex) {
          index = (index + 1 + Math.floor(Math.random() * (randomActions.length - 1))) % randomActions.length
        }
        lastClipIndex = index
        clipPlaying = true
        randomActions[index].reset().play()
      }

      function update(deltaSeconds: number) {
        time += deltaSeconds

        if (!clipPlaying && time >= nextClipAt) startRandomClip()

        if (time >= nextBlinkAt) {
          blinkStartedAt = time
          nextBlinkAt = time + (Math.random() < DOUBLE_BLINK_CHANCE ? 0.3 : randomBetween(BLINK_GAP))
        }

        // The mixer only writes a shape key when its value changes, so put back
        // what it wrote last time before the blink overlay is replaced.
        for (let index = 0; index < bodyInfluences.length; index++) bodyInfluences[index] = animatedInfluences[index]
        mixer.update(deltaSeconds)
        for (let index = 0; index < bodyInfluences.length; index++) animatedInfluences[index] = bodyInfluences[index]

        const blink = blinkAmount(time - blinkStartedAt)
        for (const index of blinkIndices) bodyInfluences[index] = Math.max(bodyInfluences[index], blink)

        for (const mesh of followers) {
          const dictionary = mesh.morphTargetDictionary
          const influences = mesh.morphTargetInfluences
          if (!dictionary || !influences) continue
          for (const [name, index] of Object.entries(dictionary)) {
            const bodyIndex = bodyDictionary[name]
            influences[index] = bodyIndex === undefined ? 0 : bodyInfluences[bodyIndex]
          }
        }
      }

      function renderFrame() {
        const now = performance.now()
        const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.1)
        lastFrame = now
        update(deltaSeconds)
        renderer.render(scene, camera)
      }

      function resize() {
        const width = container.clientWidth
        const height = container.clientHeight
        if (width === 0 || height === 0) return
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        if (prefersReducedMotion) renderer.render(scene, camera)
      }

      container.appendChild(canvas)
      const resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(container)
      resize()

      let visibilityObserver: IntersectionObserver | undefined
      if (prefersReducedMotion) {
        update(0)
        renderer.render(scene, camera)
      } else {
        // Only animate while the portrait is on screen.
        visibilityObserver = new IntersectionObserver(([entry]) => {
          if (entry?.isIntersecting) {
            lastFrame = performance.now()
            renderer.setAnimationLoop(renderFrame)
          } else {
            renderer.setAnimationLoop(null)
          }
        })
        visibilityObserver.observe(container)
      }

      setIsReady(true)

      cleanup = () => {
        renderer.setAnimationLoop(null)
        visibilityObserver?.disconnect()
        resizeObserver.disconnect()
        mixer.stopAllAction()
        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          for (const material of materials) {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture) value.dispose()
            }
            material.dispose()
          }
        })
        renderer.dispose()
        canvas.remove()
      }
    }

    start(host).catch((error: unknown) => {
      // Keep the drawn portrait when WebGL or the model is unavailable.
      console.warn('3D portrait unavailable, showing the drawn portrait instead.', error)
    })

    return () => {
      disposed = true
      cleanup()
      setIsReady(false)
    }
  }, [modelUrl])

  return (
    <span ref={hostRef} className={`character-portrait-3d${isReady ? ' is-ready' : ''}`}>
      {fallback}
    </span>
  )
}
