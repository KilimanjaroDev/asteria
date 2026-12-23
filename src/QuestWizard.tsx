import { useEffect, useRef, useState } from 'react'
import { pulse } from './cardPulse'
import { QuestCard } from './QuestCard'
import {
  FREQUENCIES,
  MAX_QUEST_STATS,
  MAX_STEPS,
  MIN_STEPS,
  SUGGESTED_STEPS,
  questReward,
  type Frequency,
  type QuestDraft,
  type QuestKind,
} from './progress'
import { WIZARD_STEPS, questNotes, type WizardStep } from './questSteps'
import { StatEmblem } from './StatEmblem'
import { STATS, type StatId } from './stats'

export type WizardLabels = Record<
  | 'newQuest'
  | 'wizardKindQuestion'
  | 'questsMain'
  | 'questsSide'
  | 'mainQuestHint'
  | 'sideQuestHint'
  | 'wizardNameQuestion'
  | 'questName'
  | 'questNamePlaceholder'
  | 'questText'
  | 'questTextPlaceholder'
  | 'wizardRepeatQuestion'
  | 'once'
  | 'repeated'
  | 'howOften'
  | 'stepsTotal'
  | 'fewerSteps'
  | 'moreSteps'
  | 'wizardStatsQuestion'
  | 'wizardStatsHint'
  | 'wizardSummary'
  | 'statsRaised'
  | 'wizardNext'
  | 'createQuest'
  | 'reward'
  | 'gold'
  | 'questDone'
  | Frequency
  | StatId,
  string
>

const STEPS = WIZARD_STEPS

type QuestWizardProps = {
  /** The kind first chosen: that of the tab the wizard was opened from. */
  kind: QuestKind
  language: string
  labels: WizardLabels
  /** The question on the screen; the Quest Log keeps it, so that its knife leads a step back. */
  step: WizardStep
  onStep: (step: WizardStep) => void
  onCreate: (draft: QuestDraft) => void
}

/**
 * Asks what the new quest is, one question to a screen: its kind, name, how many times it is done and what it trains.
 * The reward is the game's to work out.
 */
