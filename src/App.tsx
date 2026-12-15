import { Fragment, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import cornerImage from '../img/corner.png'
import coupleImage from '../img/couple_1.jpeg'
import characterArtImage from '../img/couple_3.jpeg'
import backgroundMusic from '../sounds/main_1.mp3'
import { CharacterPortrait3D } from './CharacterPortrait3D'
import { PathEmblem } from './PathEmblem'
import { GOALS, type GoalId } from './goals'
import { FacePanel } from './FacePanel'
import { HERITAGES, HERITAGE_IDS, randomFace, type FaceSliderValues, type HeritageId } from './faceShape'
import { StatsPanel } from './StatsPanel'
import { NO_STAT_POINTS, changeStat, freeStatPoints, type StatPoints } from './stats'
import {
  BODY_SLIDERS,
  DEFAULT_BODY_SLIDERS,
  DEFAULT_SKIN_TONE,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
  bodyAppearance,
  type BodySliderId,
  type BodySliderValues,
  type EyeColorId,
  type Gender,
  type HairColorId,
} from './bodyShape'
import './App.css'

const CHARACTER_MODEL_URLS: Record<Gender, string> = {
  woman: `${import.meta.env.BASE_URL}models/characters/character-female-draft.glb`,
  man: `${import.meta.env.BASE_URL}models/characters/character-male-draft.glb`,
}

type Language = 'en' | 'uk'

const translations = {
  en: {
    authorization: 'Sign in',
    createAccount: 'Create account',
    identity: 'Email or phone',
    identityPlaceholder: 'name@example.com or +380...',
    password: 'Password',
    passwordPlaceholder: '••••••••',
    confirmPassword: 'Confirm password',
    passwordRequirements: 'Prototype rule: at least 8 characters, with an uppercase letter, a lowercase letter, and a number.',
    passwordMismatch: 'Passwords do not match.',
    registrationNotConnected: 'Account creation will be available when authentication is connected.',
    remember: 'Remember me',
    forgot: 'Forgot your password?',
    enter: 'Sign in',
    accountPrompt: "Don't have an account?",
    signInPrompt: 'Already registered?',
    register: 'Sign up',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    googleSignIn: 'Continue with Google',
    appleSignIn: 'Continue with Apple',
    musicToggle: 'Toggle background music',
    musicPlaybackError: 'Background music could not be played.',
    invalidCredentials: 'Authentication is not connected yet. For the local demo, use admin / 0000.',
    enterYourName: 'Enter your name',
    startJourney: 'Start your journey',
    namePlaceholder: 'e.g. Alex',
    nameRequired: 'Please enter your name to continue.',
    characterHeading: 'Select your gender, {name}',
    woman: 'Female',
    man: 'Male',
    characterSelected: '{gender} selected.',
    continueJourney: 'Continue',
    journeyStartedAs: 'Welcome, {name}. Your {gender} character is ready!',
    lookHeading: 'Your appearance',
    bodyHeading: 'Shape your body',
    heritage: 'Heritage',
    european: 'European',
    african: 'African',
    eastAsian: 'East Asian',
    southAsian: 'South Asian',
    middleEastern: 'Middle Eastern',
    latin: 'Latin American',
    browColor: 'Eyebrow colour',
    faceHeading: 'Shape your face',
    faceParts: 'Part of the face',
    randomFace: 'Random face',
    resetFace: 'Reset',
    face: {
      shape: 'Shape',
      width: 'Face width',
      length: 'Face length',
      forehead: 'Forehead',
      cheekbones: 'Cheekbones',
      cheeks: 'Cheeks',
      jaw: 'Jaw',
      chinWidth: 'Chin width',
      chinHeight: 'Chin length',
      chinForward: 'Chin forward',
      eyes: 'Eyes',
      eyeSize: 'Size',
      eyeSpacing: 'Spacing',
      eyePosition: 'Height',
      eyeTilt: 'Tilt',
      eyeOpen: 'Openness',
      eyeFold: 'Inner fold',
      eyelid: 'Upper lid',
      brows: 'Brows',
      browHeight: 'Height',
      browTilt: 'Tilt',
      browDepth: 'Brow ridge',
      nose: 'Nose',
      noseWidth: 'Width',
      noseLength: 'Length',
      noseDepth: 'Projection',
      noseHump: 'Hump',
      noseBridge: 'Bridge',
      noseTip: 'Tip height',
      noseTipWidth: 'Tip width',
      nostrils: 'Nostrils',
      mouth: 'Lips',
      mouthWidth: 'Width',
      mouthPosition: 'Height',
      upperLip: 'Upper lip',
      lowerLip: 'Lower lip',
      mouthCorners: 'Corners',
      ears: 'Ears',
      earSize: 'Size',
      earWing: 'Stick out',
    },
    turnHint: 'Swipe to turn',
    skinTone: 'Skin tone',
    skinToneOption: 'Skin tone {number}',
    hairColor: 'Hair colour',
    blonde: 'Blonde',
    platinum: 'Platinum blonde',
    lightBrown: 'Light brown',
    chestnut: 'Chestnut',
    darkBrown: 'Dark brown',
    black: 'Black',
    red: 'Red',
    auburn: 'Auburn',
    eyeColor: 'Eye colour',
    blueEyes: 'Blue',
    greyEyes: 'Grey',
    greenEyes: 'Green',
    hazelEyes: 'Hazel',
    amberEyes: 'Amber',
    brownEyes: 'Brown',
    darkBrownEyes: 'Dark brown',
    bodyBuild: 'Build',
    height: 'Height',
    weight: 'Weight',
    muscle: 'Muscle',
    shoulders: 'Shoulders',
    waist: 'Waist',
    hips: 'Hips',
    breast: 'Bust',
    resetBody: 'Reset',
    goalStatement: 'Every traveller has a purpose.',
    goalQuestion: 'What is yours?',
    selfGrowth: 'Personal growth',
    fitness: 'Physical fitness',
    knowledge: 'Knowledge',
    career: 'Wealth',
    discipline: 'Discipline',
    harmony: 'Inner harmony',
    pathOf: 'Path of the',
    selfGrowthPath: 'Seeker',
    fitnessPath: 'Warrior',
    knowledgePath: 'Wizard',
    careerPath: 'Merchant',
    disciplinePath: 'Knight',
    harmonyPath: 'Monk',
    statsHeadingStart: 'Set your',
    statsHeadingEnd: 'base attributes',
    freePoints: 'Free points:',
    resetStats: 'Reset',
    addPoint: 'add a point',
    removePoint: 'take a point back',
    strength: 'Strength',
    agility: 'Agility',
    endurance: 'Endurance',
    intelligence: 'Intelligence',
    charisma: 'Charisma',
    wisdom: 'Wisdom',
    selfDiscipline: 'Discipline',
    mastery: 'Mastery',
    back: 'Back',
    coupleAlt: 'A medieval couple with a falcon',
    forgotNotConnected: 'Password recovery will be available when authentication is connected.',
    providerNotConnected: 'Social sign-in will be connected later.',
  },
  uk: {
    authorization: 'Вхід',
    createAccount: 'Створення акаунта',
    identity: 'Електронна пошта або телефон',
    identityPlaceholder: 'name@example.com або +380...',
    password: 'Пароль',
    passwordPlaceholder: '••••••••',
    confirmPassword: 'Підтвердіть пароль',
    passwordRequirements: 'Правило прототипу: від 8 символів, з великою та малою латинськими літерами й цифрою.',
    passwordMismatch: 'Паролі не збігаються.',
    registrationNotConnected: 'Створення акаунта стане доступним після підключення авторизації.',
    remember: 'Запам’ятати мене',
    forgot: 'Забули пароль?',
    enter: 'Увійти',
    accountPrompt: 'Ще не зареєстровані?',
    signInPrompt: 'Вже зареєстровані?',
    register: 'Зареєструватися',
    showPassword: 'Показати пароль',
    hidePassword: 'Сховати пароль',
    googleSignIn: 'Продовжити через Google',
    appleSignIn: 'Продовжити через Apple',
    musicToggle: 'Перемкнути фонову музику',
    musicPlaybackError: 'Не вдалося відтворити фонову музику.',
    invalidCredentials: 'Авторизацію ще не підключено. Для локального демо: admin / 0000.',
    enterYourName: 'Введіть своє ім’я',
    startJourney: 'Розпочати подорож',
    namePlaceholder: 'Наприклад, Олена',
    nameRequired: 'Введіть своє ім’я, щоб продовжити.',
    characterHeading: 'Виберіть свою стать, {name}',
    woman: 'Жіноча',
    man: 'Чоловіча',
    characterSelected: 'Обрано: {gender}.',
    continueJourney: 'Продовжити',
    journeyStartedAs: 'Вітаємо, {name}! Твій персонаж готовий до пригод.',
    lookHeading: 'Твоя зовнішність',
    bodyHeading: 'Твоя статура',
    heritage: 'Типаж',
    european: 'Європейський',
    african: 'Африканський',
    eastAsian: 'Східноазійський',
    southAsian: 'Південноазійський',
    middleEastern: 'Близькосхідний',
    latin: 'Латино\u00ADамериканський',
    browColor: 'Колір брів',
    faceHeading: 'Риси обличчя',
    faceParts: 'Частина обличчя',
    randomFace: 'Випадкове обличчя',
    resetFace: 'Скинути',
    face: {
      shape: 'Форма',
      width: 'Ширина',
      length: 'Довжина',
      forehead: 'Лоб',
      cheekbones: 'Вилиці',
      cheeks: 'Щоки',
      jaw: 'Щелепа',
      chinWidth: 'Ширина підборіддя',
      chinHeight: 'Довжина підборіддя',
      chinForward: 'Виступ підборіддя',
      eyes: 'Очі',
      eyeSize: 'Розмір',
      eyeSpacing: 'Відстань',
      eyePosition: 'Висота',
      eyeTilt: 'Нахил',
      eyeOpen: 'Розріз',
      eyeFold: 'Внутрішня складка',
      eyelid: 'Верхня повіка',
      brows: 'Брови',
      browHeight: 'Висота',
      browTilt: 'Нахил',
      browDepth: 'Надбрів’я',
      nose: 'Ніс',
      noseWidth: 'Ширина',
      noseLength: 'Довжина',
      noseDepth: 'Виступ',
      noseHump: 'Горбинка',
      noseBridge: 'Перенісся',
      noseTip: 'Висота кінчика',
      noseTipWidth: 'Ширина кінчика',
      nostrils: 'Ніздрі',
      mouth: 'Губи',
      mouthWidth: 'Ширина',
      mouthPosition: 'Висота',
      upperLip: 'Верхня губа',
      lowerLip: 'Нижня губа',
      mouthCorners: 'Куточки',
      ears: 'Вуха',
      earSize: 'Розмір',
      earWing: 'Відстань від голови',
    },
    turnHint: 'Проведи пальцем, щоб повернути',
    skinTone: 'Колір шкіри',
    skinToneOption: 'Відтінок {number}',
    hairColor: 'Колір волосся',
    blonde: 'Блонд',
    platinum: 'Платиновий блонд',
    lightBrown: 'Русявий',
    chestnut: 'Каштановий',
    darkBrown: 'Темно-каштановий',
    black: 'Чорний',
    red: 'Рудий',
    auburn: 'Мідно-каштановий',
    eyeColor: 'Колір очей',
    blueEyes: 'Блакитні',
    greyEyes: 'Сірі',
    greenEyes: 'Зелені',
    hazelEyes: 'Горіхові',
    amberEyes: 'Бурштинові',
    brownEyes: 'Карі',
    darkBrownEyes: 'Темно-карі',
    bodyBuild: 'Статура',
    height: 'Зріст',
    weight: 'Вага',
    muscle: 'М’язи',
    shoulders: 'Плечі',
    waist: 'Талія',
    hips: 'Стегна',
    breast: 'Груди',
    resetBody: 'Скинути',
    goalStatement: 'Кожен мандрівник має свою мету.',
    goalQuestion: 'Яка твоя?',
    selfGrowth: 'Саморозвиток',
    fitness: 'Фізична форма',
    knowledge: 'Знання',
    career: 'Багатство',
    discipline: 'Дисципліна',
    harmony: 'Внутрішня гармонія',
    pathOf: 'Шлях',
    selfGrowthPath: 'Шукача',
    fitnessPath: 'Воїна',
    knowledgePath: 'Мага',
    careerPath: 'Купця',
    disciplinePath: 'Лицаря',
    harmonyPath: 'Монаха',
    statsHeadingStart: 'Налаштування',
    statsHeadingEnd: 'базових характеристик',
    freePoints: 'Вільні очки:',
    resetStats: 'Скинути',
    addPoint: 'додати очко',
    removePoint: 'забрати очко',
    strength: 'Сила',
    agility: 'Спритність',
    endurance: 'Витривалість',
    intelligence: 'Інтелект',
    charisma: 'Харизма',
    wisdom: 'Мудрість',
    selfDiscipline: 'Дисципліна',
    mastery: 'Майстерність',
    back: 'Назад',
    coupleAlt: 'Середньовічна пара із соколом',
    forgotNotConnected: 'Відновлення пароля стане доступним після підключення авторизації.',
    providerNotConnected: 'Вхід через сторонні сервіси буде підключено пізніше.',
  },
} satisfies Record<Language, Record<string, string | Record<string, string>>>

function Crest() {
  return <div className="crest" role="img" aria-label="Asteria coat of arms" />
}

function CharacterPortrait({ gender }: { gender: Gender }) {
  const isWoman = gender === 'woman'

  return (
    <svg
      className={`character-portrait__art character-portrait__art--${gender}`}
      viewBox="20 0 120 160"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="160" height="160" fill="#f3e5c9" />
      <path
        className="character-portrait__garment"
        d="M14 160c4-37 25-54 50-59h32c25 5 46 22 50 59Z"
      />
      {isWoman && (
        <path d="M38 81c-6-38 10-62 42-62s48 24 42 62l-8 43-16-8H56l-16 8Z" fill="#704126" />
      )}
      <path d="M49 61c0-25 13-39 31-39s31 14 31 39v29c0 25-13 41-31 41S49 115 49 90Z" fill="#e5b18a" />
      {!isWoman && (
        <path d="M48 62c-1-26 13-42 32-42s33 16 32 42l-12-10-15 2-15-6-12 12Z" fill="#5a3825" />
      )}
      {isWoman && (
        <path d="M47 61c3-25 15-38 33-38s30 13 33 38l-12-10-10 3-12-9-17 11Z" fill="#704126" />
      )}
      <path d="M62 78h6m24 0h6" fill="none" stroke="#573a2b" strokeLinecap="round" strokeWidth="3" />
      <path d="m80 85-3 10h6" fill="none" stroke="#b97859" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <path d="M72 105c5 4 11 4 16 0" fill="none" stroke="#8e4f43" strokeLinecap="round" strokeWidth="2" />
    </svg>
  )
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {hidden ? (
        <>
          <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.6" />
        </>
      ) : (
        <>
          <path d="m3 3 18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6.3 0 9.5 6 9.5 6a15 15 0 0 1-3.1 3.8M6.2 6.6C3.8 8.2 2.5 12 2.5 12s3.2 6 9.5 6c1.3 0 2.4-.3 3.4-.7" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </>
      )}
    </svg>
  )
}

