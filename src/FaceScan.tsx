import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BackButton } from './BackButton'
import { pulse } from './cardPulse'
import type { Gender } from './bodyShape'
import { loadFaceDetector, scanFace, type FaceScanProblem } from './faceReader'
import type { FaceSliderValues, HeritageId } from './faceShape'

/** Pictures taken for one reading, and the pause between them (ms). */
const SHOTS = 5
const SHOT_GAP = 120
/** Longest side of the pictures (pixels); more does not make the reading better. */
const PICTURE_SIZE = 1024

type Problem = FaceScanProblem | 'noCamera' | 'scanFailed'

type FaceScanProps = {
  gender: Gender
  heritageId: HeritageId | null
  labels: Record<'scanFace' | 'scanHint' | 'scanPrivacy' | 'scanNow' | 'scanning' | 'takePhoto' | 'back' | Problem, string>
  onScan: (values: FaceSliderValues) => void
}

function toCanvas(picture: HTMLVideoElement | ImageBitmap, width: number, height: number) {
  const scale = Math.min(PICTURE_SIZE / Math.max(width, height), 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Camera button; it opens a mirror in which the player's face is read into the sliders. */
export function FaceScan({ gender, heritageId, labels, onScan }: FaceScanProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [hasPicture, setHasPicture] = useState(false)
  const [isReading, setIsReading] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)

  // The camera runs only while the mirror is open.
  useEffect(() => {
    if (!isOpen) return
    let closed = false
    let stream: MediaStream | undefined
    const stop = () => stream?.getTracks().forEach((track) => track.stop())
    async function start() {
      // Browsers hide the camera from pages without https; a photo still works there.
      if (!navigator.mediaDevices) throw new Error('No camera access')
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false })
      const video = videoRef.current
      if (closed || !video) return stop()
      video.srcObject = stream
      await video.play()
      if (!closed) setHasPicture(true)
    }
    dialogRef.current?.showModal()
    start().catch(() => {
      if (!closed) setProblem('noCamera')
    })
    // Fetched meanwhile; a failure shows when the face is read.
    loadFaceDetector().catch(() => {})
    return () => {
      closed = true
      stop()
    }
  }, [isOpen])

  function open() {
    setHasPicture(false)
    setIsReading(false)
    setProblem(null)
    setIsOpen(true)
  }

  async function read(takePictures: () => Promise<HTMLCanvasElement[]>) {
    const dialog = dialogRef.current
    setProblem(null)
    setIsReading(true)
    try {
      const result = await scanFace(await takePictures(), gender, heritageId)
      // Closed in the meantime: the player changed their mind.
      if (!dialog?.open) return
      if (typeof result === 'string') {
        setProblem(result)
      } else {
        onScan(result)
        dialog.close()
      }
    } catch {
      setProblem('scanFailed')
    } finally {
      setIsReading(false)
    }
  }

  function readCamera() {
    void read(async () => {
      const pictures: HTMLCanvasElement[] = []
      for (let shot = 0; shot < SHOTS; shot++) {
        if (shot > 0) await new Promise((resolve) => setTimeout(resolve, SHOT_GAP))
        const video = videoRef.current
        if (video) pictures.push(toCanvas(video, video.videoWidth, video.videoHeight))
      }
      return pictures
    })
  }

  function readPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // The same photo may be chosen again.
    event.target.value = ''
    if (!file) return
    void read(async () => {
      const photo = await createImageBitmap(file)
      return [toCanvas(photo, photo.width, photo.height)]
    })
  }

  return (
    <>
      <button type="button" className="stat-card magic-card face-scan-button" aria-label={labels.scanFace} title={labels.scanFace} onClick={(event) => {
        pulse(event.currentTarget)
        open()
      }}>
        <svg viewBox="0 0 32 28" aria-hidden="true" focusable="false">
          <path
            fillRule="evenodd"
            d="M10 4.500 11.200 1.600Q11.600.6 12.700.6H19.300Q20.400.6 20.800 1.600L22 4.500H24.300V3H28.500V4.500Q31.500 4.800 31.500 8V24Q31.500 27.400 28 27.400H4Q.5 27.400.5 24V8Q.5 4.500 4 4.500ZM16 7.300A8.200 8.200 0 1 0 16 23.700 8.200 8.200 0 1 0 16 7.300ZM16 10.300A5.200 5.200 0 1 1 16 20.700 5.200 5.200 0 1 1 16 10.300ZM4.600 7A1.500 1.500 0 1 0 4.600 10 1.500 1.500 0 1 0 4.600 7Z"
          />
        </svg>
      </button>
      {isOpen && (
        <dialog ref={dialogRef} className="face-scan" aria-labelledby="face-scan-title" onClose={() => setIsOpen(false)}>
          <h2 className="character-heading" id="face-scan-title">{labels.scanFace}</h2>
          <div className={`face-scan__mirror${isReading ? ' is-reading' : ''}`}>
            <video ref={videoRef} muted playsInline aria-hidden="true" />
            <span className="face-scan__oval" aria-hidden="true" />
          </div>
          <p className="face-scan__hint" role="status">{isReading ? labels.scanning : problem ? labels[problem] : labels.scanHint}</p>
          {problem === 'noCamera' || !hasPicture ? (
            <button
              type="button"
              className="enter-button"
              disabled={isReading || (problem === null && !hasPicture)}
              onClick={() => fileRef.current?.click()}
            >
              {labels.takePhoto}
            </button>
          ) : (
            <button type="button" className="enter-button" disabled={isReading} onClick={readCamera}>{labels.scanNow}</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" capture="user" hidden onChange={readPhoto} />
          <p className="face-scan__privacy">{labels.scanPrivacy}</p>
          <BackButton label={labels.back} onClick={() => dialogRef.current?.close()} />
        </dialog>
      )}
    </>
  )
}
