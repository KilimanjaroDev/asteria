import { useEffect, useRef, useState } from 'react'
import { pulse } from './cardPulse'
import { QuestCard } from './QuestCard'
import {
  AREAS,
  AREA_STATS,
  FREQUENCIES,
  LOCKED_QUEST_STATS,
  MAX_COUNT,
  MAX_QUEST_STATS,
  MIN_COUNT,
  MIN_FEW_WEEKDAYS,
  SUGGESTED_COUNT,
  UNIT_OF,
  WEEKDAYS,
  questReward,
  stepsOf,
  type Frequency,
  type QuestArea,
  type QuestDraft,
  type Weekday,
} from './progress'
import { QUEST_TYPES, WIZARD_STEPS, questNotes, questPlan, type NoteLabels, type QuestType, type WizardStep } from './questSteps'
import { StatEmblem } from './StatEmblem'
import { STATS, type StatId } from './stats'

export type WizardLabels = Record<
  | 'newQuest'
  | 'lessonName'
  | 'wizardWhatQuestion'
  | 'questsMain'
  | 'questsSide'
  | `${QuestType}Type`
  | `${QuestType}TypeHint`
  | `${QuestType}NamePlaceholder`
  | 'wizardAreaQuestion'
  | 'questName'
  | 'wizardFirstStepQuestion'
  | 'firstStepHint'
  | 'firstStepPlaceholder'
  | 'firstStepShown'
  | 'wizardCriteriaQuestion'
  | 'criteriaHint'
  | 'criteriaPlaceholder'
  | 'criteriaShown'
  | 'wizardRegularStepsQuestion'
  | 'regularStepsHint'
  | 'regularStepsPlaceholder'
  | 'regularStepsShown'
  | 'wizardRepeatQuestion'
  | 'once'
  | 'repeated'
  | 'howOften'
  | 'daysTotal'
  | 'weeksTotal'
  | 'monthsTotal'
  | 'whichWeekdays'
  | 'whichWeekday'
  | 'fewWeekdaysHint'
  | 'whichMonthDay'
  | 'remindAt'
  | 'fewerSteps'
  | 'moreSteps'
  | 'wizardStatsQuestion'
  | 'wizardStatsHint'
  | 'wizardSummary'
  | 'wizardSummaryHint'
  | 'statsRaised'
  | 'wizardNext'
  | 'createQuest'
  | 'reward'
  | 'gold'
  | 'questDone'
  | keyof NoteLabels,
  string
>

/** Today's day of the week and of the month: the first guess for a weekly or monthly quest. */
function today() {
  const now = new Date()
  return { weekday: (((now.getDay() + 6) % 7) + 1) as Weekday, monthDay: now.getDate() }
}

type CounterProps = {
  value: number
  min: number
  max: number
  labelledBy: string
  labels: Pick<WizardLabels, 'fewerSteps' | 'moreSteps'>
  onChange: (value: number) => void
}

/** A number on a card like an attribute card, with − and + at its sides; it may also be typed. */
function Counter({ value, min, max, labelledBy, labels, onChange }: CounterProps) {
  /** The number the player types, kept as text while it is being typed. */
  const [typing, setTyping] = useState<string | null>(null)
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)))
  return (
    <div className="stat-card quest-steps">
      <button type="button" className="stat-step" aria-label={labels.fewerSteps} disabled={value <= min} onClick={() => set(value - 1)}>
        <span className="stat-step__symbol" aria-hidden="true">−</span>
      </button>
      <input
        className="quest-steps__value"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={typing ?? String(value)}
        aria-labelledby={labelledBy}
        onChange={(event) => {
          setTyping(event.target.value)
          const typed = Number.parseInt(event.target.value, 10)
          if (typed >= min && typed <= max) onChange(typed)
        }}
        onBlur={() => setTyping(null)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault()
        }}
      />
      <button type="button" className="stat-step" aria-label={labels.moreSteps} disabled={value >= max} onClick={() => set(value + 1)}>
        <span className="stat-step__symbol" aria-hidden="true">+</span>
      </button>
    </div>
  )
}

type QuestWizardProps = {
  /** The first quest of a new player: a simple deed, with the way pointed out. */
  lesson: boolean
  /** What the quest is; the Quest Log keeps it with the step. */
  type: QuestType
  onType: (type: QuestType) => void
  language: string
  labels: WizardLabels
  /** The question on the screen; the Quest Log keeps it, so that its knife leads a step back. */
  step: WizardStep
  onStep: (step: WizardStep) => void
  onCreate: (draft: QuestDraft) => void
}