export function QuestWizard({ kind: firstKind, step, onStep: setStep, language, labels, onCreate }: QuestWizardProps) {
  const [kind, setKind] = useState<QuestKind>(firstKind)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [repeated, setRepeated] = useState(false)
  const [frequency, setFrequency] = useState<Frequency>('daily')
  const [steps, setSteps] = useState(SUGGESTED_STEPS.daily)
  /** The count the player typed, kept as text while it is being typed. */
  const [stepsText, setStepsText] = useState(String(SUGGESTED_STEPS.daily))
  const [stats, setStats] = useState<readonly StatId[]>([])
  const questionRef = useRef<HTMLHeadingElement>(null)
  const index = STEPS.indexOf(step)

  // The question of a new step is read out and the view starts from it.
  const firstStep = useRef(true)
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false
      return
    }
    questionRef.current?.focus()
  }, [step])

  const draft: QuestDraft = { kind, name, text, frequency: repeated ? frequency : null, steps: repeated ? steps : 1, stats }
  const canGoOn = step === 'name' ? name.trim().length > 0 : step === 'stats' ? stats.length > 0 : true

  function goOn() {
    if (!canGoOn) return
    if (step === 'summary') onCreate(draft)
    else setStep(STEPS[index + 1])
  }

  function setCount(count: number) {
    const next = Math.min(MAX_STEPS, Math.max(MIN_STEPS, count))
    setSteps(next)
    setStepsText(String(next))
  }

  function chooseFrequency(next: Frequency) {
    setFrequency(next)
    setCount(SUGGESTED_STEPS[next])
  }

  const question = {
    kind: labels.wizardKindQuestion,
    name: labels.wizardNameQuestion,
    repeat: labels.wizardRepeatQuestion,
    stats: labels.wizardStatsQuestion,
    summary: labels.wizardSummary,
  }[step]

  return (
    <div className="quest-wizard">
      <div className="quest-wizard__top">
        <p className="quest-wizard__title" lang={language}>{labels.newQuest}</p>
        <p className="quest-wizard__count" aria-hidden="true">{index + 1} / {STEPS.length}</p>
      </div>
      <h2 className="quest-wizard__question" ref={questionRef} tabIndex={-1} id="quest-wizard-question">
        {question}
      </h2>

      {step === 'kind' && (
        <div className="magic-cards quest-tabs" role="radiogroup" aria-labelledby="quest-wizard-question">
          {(['main', 'side'] as const).map((id) => (
            <label key={id} className={`stat-card magic-card quest-tab quest-tab--${id} quest-kind`}>
              <input
                type="radio"
                name="quest-new-kind"
                value={id}
                checked={kind === id}
                onChange={(event) => {
                  setKind(id)
                  if (event.target.parentElement) pulse(event.target.parentElement)
                }}
              />
              <span className="magic-card__name" lang={language}>{id === 'main' ? labels.questsMain : labels.questsSide}</span>
              <span className="quest-kind__hint">{id === 'main' ? labels.mainQuestHint : labels.sideQuestHint}</span>
            </label>
          ))}
        </div>
      )}

      {step === 'name' && (
        <div className="quest-fields">
          <label className="quest-field">
            <span className="quest-field__label">{labels.questName}</span>
            <input
              className="name-input quest-field__input"
              value={name}
              maxLength={40}
              placeholder={labels.questNamePlaceholder}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                // The Quest Log lies inside the form of the scene: Enter goes on here instead of sending that.
                if (event.key !== 'Enter') return
                event.preventDefault()
                goOn()
              }}
            />
          </label>
          <label className="quest-field">
            <span className="quest-field__label">{labels.questText}</span>
            <textarea
              className="name-input quest-field__input quest-field__text"
              value={text}
              maxLength={200}
              rows={3}
              placeholder={labels.questTextPlaceholder}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
        </div>
      )}

      {step === 'repeat' && (
        <>
          <div className="magic-cards quest-tabs" role="radiogroup" aria-labelledby="quest-wizard-question">
            {[false, true].map((several) => (
              <label key={String(several)} className={`stat-card magic-card quest-tab quest-tab--${several ? 'side' : 'main'}`}>
                <input
                  type="radio"
                  name="quest-new-repeat"
                  checked={repeated === several}
                  onChange={(event) => {
                    setRepeated(several)
                    if (event.target.parentElement) pulse(event.target.parentElement)
                  }}
                />
                <span className="magic-card__name" lang={language}>{several ? labels.repeated : labels.once}</span>
              </label>
            ))}
          </div>
          {repeated && (
            <>
              <p className="quest-field__label" id="quest-new-often">{labels.howOften}</p>
              <div className="magic-cards quest-often" role="radiogroup" aria-labelledby="quest-new-often">
                {FREQUENCIES.map((id) => (
                  <label key={id} className="stat-card magic-card quest-tab">
                    <input
                      type="radio"
                      name="quest-new-often"
                      value={id}
                      checked={frequency === id}
                      onChange={(event) => {
                        chooseFrequency(id)
                        if (event.target.parentElement) pulse(event.target.parentElement)
                      }}
                    />
                    <span className="magic-card__name" lang={language}>{labels[id]}</span>
                  </label>
                ))}
              </div>
              <p className="quest-field__label" id="quest-new-steps">{labels.stepsTotal}</p>
              <div className="stat-card quest-steps">
                <button type="button" className="stat-step" aria-label={labels.fewerSteps} disabled={steps <= MIN_STEPS} onClick={() => setCount(steps - 1)}>
                  <span className="stat-step__symbol" aria-hidden="true">−</span>
                </button>
                <input
                  className="quest-steps__value"
                  type="number"
                  inputMode="numeric"
                  min={MIN_STEPS}
                  max={MAX_STEPS}
                  value={stepsText}
                  aria-labelledby="quest-new-steps"
                  onChange={(event) => {
                    setStepsText(event.target.value)
                    const typed = Number.parseInt(event.target.value, 10)
                    if (typed >= MIN_STEPS && typed <= MAX_STEPS) setSteps(typed)
                  }}
                  onBlur={() => setCount(steps)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault()
                  }}
                />
                <button type="button" className="stat-step" aria-label={labels.moreSteps} disabled={steps >= MAX_STEPS} onClick={() => setCount(steps + 1)}>
                  <span className="stat-step__symbol" aria-hidden="true">+</span>
                </button>
              </div>
            </>
          )}
        </>
      )}

      {step === 'stats' && (
        <>
          <p className="quest-wizard__hint">{labels.wizardStatsHint}</p>
          <div className="magic-cards quest-stats" role="group" aria-labelledby="quest-wizard-question">
            {STATS.map((stat) => {
              const checked = stats.includes(stat)
              const full = !checked && stats.length >= MAX_QUEST_STATS
              return (
                <label key={stat} className={`stat-card magic-card quest-stat${full ? ' quest-stat--full' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={full}
                    onChange={(event) => {
                      setStats(checked ? stats.filter((one) => one !== stat) : [...stats, stat])
                      if (event.target.parentElement) pulse(event.target.parentElement)
                    }}
                  />
                  <StatEmblem stat={stat} />
                  <span className="magic-card__name" lang={language}>{labels[stat]}</span>
                </label>
              )
            })}
          </div>
        </>
      )}

      {step === 'summary' && (
        <ul className="quest-list">
          <QuestCard
            name={name.trim()}
            text={text.trim()}
            language={language}
            reward={questReward(kind, draft.steps)}
            notes={[kind === 'main' ? labels.questsMain : labels.questsSide, ...questNotes(draft, labels)]}
            labels={labels}
          />
        </ul>
      )}

      <button type="button" className="enter-button character-continue quest-wizard__next" disabled={!canGoOn} onClick={goOn}>
        <span className="button-flourish" aria-hidden="true">✦</span>
        <span>{step === 'summary' ? labels.createQuest : labels.wizardNext}</span>
        <span className="button-flourish" aria-hidden="true">✦</span>
      </button>
    </div>
  )
}