function AppleIcon() {
  return (
    <svg viewBox="5 3.35 14 19" aria-hidden="true">
      <path d="M16.8 12.8c0-2 1.6-3 1.7-3.1a4 4 0 0 0-3.2-1.7c-1.4-.1-2.7.9-3.4.9s-1.7-.9-2.9-.9a4.3 4.3 0 0 0-3.6 2.2c-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7s1.7.7 2.8.7 1.8-1 2.5-2a9 9 0 0 0 1.1-2.3 3.6 3.6 0 0 1-1.4-3.7ZM14.6 6.6a3.8 3.8 0 0 0 .9-2.8 4 4 0 0 0-2.6 1.3 3.5 3.5 0 0 0-.9 2.7 3.4 3.4 0 0 0 2.6-1.2Z" />
    </svg>
  )
}

function App() {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [musicEnabled, setMusicEnabled] = useState(true)
  const [journeyStarted, setJourneyStarted] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [showNameScreen, setShowNameScreen] = useState(false)
  const [showCharacterScreen, setShowCharacterScreen] = useState(false)
  // Character creation: gender screen, then the appearance screen (heritage, then
  // the colours, one after another), then the face editor, then the body screen. The goal question
  // keeps the body screen's 3D view, so its camera can glide to the face.
  const [selectedGender, setSelectedGender] = useState<Gender | null>(null)
  const [heritageId, setHeritageId] = useState<HeritageId | null>(null)
  const [skinTone, setSkinTone] = useState<string | null>(null)
  const [hairColorId, setHairColorId] = useState<HairColorId | null>(null)
  /** Null: the eyebrows follow the hair. */
  const [browColorId, setBrowColorId] = useState<HairColorId | null>(null)
  const [eyeColorId, setEyeColorId] = useState<EyeColorId | null>(null)
  const [showLookScreen, setShowLookScreen] = useState(false)
  const [showFaceScreen, setShowFaceScreen] = useState(false)
  const [faceSliders, setFaceSliders] = useState<FaceSliderValues>({})
  const [showBodyScreen, setShowBodyScreen] = useState(false)
  const [showGoalScreen, setShowGoalScreen] = useState(false)
  const [selectedGoal, setSelectedGoal] = useState<GoalId | null>(null)
  // The base attributes follow in the same scene as the goal question.
  const [showStatsScreen, setShowStatsScreen] = useState(false)
  const [statPoints, setStatPoints] = useState<StatPoints>(NO_STAT_POINTS)
  // True once the player has moved on from the goal question: the scene has
  // opened, so the cards need not wait for the camera again.
  const [sceneSettled, setSceneSettled] = useState(false)
  const [bodySliders, setBodySliders] = useState<BodySliderValues>(DEFAULT_BODY_SLIDERS)
  const appearance = useMemo(() => {
    // Until the player picks a colour, show the one typical of the heritage.
    const typical = heritageId && HERITAGES[heritageId]
    return bodyAppearance(
      skinTone ?? (typical ? SKIN_TONES[typical.skinTone] : DEFAULT_SKIN_TONE),
      hairColorId ?? typical?.hair ?? 'blonde',
      browColorId,
      eyeColorId ?? typical?.eyes ?? 'blueEyes',
      bodySliders,
      heritageId,
      faceSliders,
    )
  }, [heritageId, skinTone, hairColorId, browColorId, eyeColorId, bodySliders, faceSliders])
  const appearanceChosen = heritageId !== null && skinTone !== null && hairColorId !== null && eyeColorId !== null
  const [playerName, setPlayerName] = useState('')
  const [notice, setNotice] = useState('')
  const musicRef = useRef<HTMLAudioElement>(null)
  const language: Language = navigator.language.toLowerCase().startsWith('uk') ? 'uk' : 'en'
  const text = translations[language]

  // Where the framed scene was when it starts to open up to the whole card.
  const cardRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageStart, setStageStart] = useState<CSSProperties>()

  useLayoutEffect(() => {
    if (showFaceScreen || showBodyScreen || showGoalScreen) window.scrollTo(0, 0)
  }, [showFaceScreen, showBodyScreen, showGoalScreen])

  function showPrototypeMessage(message: string) {
    setNotice(message)
  }

  function handleMusicError(error: unknown) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      return
    }

    showPrototypeMessage(text.musicPlaybackError)
  }

  function startBackgroundMusic(force = false) {
    const audio = musicRef.current

    if (!audio || (!musicEnabled && !force) || journeyStarted || !audio.paused) {
      return
    }

    void audio.play().catch(handleMusicError)
  }

  function handleMusicToggle() {
    const audio = musicRef.current

    if (musicEnabled) {
      audio?.pause()
      setMusicEnabled(false)
      return
    }

    setMusicEnabled(true)
    startBackgroundMusic(true)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    startBackgroundMusic()
    const formData = new FormData(event.currentTarget)
    const identity = String(formData.get('identity') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    if (import.meta.env.DEV && identity === 'admin' && password === '0000') {
      setShowNameScreen(true)
      setNotice('')
      return
    }

    showPrototypeMessage(text.invalidCredentials)
  }

  function handleRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const password = String(formData.get('password') ?? '')
    const confirmPassword = String(formData.get('confirmPassword') ?? '')

    if (password !== confirmPassword) {
      showPrototypeMessage(text.passwordMismatch)
      return
    }

    showPrototypeMessage(text.registrationNotConnected)
  }

  function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    startBackgroundMusic()
    const name = playerName.trim()

    if (!name) {
      showPrototypeMessage(text.nameRequired)
      return
    }

    setPlayerName(name)
    setShowCharacterScreen(true)
    setNotice('')
  }

  function handleGenderSelect(gender: Gender) {
    startBackgroundMusic()
    setSelectedGender(gender)
    setNotice(text.characterSelected.replace('{gender}', text[gender]))
  }

  function handleCharacterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedGender) return
    setShowLookScreen(true)
    setNotice('')
  }

  function handleLookSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!appearanceChosen) return
    if (showFaceScreen) setShowBodyScreen(true)
    else setShowFaceScreen(true)
    setNotice('')
  }

  function handleBodySliderChange(id: BodySliderId, value: number) {
    setBodySliders((values) => ({ ...values, [id]: value }))
  }

  function handleBodyReset() {
    setBodySliders(DEFAULT_BODY_SLIDERS)
  }

  function handleBodySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const card = cardRef.current?.getBoundingClientRect()
    const stage = stageRef.current?.getBoundingClientRect()
    if (card && stage) {
      setStageStart({
        // The page jumps to the top: start where the scene is on screen now.
        '--stage-top': `${stage.top - card.top - window.scrollY}px`,
        '--stage-left': `${stage.left - card.left}px`,
        '--stage-width': `${stage.width}px`,
        '--stage-height': `${stage.height}px`,
      } as CSSProperties)
    }
    setShowGoalScreen(true)
    setNotice('')
  }

  function handleGoalBack() {
    setShowGoalScreen(false)
    setSceneSettled(false)
    setNotice('')
  }

  function handleGoalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedGoal) return
    setShowStatsScreen(true)
    setSceneSettled(true)
    setNotice('')
  }

  function handleStatsBack() {
    setShowStatsScreen(false)
    setNotice('')
  }

  function handleStatsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (freeStatPoints(statPoints) > 0) return
    const audio = musicRef.current
    audio?.pause()
    if (audio) {
      audio.currentTime = 0
    }
    setJourneyStarted(true)
    showPrototypeMessage(
      text.journeyStartedAs
        .replace('{name}', playerName)
        .replace('{gender}', selectedGender ? text[selectedGender].toLowerCase() : ''),
    )
  }

  return (
    <main className="page-shell">
      <audio
        ref={musicRef}
        autoPlay={musicEnabled && !journeyStarted}
        loop
        onError={() => showPrototypeMessage(text.musicPlaybackError)}
        preload="auto"
        src={backgroundMusic}
      />
      <section
        ref={cardRef}
        className={`auth-card${showNameScreen ? ' auth-card--onboarding' : ''}${showCharacterScreen ? ' auth-card--character-creation' : ''}${showLookScreen ? ' auth-card--look' : ''}${showFaceScreen && !showBodyScreen ? ' auth-card--face' : ''}${showBodyScreen ? ' auth-card--body' : ''}${showGoalScreen ? ' auth-card--goal' : ''}${sceneSettled ? ' auth-card--settled' : ''}`}
        aria-labelledby={showBodyScreen ? 'body-screen-title' : showLookScreen ? 'look-screen-title' : showCharacterScreen ? 'character-screen-title' : showNameScreen ? 'name-screen-title' : 'brand-title'}
      >
        <img className="card-corner card-corner--top-left" src={cornerImage} alt="" aria-hidden="true" />
        <img className="card-corner card-corner--top-right" src={cornerImage} alt="" aria-hidden="true" />
        <img className="card-corner card-corner--bottom-left" src={cornerImage} alt="" aria-hidden="true" />
        <img className="card-corner card-corner--bottom-right" src={cornerImage} alt="" aria-hidden="true" />

        <div className={`auth-content${showNameScreen ? ' auth-content--onboarding' : ''}`}>
          {!showNameScreen && (
            <header className="brand">
              <div className="brand-ornament" aria-hidden="true">
                <span />
                <Crest />
                <span />
              </div>
              <div className="brand-wordmark">
                <h1 id="brand-title">Asteria</h1>
                <p className="page-title">{isRegistering ? text.createAccount : text.authorization}</p>
              </div>
            </header>
          )}

          {showBodyScreen && selectedGender ? (
            <form className="body-form" onSubmit={showStatsScreen ? handleStatsSubmit : showGoalScreen ? handleGoalSubmit : handleBodySubmit}>
              <h2 className={`character-heading${showGoalScreen ? ' goal-heading' : ''}`} id="body-screen-title">
                {showStatsScreen ? (
                  <Fragment key="stats">
                    <span>{text.statsHeadingStart}</span> <span>{text.statsHeadingEnd}</span>
                  </Fragment>
                ) : showGoalScreen ? (
                  <>
                    <span>{text.goalStatement}</span> <span>{text.goalQuestion}</span>
                  </>
                ) : (
                  text.bodyHeading
                )}
              </h2>
              <div ref={stageRef} className="body-stage" style={showGoalScreen ? stageStart : undefined}>
                <CharacterPortrait3D
                  modelUrl={CHARACTER_MODEL_URLS[selectedGender]}
                  fallback={<CharacterPortrait gender={selectedGender} />}
                  framing="fullBody"
                  closeUp={showGoalScreen}
                  stepBack={showStatsScreen}
                  appearance={appearance}
                />
                {!showGoalScreen && <p className="body-stage__hint" aria-hidden="true">{text.turnHint}</p>}
              </div>

              {showStatsScreen ? (
                <StatsPanel
                  points={statPoints}
                  language={language}
                  labels={text}
                  onChange={(stat, change) => setStatPoints((points) => changeStat(points, stat, change))}
                  onReset={() => setStatPoints(NO_STAT_POINTS)}
                />
              ) : showGoalScreen ? (
                <div key="goals" className="goal-options" role="radiogroup" aria-labelledby="body-screen-title">
                  {GOALS.map((goal) => (
                    <label key={goal} className={`goal-option goal-option--${goal}`}>
                      <input
                        type="radio"
                        name="goal"
                        value={goal}
                        checked={selectedGoal === goal}
                        onChange={() => setSelectedGoal(goal)}
                      />
                      <PathEmblem goal={goal} />
                      <span className="goal-option__path">
                        <small>{text.pathOf}</small>{' '}
                        <span className="goal-option__name" lang={language}>{text[`${goal}Path`]}</span>
                      </span>
                      <span className="goal-option__goal">
                        <span>{text[goal]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <fieldset key="build" className="body-group">
                  <legend className="body-group__title">{text.bodyBuild}</legend>
                  <div className="body-sliders">
                    {BODY_SLIDERS.filter((slider) => slider.genders.includes(selectedGender)).map((slider) => (
                      <label key={slider.id} className="body-slider">
                        <span className="body-slider__label">{text[slider.id]}</span>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.05}
                          value={bodySliders[slider.id]}
                          onChange={(event) => handleBodySliderChange(slider.id, Number(event.target.value))}
                        />
                      </label>
                    ))}
                  </div>
                  <button type="button" className="text-link body-reset" onClick={handleBodyReset}>
                    {text.resetBody}
                  </button>
                </fieldset>
              )}

              <button
                type="submit"
                className="enter-button character-continue"
                disabled={showStatsScreen ? freeStatPoints(statPoints) > 0 : showGoalScreen && !selectedGoal}
              >
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>{text.continueJourney}</span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </button>
              <button type="button" className="text-link screen-back" onClick={showStatsScreen ? handleStatsBack : showGoalScreen ? handleGoalBack : () => setShowBodyScreen(false)}>
                {text.back}
              </button>
            </form>
          ) : showLookScreen && selectedGender ? (
            <form className="character-form" onSubmit={handleLookSubmit}>
              <h2 className="character-heading" id="look-screen-title">
                {showFaceScreen ? text.faceHeading : text.lookHeading}
              </h2>
              <div className="character-stage">
                <img className="character-stage__art" src={characterArtImage} alt="" aria-hidden="true" />
                <div className="look-portrait">
                  <span className="character-portrait">
                    <CharacterPortrait3D
                      modelUrl={CHARACTER_MODEL_URLS[selectedGender]}
                      fallback={<CharacterPortrait gender={selectedGender} />}
                      faceEditing={showFaceScreen}
                      appearance={appearance}
                    />
                    {showFaceScreen && <span className="body-stage__hint" aria-hidden="true">{text.turnHint}</span>}
                  </span>
                  <span className="character-name" lang={language}>{text[selectedGender]}</span>
                </div>
              </div>

              {showFaceScreen ? (
                <FacePanel
                  values={faceSliders}
                  labels={text}
                  onChange={(id, value) => setFaceSliders((values) => ({ ...values, [id]: value }))}
                  onRandom={() => setFaceSliders(randomFace())}
                  onReset={() => setFaceSliders({})}
                />
              ) : (
                <>
                  <fieldset className="body-group look-step">
                    <legend className="body-group__title">{text.heritage}</legend>
                    <div className="choice-chips choice-chips--heritage">
                      {HERITAGE_IDS.map((id) => (
                        <label key={id} className="choice-chip">
                          <input
                            type="radio"
                            name="heritage"
                            value={id}
                            checked={heritageId === id}
                            onChange={() => setHeritageId(id)}
                          />
                          <span>{text[id]}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  {heritageId && (
                    <fieldset className="body-group look-step">
                      <legend className="body-group__title">{text.skinTone}</legend>
                      <div className="color-swatches">
                        {SKIN_TONES.map((tone, index) => (
                          <label key={tone} className="color-swatch" style={{ backgroundColor: tone }}>
                            <input
                              type="radio"
                              name="skinTone"
                              value={tone}
                              checked={skinTone === tone}
                              onChange={() => setSkinTone(tone)}
                              aria-label={text.skinToneOption.replace('{number}', String(index + 1))}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  {skinTone && (
                    <fieldset className="body-group look-step">
                      <legend className="body-group__title">{text.hairColor}</legend>
                      <div className="color-swatches">
                        {HAIR_COLORS.map((hair) => (
                          <label key={hair.id} className="color-swatch" style={{ backgroundColor: hair.swatch }}>
                            <input
                              type="radio"
                              name="hairColor"
                              value={hair.id}
                              checked={hairColorId === hair.id}
                              onChange={() => setHairColorId(hair.id)}
                              aria-label={text[hair.id]}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  {hairColorId && (
                    <fieldset className="body-group look-step">
                      <legend className="body-group__title">{text.browColor}</legend>
                      <div className="color-swatches">
                        {HAIR_COLORS.map((brows) => (
                          <label key={brows.id} className="color-swatch" style={{ backgroundColor: brows.swatch }}>
                            <input
                              type="radio"
                              name="browColor"
                              value={brows.id}
                              checked={browColorId === brows.id}
                              onChange={() => setBrowColorId(brows.id)}
                              aria-label={text[brows.id]}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  {hairColorId && (
                    <fieldset className="body-group look-step">
                      <legend className="body-group__title">{text.eyeColor}</legend>
                      <div className="color-swatches">
                        {EYE_COLORS.map((eyes) => (
                          <label key={eyes.id} className="color-swatch" style={{ backgroundColor: eyes.swatch }}>
                            <input
                              type="radio"
                              name="eyeColor"
                              value={eyes.id}
                              checked={eyeColorId === eyes.id}
                              onChange={() => setEyeColorId(eyes.id)}
                              aria-label={text[eyes.id]}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                </>
              )}

              <button type="submit" className="enter-button character-continue" disabled={!appearanceChosen}>
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>{text.continueJourney}</span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </button>
              <button type="button" className="text-link screen-back" onClick={() => (showFaceScreen ? setShowFaceScreen(false) : setShowLookScreen(false))}>
                {text.back}
              </button>
            </form>
          ) : showCharacterScreen ? (
            <form className="character-form" onSubmit={handleCharacterSubmit}>
              <h2 className="character-heading" id="character-screen-title">
                {text.characterHeading.replace('{name}', playerName)}
              </h2>
              <div className="character-stage">
                <img className="character-stage__art" src={characterArtImage} alt="" aria-hidden="true" />
                <div className="character-options" role="radiogroup" aria-labelledby="character-screen-title">
                  {(['man', 'woman'] as const).map((gender) => {
                    const isSelected = selectedGender === gender

                    return (
                      <button
                        key={gender}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`character-option character-option--${gender}${isSelected ? ' is-selected' : ''}`}
                        onClick={() => handleGenderSelect(gender)}
                      >
                        <span className="character-portrait">
                          <CharacterPortrait3D
                            modelUrl={CHARACTER_MODEL_URLS[gender]}
                            fallback={<CharacterPortrait gender={gender} />}
                            partnerSide={gender === 'man' ? 'right' : 'left'}
                          />
                        </span>
                        <span className="character-name" lang={language}>{text[gender]}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <button type="submit" className="enter-button character-continue" disabled={!selectedGender}>
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>{text.continueJourney}</span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </button>
            </form>
          ) : showNameScreen ? (
            <>
              <div className="couple-illustration">
                <img className="couple-art" src={coupleImage} alt={text.coupleAlt} />
              </div>
              <form className="name-form" onSubmit={handleNameSubmit}>
                <label className="name-prompt" id="name-screen-title" htmlFor="player-name">
                  {text.enterYourName}
                </label>
                <input
                  autoComplete="given-name"
                  className="name-input"
                  id="player-name"
                  maxLength={32}
                  onChange={(event) => setPlayerName(event.currentTarget.value)}
                  placeholder={text.namePlaceholder}
                  required
                  value={playerName}
                />
                <button type="submit" className="enter-button">
                  <span className="button-flourish" aria-hidden="true">✦</span>
                  <span>{text.startJourney}</span>
                  <span className="button-flourish" aria-hidden="true">✦</span>
                </button>
              </form>
            </>
          ) : (
            <>
              <form
                key={isRegistering ? 'register' : 'sign-in'}
                className={`auth-form${isRegistering ? ' auth-form--register' : ''}`}
                onSubmit={isRegistering ? handleRegisterSubmit : handleSubmit}
              >
                <div className="form-field">
                  <label htmlFor="identity">{text.identity}</label>
                  <input
                    autoComplete="username"
                    id="identity"
                    name="identity"
                    placeholder={text.identityPlaceholder}
                    required
                    type="text"
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="password">{text.password}</label>
                  <div className="password-input">
                    <input
                      autoComplete={isRegistering ? 'new-password' : 'current-password'}
                      aria-describedby={isRegistering ? 'password-requirements' : undefined}
                      id="password"
                      minLength={isRegistering ? 8 : undefined}
                      name="password"
                      placeholder={text.passwordPlaceholder}
                      pattern={isRegistering ? '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}' : undefined}
                      required
                      title={isRegistering ? text.passwordRequirements : undefined}
                      type={passwordVisible ? 'text' : 'password'}
                    />
                    <button
                      type="button"
                      className="visibility-toggle"
                      aria-label={passwordVisible ? text.hidePassword : text.showPassword}
                      onClick={() => setPasswordVisible((visible) => !visible)}
                    >
                      <EyeIcon hidden={!passwordVisible} />
                    </button>
                  </div>
                  {isRegistering && (
                    <p className="field-hint" id="password-requirements">
                      {text.passwordRequirements}
                    </p>
                  )}
                </div>

                {isRegistering ? (
                  <div className="form-field">
                    <label htmlFor="confirm-password">{text.confirmPassword}</label>
                    <div className="password-input">
                      <input
                        autoComplete="new-password"
                        id="confirm-password"
                        name="confirmPassword"
                        placeholder={text.passwordPlaceholder}
                        required
                        type={passwordVisible ? 'text' : 'password'}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="form-options">
                    <label className="remember-option">
                      <input type="checkbox" name="remember" />
                      <span>{text.remember}</span>
                    </label>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => showPrototypeMessage(text.forgotNotConnected)}
                    >
                      {text.forgot}
                    </button>
                  </div>
                )}

                <button type="submit" className="enter-button">
                  <span className="button-flourish" aria-hidden="true">✦</span>
                  <span>{isRegistering ? text.register : text.enter}</span>
                  <span className="button-flourish" aria-hidden="true">✦</span>
                </button>
              </form>

              <p className="account-switch">
                <span>{isRegistering ? text.signInPrompt : text.accountPrompt}</span>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setIsRegistering((registering) => !registering)
                    setNotice('')
                    setPasswordVisible(false)
                  }}
                >
                  {isRegistering ? text.enter : text.register}
                </button>
              </p>

              <div className="divider" aria-hidden="true">
                <span className="divider-emblem" />
              </div>

              <div className="social-actions">
                <button
                  type="button"
                  className="social-button social-button--google"
                  aria-label={text.googleSignIn}
                  onClick={() => showPrototypeMessage(text.providerNotConnected)}
                >
                  <span aria-hidden="true">G</span>
                </button>
                <button
                  type="button"
                  className="social-button social-button--apple"
                  aria-label={text.appleSignIn}
                  onClick={() => showPrototypeMessage(text.providerNotConnected)}
                >
                  <AppleIcon />
                </button>
                <button
                  type="button"
                  className={`social-button social-button--music${musicEnabled ? '' : ' is-muted'}`}
                  aria-label={text.musicToggle}
                  aria-pressed={musicEnabled}
                  onClick={handleMusicToggle}
                >
                  <span className="music-clef" aria-hidden="true">𝄞</span>
                </button>
              </div>
            </>
          )}

          {(!showNameScreen || notice || showCharacterScreen) && (
            <p className="prototype-notice" role="status" aria-live="polite">
              {notice}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
