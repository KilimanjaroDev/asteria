import { useEffect, useRef } from 'react'
import { BackButton } from './BackButton'
import type { SoundSettings } from './soundSettings'

type SettingsDialogProps = {
  sound: SoundSettings
  language: string
  labels: Record<'settings' | 'music' | 'effects' | 'turnOn' | 'turnOff' | 'back', string>
  onChange: (change: Partial<SoundSettings>) => void
  /** The player has set a new level of the effects: time to let it be heard. */
  onEffectsSet: () => void
  onClose: () => void
}

/** How loud the music and the effects are, each with a button that silences it. */
export function SettingsDialog({ sound, language, labels, onChange, onEffectsSet, onClose }: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog?.open) dialog?.showModal()
  }, [])

  const rows = [
    { name: labels.music, level: sound.music, isOn: sound.isMusicOn, set: (music: number) => onChange({ music, isMusicOn: true }), toggle: () => onChange({ isMusicOn: !sound.isMusicOn }) },
    {
      name: labels.effects,
      level: sound.effects,
      isOn: sound.isEffectsOn,
      set: (effects: number) => onChange({ effects, isEffectsOn: true }),
      toggle: () => onChange({ isEffectsOn: !sound.isEffectsOn }),
      onSet: onEffectsSet,
    },
  ]

  return (
    <dialog
      ref={dialogRef}
      className="settings"
      aria-labelledby="settings-title"
      onClose={onClose}
      // The dialog itself is only touched outside its content.
      onClick={(event) => event.target === event.currentTarget && dialogRef.current?.close()}
    >
      <div className="settings__content">
        <h2 className="settings__title" id="settings-title" lang={language}>{labels.settings}</h2>
        {rows.map(({ name, level, isOn, set, toggle, onSet }) => (
          <div key={name} className={`settings__row${isOn && level > 0 ? '' : ' is-silent'}`}>
            <span className="settings__name" lang={language}>{name}</span>
            <button type="button" className="settings__toggle" aria-label={`${name}: ${isOn ? labels.turnOff : labels.turnOn}`} onClick={toggle}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path className="settings__speaker" d="M3 9.200H7L12.500 4.500V19.500L7 14.800H3Z" />
                {isOn && level > 0 ? <path d="M15.500 9Q17.700 12 15.500 15M18.300 6.300Q22.300 12 18.300 17.700" /> : <path d="M16 9 21.500 15M21.500 9 16 15" />}
              </svg>
            </button>
            <input
              className="body-panel__slider settings__slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={level}
              aria-label={name}
              onChange={(event) => set(Number(event.target.value))}
              onPointerUp={onSet}
              onKeyUp={onSet}
            />
          </div>
        ))}
        <BackButton label={labels.back} onClick={() => dialogRef.current?.close()} />
      </div>
    </dialog>
  )
}