/**
 * Asks what the new quest is, one question to a screen and only as many as it needs: a simple deed is made on the
 * first screen, with its name alone; a habit is asked how often and what it trains; a great goal everything.
 * The reward is the game's to work out.
 */
export function QuestWizard({ lesson, type, onType, step, onStep: setStep, language, labels, onCreate }: QuestWizardProps) {
  const [area, setArea] = useState<QuestArea | null>(null)
  const [name, setName] = useState('')
  const [firstStep, setFirstStep] = useState('')
  const [criteria, setCriteria] = useState('')
  const [regularSteps, setRegularSteps] = useState('')
  /** Whether a great goal takes several steps; a habit always does and a deed never. */
  const [severalSteps, setSeveralSteps] = useState(false)
  const [frequency, setFrequency] = useState<Frequency>('daily')
  /** How long, in days, weeks or months by the frequency. */
  const [count, setCount] = useState(SUGGESTED_COUNT.daily)
  /** The days of a quest done a few times a week; the player picks them. */
  const [fewDays, setFewDays] = useState<readonly Weekday[]>([])
  /** The day of a weekly quest and of a monthly one. */
  const [weekday, setWeekday] = useState<Weekday>(() => today().weekday)
  const [monthDay, setMonthDay] = useState(() => today().monthDay)
  /** The time of day, "HH:MM", or none. */
  const [time, setTime] = useState('')
  const [stats, setStats] = useState<readonly StatId[]>([])
  const questionRef = useRef<HTMLHeadingElement>(null)
  const steps = WIZARD_STEPS[type]
  const index = steps.indexOf(step)
  const last = index === steps.length - 1
  const isGoal = type === 'goal'
  const kind = isGoal ? 'main' : 'side'
  const repeated = type === 'habit' || (isGoal && severalSteps)

  // The question of a new step is read out and the view starts from it.
  const firstShown = useRef(true)
  useEffect(() => {
    if (firstShown.current) {
      firstShown.current = false
      return
    }
    questionRef.current?.focus()
  }, [step])

  const weekdays = frequency === 'fewWeekly' ? fewDays : frequency === 'weekly' ? [weekday] : []
  const draft: QuestDraft = {
    kind,
    // Words of a goal the player has turned away from are left behind.
    area: isGoal ? area : null,
    name,
    firstStep: isGoal ? firstStep : '',
    criteria: isGoal ? criteria : '',
    regularSteps: isGoal ? regularSteps : '',
    frequency: repeated ? frequency : null,
    steps: repeated ? stepsOf(frequency, count, weekdays) : 1,
    stats: type === 'deed' ? [] : stats,
    schedule: repeated ? { weekdays, monthDay: frequency === 'monthly' ? monthDay : null, time } : null,
  }
  const tooFewDays = repeated && frequency === 'fewWeekly' && fewDays.length < MIN_FEW_WEEKDAYS
  const canGoOn =
    step === 'area'
      ? area !== null
      : step === 'what'
        ? name.trim().length > 0
        : step === 'criteria'
          ? criteria.trim().length > 0
        : step === 'stats'
          ? stats.length > 0
          : step === 'repeat'
            ? !tooFewDays
            : true

  function goOn() {
    if (!canGoOn) return
    if (last) onCreate(draft)
    else setStep(steps[index + 1])
  }

  function chooseFrequency(next: Frequency) {
    setFrequency(next)
    setCount(SUGGESTED_COUNT[next])
  }

  const countLabel = { days: labels.daysTotal, weeks: labels.weeksTotal, months: labels.monthsTotal }[UNIT_OF[frequency]]

  const question = {
    what: labels.wizardWhatQuestion,
    area: labels.wizardAreaQuestion,
    firstStep: labels.wizardFirstStepQuestion,
    criteria: labels.wizardCriteriaQuestion,
    regularSteps: labels.wizardRegularStepsQuestion,
    repeat: isGoal ? labels.wizardRepeatQuestion : `${labels.howOften}?`,
    stats: labels.wizardStatsQuestion,
    summary: labels.wizardSummary,
  }[step]

  return (
    <div className="quest-wizard">
      <div className="quest-wizard__top">
        <p className="quest-wizard__title" lang={language}>{labels.newQuest}</p>
        {steps.length > 1 && <p className="quest-wizard__count" aria-hidden="true">{index + 1} / {steps.length}</p>}
      </div>
      <h2 className="quest-wizard__question" ref={questionRef} tabIndex={-1} id="quest-wizard-question">
        {question}
      </h2>

      {step === 'what' && (
        <div className="magic-cards quest-types" role="radiogroup" aria-labelledby="quest-wizard-question">
          {QUEST_TYPES.map((id) => (
            <label key={id} className={`stat-card magic-card quest-tab quest-type quest-type--${id}${lesson && id !== type ? ' quest-type--later' : ''}`} inert={lesson && id !== type}>
              <input
                type="radio"
                name="quest-new-type"
                value={id}
                checked={type === id}
                onChange={(event) => {
                  onType(id)
                  if (event.target.parentElement) pulse(event.target.parentElement)
                }}
              />
              <span className="magic-card__name" lang={language}>{labels[`${id}Type`]}</span>
              <span className="quest-type__hint">{labels[`${id}TypeHint`]}</span>
            </label>
          ))}
        </div>
      )}

      {step === 'what' && (
        <div className="quest-fields">
          {lesson && <p className="lesson-words" id="quest-new-lesson">{labels.lessonName}</p>}
          <label className="quest-field">
            <span className="quest-field__label">{labels.questName}</span>
            <input
              className={`name-input quest-field__input${lesson && !canGoOn ? ' quest-field__input--guided' : ''}`}
              aria-describedby={lesson ? 'quest-new-lesson' : undefined}
              value={name}
              maxLength={40}
              placeholder={labels[`${type}NamePlaceholder`]}
              autoComplete="off"
              enterKeyHint={last ? 'done' : 'next'}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                // The Quest Log lies inside the form of the scene: Enter goes on here instead of sending that.
                if (event.key !== 'Enter') return
                event.preventDefault()
                goOn()
              }}
            />
          </label>
        </div>
      )}

      {step === 'area' && (
        <div className="magic-cards quest-areas" role="radiogroup" aria-labelledby="quest-wizard-question">
          {AREAS.map((id) => (
            <label key={id} className={`stat-card magic-card quest-tab quest-area quest-area--${id}`}>
              <input
                type="radio"
                name="quest-new-area"
                value={id}
                checked={area === id}
                onChange={(event) => {
                  setArea(id)
                  // The area's own attributes are chosen first; the player may change them later.
                  setStats(AREA_STATS[id])
                  if (event.target.parentElement) pulse(event.target.parentElement)
                }}
              />
              <span className="magic-card__name" lang={language}>{labels[`${id}Area`]}</span>
            </label>
          ))}
        </div>
      )}

      {step === 'firstStep' && (
        <>
          <p className="quest-wizard__hint" id="quest-new-first-step-hint">{labels.firstStepHint}</p>
          <textarea
            className="name-input quest-field__input quest-field__text"
            value={firstStep}
            maxLength={200}
            rows={3}
            placeholder={labels.firstStepPlaceholder}
            aria-labelledby="quest-wizard-question"
            aria-describedby="quest-new-first-step-hint"
            onChange={(event) => setFirstStep(event.target.value)}
          />
        </>
      )}

      {step === 'criteria' && (
        <>
          <p className="quest-wizard__hint" id="quest-new-criteria-hint">{labels.criteriaHint}</p>
          <textarea
            className="name-input quest-field__input quest-field__text"
            value={criteria}
            maxLength={200}
            rows={3}
            placeholder={labels.criteriaPlaceholder}
            aria-labelledby="quest-wizard-question"
            aria-describedby="quest-new-criteria-hint"
            onChange={(event) => setCriteria(event.target.value)}
          />
        </>
      )}

      {step === 'regularSteps' && (
        <>
          <p className="quest-wizard__hint" id="quest-new-regular-steps-hint">{labels.regularStepsHint}</p>
          <textarea
            className="name-input quest-field__input quest-field__text"
            value={regularSteps}
            maxLength={200}
            rows={3}
            placeholder={labels.regularStepsPlaceholder}
            aria-labelledby="quest-wizard-question"
            aria-describedby="quest-new-regular-steps-hint"
            onChange={(event) => setRegularSteps(event.target.value)}
          />
        </>
      )}

      {step === 'repeat' && (
        <>
          {isGoal && <div className="magic-cards quest-tabs" role="radiogroup" aria-labelledby="quest-wizard-question">
            {[false, true].map((several) => (
              <label key={String(several)} className={`stat-card magic-card quest-tab quest-tab--${several ? 'side' : 'main'}`}>
                <input
                  type="radio"
                  name="quest-new-repeat"
                  checked={repeated === several}
                  onChange={(event) => {
                    setSeveralSteps(several)
                    if (event.target.parentElement) pulse(event.target.parentElement)
                  }}
                />
                <span className="magic-card__name" lang={language}>{several ? labels.repeated : labels.once}</span>
              </label>
            ))}
          </div>}
          {repeated && (
            <>
              {isGoal && <p className="quest-field__label" id="quest-new-often">{labels.howOften}</p>}
              <div className="magic-cards quest-often" role="radiogroup" aria-labelledby={isGoal ? 'quest-new-often' : 'quest-wizard-question'}>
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
              <p className="quest-field__label" id="quest-new-steps">{countLabel}</p>
              <Counter
                value={count}
                min={MIN_COUNT[frequency]}
                max={MAX_COUNT[frequency]}
                labelledBy="quest-new-steps"
                labels={labels}
                onChange={setCount}
              />
              {(frequency === 'fewWeekly' || frequency === 'weekly') && (
                <>
                  <p className="quest-field__label" id="quest-new-days">
                    {frequency === 'fewWeekly' ? labels.whichWeekdays : labels.whichWeekday}
                  </p>
                  <div
                    className="magic-cards quest-days"
                    role={frequency === 'weekly' ? 'radiogroup' : 'group'}
                    aria-labelledby="quest-new-days"
                    aria-describedby={frequency === 'fewWeekly' ? 'quest-new-days-hint' : undefined}
                  >
                    {WEEKDAYS.map((day) => {
                      const few = frequency === 'fewWeekly'
                      const checked = few ? fewDays.includes(day) : weekday === day
                      return (
                        <label key={day} className="stat-card magic-card quest-day">
                          <input
                            type={few ? 'checkbox' : 'radio'}
                            name="quest-new-day"
                            checked={checked}
                            onChange={(event) => {
                              if (!few) setWeekday(day)
                              else setFewDays(checked ? fewDays.filter((one) => one !== day) : WEEKDAYS.filter((one) => one === day || fewDays.includes(one)))
                              if (event.target.parentElement) pulse(event.target.parentElement)
                            }}
                          />
                          <span className="magic-card__name" lang={language}>{labels[`weekday${day}`]}</span>
                        </label>
                      )
                    })}
                  </div>
                  {frequency === 'fewWeekly' && tooFewDays && (
                    <p className="quest-wizard__hint" id="quest-new-days-hint">{labels.fewWeekdaysHint}</p>
                  )}
                </>
              )}
              {frequency === 'monthly' && (
                <>
                  <p className="quest-field__label" id="quest-new-month-day">{labels.whichMonthDay}</p>
                  <Counter value={monthDay} min={1} max={31} labelledBy="quest-new-month-day" labels={labels} onChange={setMonthDay} />
                </>
              )}
              <label className="quest-field">
                <span className="quest-field__label">{labels.remindAt}</span>
                <input
                  className="name-input quest-field__input quest-time"
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault()
                  }}
                />
              </label>
            </>
          )}
        </>
      )}

      {step === 'stats' && (
        <>
          <p className="quest-wizard__hint">{labels.wizardStatsHint}</p>
          <div className="magic-cards quest-stats" role="group" aria-labelledby="quest-wizard-question">
            {STATS.filter((stat) => !LOCKED_QUEST_STATS.includes(stat)).map((stat) => {
              const checked = stats.includes(stat)
              const full = !checked && stats.length >= MAX_QUEST_STATS
              return (
                <label key={stat} className={`stat-card magic-card quest-stat quest-stat--${stat}${full ? ' quest-stat--full' : ''}`}>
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

      {step === 'summary' && <p className="quest-wizard__hint">{labels.wizardSummaryHint}</p>}
      {step === 'summary' && (
        <ul className="quest-list quest-preview">
          <QuestCard
            name={name.trim()}
            text={questPlan(draft, labels)}
            language={language}
            reward={questReward(kind, draft.steps)}
            notes={[kind === 'main' ? labels.questsMain : labels.questsSide, ...questNotes(draft, labels)]}
            labels={labels}
          />
        </ul>
      )}

      <button type="button" className="enter-button character-continue quest-wizard__next" disabled={!canGoOn} onClick={goOn}>
        {lesson && canGoOn && <span className="guide-frame" aria-hidden="true" />}
        <span className="button-flourish" aria-hidden="true">✦</span>
        <span>{last ? labels.createQuest : labels.wizardNext}</span>
        <span className="button-flourish" aria-hidden="true">✦</span>
      </button>
    </div>
  )
}
