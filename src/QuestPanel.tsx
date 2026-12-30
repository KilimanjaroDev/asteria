import { useEffect, useRef, useState } from 'react'
import { BackButton } from './BackButton'
import { pulse } from './cardPulse'
import { PlayerProgress } from './PlayerProgress'
import { QUESTS, doneToday, isFinished, unseenFinished, type Progress, type QuestDraft, type QuestId, type QuestKind } from './progress'
import { QuestCard } from './QuestCard'
import { WIZARD_STEPS, questNotes, questPlan, type QuestType, type WizardStep } from './questSteps'
import { QuestWizard, type WizardLabels } from './QuestWizard'

type Labels = WizardLabels &
  Record<
    | 'level'
    | 'experience'
    | 'back'
    | 'questsActive'
    | 'questsFinished'
    | 'questsKinds'
    | 'questsShown'
    | 'noMainQuests'
    | 'noSideQuests'
    | 'noFinishedQuests'
    | 'markQuestDone'
    | 'markStepDone'
    | 'questCreated'
    | 'markedToday'
    | 'unseenQuests'
    | 'questStreak'
    | 'lessonNew'
    | 'lessonCard'
    | 'lessonMark',
    string
  > &
  Record<`${QuestId}Quest` | `${QuestId}QuestText`, string>

type QuestPanelProps = {
  progress: Progress
  language: string
  labels: Labels
  /** The first visit: the player is led to make a simple deed and to open its card, and nothing else can be pressed. */
  lesson: boolean
  onLessonDone: () => void
  onCreate: (draft: QuestDraft) => void
  /** The player marks one more step of their quest as done, on their word. */
  onStep: (id: string) => void
  /** The player has opened the Finished tab. */
  onSeeFinished: () => void
  onClose: () => void
}

type Shelf = 'active' | 'finished'

/** How long the word that a quest is made stays, in milliseconds. */
const CREATED_FOR = 4000

type Tab<Id extends string> = {
  id: Id
  label: string
  modifier: string
  /** A number in a red ring, like unread letters, and what it means for a screen reader. */
  badge?: { count: number; label: string }
}

type QuestTabsProps<Id extends string> = {
  name: string
  label: string
  tabs: readonly Tab<Id>[]
  value: Id
  language: string
  inert?: boolean
  onSelect: (id: Id) => void
}

/** A row of magic buttons that picks which quests are shown. */
function QuestTabs<Id extends string>({ name, label, tabs, value, language, inert, onSelect }: QuestTabsProps<Id>) {
  return (
    <div className="magic-cards quest-tabs" role="radiogroup" aria-label={label} inert={inert}>
      {tabs.map((tab) => (
        <label key={tab.id} className={`stat-card magic-card quest-tab quest-tab--${tab.modifier}`}>
          <input
            type="radio"
            name={name}
            value={tab.id}
            checked={value === tab.id}
            onChange={(event) => {
              onSelect(tab.id)
              if (event.target.parentElement) pulse(event.target.parentElement)
            }}
          />
          <span className="magic-card__name" lang={language}>{tab.label}</span>
          {tab.badge && tab.badge.count > 0 && (
            <>
              <span className="quest-tab__badge" aria-hidden="true">{tab.badge.count}</span>
              <span className="visually-hidden">, {tab.badge.label}</span>
            </>
          )}
        </label>
      ))}
    </div>
  )
}

/**
 * The Quest Log: what waits for the player and what it pays. Active quests, main or side, and the finished ones
 * are on tabs of their own; under the active ones a new quest is made. The quests of the game are done by doing
 * them, those of the player on their word.
 */
export function QuestPanel({ progress, language, labels, lesson, onLessonDone, onCreate, onStep, onSeeFinished, onClose }: QuestPanelProps) {
  const isDone = (id: QuestId) => progress.done.includes(id)
  const gameQuests = (of: QuestKind, finished: boolean) =>
    QUESTS.filter((quest) => isDone(quest.id) === finished && (finished || (quest.kind as QuestKind) === of))
  const playerQuests = (of: QuestKind, finished: boolean) =>
    progress.quests.filter((quest) => isFinished(quest) === finished && (finished || quest.kind === of))
  const waiting = (of: QuestKind) => gameQuests(of, false).length + playerQuests(of, false).length

  const [shelf, setShelf] = useState<Shelf>('active')
  // Main quests come first, unless there is none and a side quest waits.
  const [kind, setKind] = useState<QuestKind>(() => (waiting('main') || !waiting('side') ? 'main' : 'side'))
  /** The question of the new quest on the screen; null while the list is shown. */
  const [wizardStep, setWizardStep] = useState<WizardStep | null>(null)
  /** What the new quest is; it decides which questions are asked. */
  const [questType, setQuestType] = useState<QuestType>('deed')
  /** The player's quest whose card is open, with the button that marks it as done; one at a time. */
  const [openId, setOpenId] = useState<string | null>(null)
  /** The name of the quest just made, for the word that it is made; null once that has faded. */
  const [created, setCreated] = useState<string | null>(null)

  useEffect(() => {
    if (created === null) return
    const timer = window.setTimeout(() => setCreated(null), CREATED_FOR)
    return () => window.clearTimeout(timer)
  }, [created])

  /** The quest whose card the player opened at the end of the lesson: the words about it stay while it is open. */
  const [explainedId, setExplainedId] = useState<string | null>(null)
  /** What the lesson points at on the list: the button of a new quest, or the card of the one just made. */
  const lessonAt = !lesson || wizardStep ? null : progress.quests.length ? 'card' : 'new'
  const lessonWords =
    lessonAt === 'new' ? labels.lessonNew : lessonAt === 'card' ? labels.lessonCard : explainedId && explainedId === openId ? labels.lessonMark : null
  const lessonRef = useRef<HTMLParagraphElement>(null)

  // On a low screen the words may lie under the edge.
  useEffect(() => {
    if (lessonWords) lessonRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [lessonWords])

  const finished = shelf === 'finished'
  const unseen = unseenFinished(progress)
  const shownGame = gameQuests(kind, finished)
  const shownPlayer = playerQuests(kind, finished)
  const empty = finished ? labels.noFinishedQuests : kind === 'main' ? labels.noMainQuests : labels.noSideQuests

  function goBack() {
    if (wizardStep === null) return onClose()
    const steps = WIZARD_STEPS[questType]
    const index = steps.indexOf(wizardStep)
    setWizardStep(index > 0 ? steps[index - 1] : null)
  }

  function startWizard() {
    // Great goals are the main quests, so that tab offers one first.
    setQuestType(kind === 'main' ? 'goal' : 'deed')
    setWizardStep('what')
  }

  function toggleCard(id: string) {
    setOpenId(openId === id ? null : id)
    if (!lesson) return
    setExplainedId(id)
    onLessonDone()
  }

  function create(draft: QuestDraft) {
    onCreate(draft)
    setWizardStep(null)
    setShelf('active')
    setKind(draft.kind)
    setCreated(draft.name.trim())
  }

  return (
    <>
      <div className={`stats-panel quest-panel${lessonAt ? ' quest-panel--guiding' : ''}`}>
        <PlayerProgress progress={progress} language={language} labels={labels} />
        {wizardStep ? (
          <QuestWizard lesson={lesson} type={questType} onType={setQuestType} step={wizardStep} onStep={setWizardStep} language={language} labels={labels} onCreate={create} />
        ) : (
          <>
            {created !== null && (
              <p className="quest-created" role="status" key={created}>
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>
                  <strong className="quest-created__title">{labels.questCreated}</strong>
                  <span className="quest-created__name" lang={language}>{created}</span>
                </span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </p>
            )}
            <QuestTabs
              name="quest-shelf"
              label={labels.questsShown}
              tabs={[
                { id: 'active', label: labels.questsActive, modifier: 'active' },
                {
                  id: 'finished',
                  label: labels.questsFinished,
                  modifier: 'finished',
                  badge: { count: unseen, label: labels.unseenQuests.replace('{n}', String(unseen)) },
                },
              ]}
              value={shelf}
              language={language}
              inert={lessonAt !== null}
              onSelect={(next) => {
                setShelf(next)
                if (next === 'finished') onSeeFinished()
              }}
            />
            {!finished && (
              <QuestTabs
                name="quest-kind"
                label={labels.questsKinds}
                tabs={[
                  { id: 'main', label: labels.questsMain, modifier: 'main' },
                  { id: 'side', label: labels.questsSide, modifier: 'side' },
                ]}
                value={kind}
                language={language}
                inert={lessonAt !== null}
                onSelect={setKind}
              />
            )}
            {shownGame.length + shownPlayer.length ? (
              <ul className="quest-list">
                {shownGame.map((quest) => (
                  <QuestCard
                    key={quest.id}
                    name={labels[`${quest.id}Quest`]}
                    text={labels[`${quest.id}QuestText`]}
                    language={language}
                    reward={quest.reward}
                    labels={labels}
                    done={finished}
                  />
                ))}
                {shownPlayer.map((quest) => {
                  const today = !finished && doneToday(quest)
                  const canMark = !finished && !today
                  return (
                    <QuestCard
                      key={quest.id}
                      name={quest.name}
                      text={questPlan(quest, labels)}
                      language={language}
                      reward={quest.reward}
                      notes={[
                        ...questNotes(quest, labels, quest.frequency ? quest.stepsDone : undefined),
                        ...(!finished && quest.streak >= 2 ? [labels.questStreak.replace('{n}', String(quest.streak))] : []),
                      ]}
                      labels={labels}
                      done={finished}
                      status={today ? labels.markedToday : undefined}
                      open={canMark && openId === quest.id}
                      onToggle={canMark ? () => toggleCard(quest.id) : undefined}
                      guided={lessonAt === 'card'}
                    >
                      <button
                        type="button"
                        className="quest-card__mark"
                        onClick={() => {
                          setOpenId(null)
                          onStep(quest.id)
                        }}
                      >
                        {quest.frequency ? labels.markStepDone : labels.markQuestDone}
                      </button>
                    </QuestCard>
                  )
                })}
              </ul>
            ) : (
              <p className="quest-empty">{empty}</p>
            )}
            {lessonWords && (
              <p className="lesson-words" role="status" ref={lessonRef} key={lessonWords}>{lessonWords}</p>
            )}
            {!finished && (
              <button
                type="button"
                className={`enter-button character-continue quest-new${lessonAt === 'new' ? ' is-guided' : ''}`}
                inert={lessonAt === 'card'}
                onClick={startWizard}
              >
                {lessonAt === 'new' && <span className="guide-frame guide-frame--dark" aria-hidden="true" />}
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>{labels.newQuest}</span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </button>
            )}
          </>
        )}
      </div>
      <BackButton label={labels.back} inert={lessonAt !== null} onClick={goBack} />
    </>
  )
}
