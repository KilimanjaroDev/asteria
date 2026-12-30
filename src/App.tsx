import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import cornerImage from '../img/corner.png'
import coupleImage from '../img/couple_1.jpeg'
import characterArtImage from '../img/couple_3.jpeg'
import backgroundMusic from '../sounds/main_1.mp3'
import homeMusic from '../sounds/main_2.mp3'
import { SettingsDialog } from './SettingsDialog'
import { pickSound, setEffectsStrength, stoneSound } from './shortSounds'
import { loadSoundSettings, saveSoundSettings, setMusicStrength, strengthOf, type SoundSettings } from './soundSettings'
import { CharacterPortrait3D } from './CharacterPortrait3D'
import { PathEmblem } from './PathEmblem'
import { GOALS, type GoalId } from './goals'
import { BackButton } from './BackButton'
import { BodyPanel } from './BodyPanel'
import { pulse } from './cardPulse'
import { GARMENTS, type GarmentId } from './clothes'
import type { InventoryView } from './stoneWardrobe'
import { ColorRow } from './ColorRow'
import { FacePanel } from './FacePanel'
import { FaceScan } from './FaceScan'
import { MagicChoices } from './MagicChoices'
import { HAIR_STYLE_IDS, hairUrl, type HairStyleId } from './hairStyles'
import { HERITAGES, HERITAGE_IDS, randomFace, type FaceSliderValues, type HeritageId } from './faceShape'
import { PlayerPanel } from './PlayerPanel'
import { BuyDialog } from './BuyDialog'
import { START_OWNED, waresFor, type Ware } from './goods'
import { START_PROGRESS, XP_PER_LEVEL, addQuest, completeQuests, completeStep, levelOf, seeFinished, xpInLevel, type Progress } from './progress'
import { QuestPanel } from './QuestPanel'
import { Coin } from './PlayerProgress'
import { ResetButton } from './ResetButton'
import { StatsPanel } from './StatsPanel'
import { NO_STAT_POINTS, changeStat, freeStatPoints, shareStatPoints, type StatPoints } from './stats'
import {
  BODY_SLIDERS,
  DEFAULT_BODY_SLIDERS,
  DEFAULT_SKIN_TONE,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
  bodyAppearance,
  randomBody,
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
    lookHeading: 'Your appearance',
    bodyHeading: 'Shape your body',
    randomBody: 'Random',
    heritage: 'Appearance Type',
    resetChoice: 'Reset',
    hairStyle: 'Hairstyle',
    hairStyles: {
      long01: 'Long and loose',
      braid01: 'Braid',
      ponytail01: 'Ponytail',
      bob01: 'Wavy bob',
      bob02: 'Straight bob',
      afro01: 'Afro',
      short01: 'Cropped',
      short02: 'Tousled',
      short03: 'Side parting',
      short04: 'Swept back',
    },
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
    scanFace: 'Read my face',
    scanHint: 'Look straight ahead with a calm face and closed lips. Fit your face into the oval.',
    scanPrivacy: 'Your picture stays on this device: it is not saved or sent anywhere.',
    scanNow: 'Read',
    scanning: 'Reading your face…',
    takePhoto: 'Take a photo',
    noFace: 'No face found. Try with more light and nothing covering your face.',
    turnedAway: 'Please look straight at the camera and try again.',
    noCamera: 'The camera cannot be opened here. Allow it in the browser, or take a photo.',
    scanFailed: 'The reading did not work. Please try again.',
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
    legs: 'Leg length',
    weight: 'Weight',
    muscle: 'Muscle',
    shoulders: 'Shoulders',
    waist: 'Waist',
    hips: 'Hips',
    breast: 'Bust',
    resetBody: 'Reset',
    goalStatement: 'Every traveller has a Path.',
    goalQuestion: 'What\'s Yours?',
    selfGrowth: 'Personal growth',
    fitness: 'Physical fitness',
    knowledge: 'Knowledge',
    career: 'Wealth',
    discipline: 'Discipline',
    harmony: 'Inner harmony',
    pathOf: 'Path of the',
    homeTabs: 'Sections',
    settings: 'Settings',
    music: 'Music',
    effects: 'Sound effects',
    turnOn: 'turn on',
    turnOff: 'turn off',
    inventoryTab: 'Inventory',
    storage: 'Things that are not worn',
    shop: 'Shop',
    price: 'Price',
    buy: 'Buy',
    canAfford: 'you have enough gold',
    bought: { boots: 'Leather boots bought successfully!' } as Partial<Record<GarmentId, string>>,
    tooDear: 'not enough gold',
    goldMissing: 'You need {n} more gold.',
    goldHint: 'Quests pay gold: look into the Quest Log.',
    shirt: 'Linen shirt',
    trousers: 'Trousers',
    boots: 'Leather boots',
    playerTab: 'Player',
    questsTab: 'Quest Log',
    libraryTab: 'Library',
    questNews: 'something new',
    level: 'Level',
    experience: 'Experience',
    gold: 'Gold',
    reward: 'Reward',
    questDone: 'Done',
    questsActive: 'Active',
    questsFinished: 'Finished',
    questsMain: 'Main',
    questsSide: 'Side',
    questsKinds: 'Kind of quests',
    questsShown: 'Quests shown',
    noMainQuests: 'No main quests yet.',
    noSideQuests: 'No side quests now.',
    noFinishedQuests: 'Nothing is finished yet.',
    markQuestDone: 'Quest done',
    markStepDone: 'Step done',
    newQuest: 'New Quest',
    lessonNew: 'Here you make quests of your own. Let us create the first one.',
    lessonName: 'Think of a small thing you can do today, and write it down.',
    lessonCard: 'This is your quest. Touch its card.',
    lessonMark: 'When you have really done it, touch the card again and press “Quest done”: the reward is yours.',
    wizardWhatQuestion: 'What do you want to do?',
    deedType: 'Do It Once',
    deedTypeHint: 'A simple deed: collect a parcel, call a friend.',
    habitType: 'Do It Regularly',
    habitTypeHint: 'A habit: go running three times a week.',
    goalType: 'Reach a Great Goal',
    goalTypeHint: 'A long way with a plan: buy a car.',
    deedNamePlaceholder: 'Collect the parcel',
    habitNamePlaceholder: 'Go running',
    goalNamePlaceholder: 'Buy a car',
    wizardAreaQuestion: 'Which area of life is it in?',
    questArea: 'Area',
    sportArea: 'Sport',
    careerArea: 'Career',
    materialArea: 'Material',
    mindArea: 'Mind',
    socialArea: 'Social',
    spiritArea: 'Spiritual',
    questName: 'Name',
    wizardFirstStepQuestion: 'What is the first step?',
    firstStepHint: 'If the way to your goal has several steps, describe the first one. You may skip this.',
    firstStepPlaceholder: 'Work out how much to save each month',
    firstStepShown: 'First step',
    wizardCriteriaQuestion: 'What are the criteria for reaching this goal?',
    criteriaHint: 'Describe how you will know that the goal is reached.',
    criteriaPlaceholder: 'A car for $10,000 by next summer',
    criteriaShown: 'Criteria',
    wizardRegularStepsQuestion: 'What further regular steps must be taken to reach this goal?',
    regularStepsHint: 'If one step is enough, you may skip this.',
    regularStepsPlaceholder: 'Put aside a part of the salary every month',
    regularStepsShown: 'Regular steps',
    wizardRepeatQuestion: 'How many steps do you think it takes to reach this goal?',
    once: 'Once',
    repeated: 'Several times',
    howOften: 'How often',
    daily: 'Every day',
    fewWeekly: 'A few times a week',
    weekly: 'Every week',
    monthly: 'Every month',
    daysTotal: 'How many days in all?',
    weeksTotal: 'How many weeks in all?',
    monthsTotal: 'How many months in all?',
    whichWeekdays: 'On which days of the week?',
    whichWeekday: 'On which day of the week?',
    fewWeekdaysHint: 'Choose at least two days.',
    whichMonthDay: 'On which day of the month?',
    remindAt: 'What time to remind you? (if you like)',
    atTime: 'at',
    onMonthDay: 'on day {n}',
    weekday1: 'Mon',
    weekday2: 'Tue',
    weekday3: 'Wed',
    weekday4: 'Thu',
    weekday5: 'Fri',
    weekday6: 'Sat',
    weekday7: 'Sun',
    fewerSteps: 'Fewer',
    moreSteps: 'More',
    wizardStatsQuestion: 'What does it train?',
    wizardStatsHint: 'Choose one or two attributes.',
    questCreated: 'Your quest is created!',
    markedToday: 'Done today',
    unseenQuests: '{n} new',
    questStreak: 'On time {n} in a row',
    wizardSummary: 'Check your quest',
    wizardSummaryHint: 'This is how it will look in the Quest Log.',
    statsRaised: 'Trains',
    wizardNext: 'Next',
    createQuest: 'Confirm',
    dressQuest: 'Get Dressed',
    dressQuestText: 'Put on the shirt and the trousers in the Inventory.',
    buyBootsQuest: 'Buy Boots',
    buyBootsQuestText: 'Buy the leather boots from the merchant in the Shop. They cost 120 gold.',
    selfGrowthPath: 'Seeker',
    fitnessPath: 'Warrior',
    knowledgePath: 'Wizard',
    careerPath: 'Merchant',
    disciplinePath: 'Knight',
    harmonyPath: 'Monk',
    statsHeadingStart: 'Set your',
    statsHeadingEnd: 'base attributes',
    freePoints: 'Free points:',
    shareStats: 'Share out evenly',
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
    lookHeading: 'Твоя зовнішність',
    bodyHeading: 'Твоя статура',
    randomBody: 'Навмання',
    heritage: 'Тип зовнішності',
    resetChoice: 'Скинути',
    hairStyle: 'Зачіска',
    hairStyles: {
      long01: 'Довге розпущене',
      braid01: 'Коса',
      ponytail01: 'Хвіст',
      bob01: 'Пишне каре',
      bob02: 'Рівне каре',
      afro01: 'Афро',
      short01: 'Короткий їжачок',
      short02: 'Скуйовджене',
      short03: 'На проділ',
      short04: 'Зачесане назад',
    },
    european: 'Європейський',
    african: 'Африканський',
    eastAsian: 'Східно\u00ADазійський',
    southAsian: 'Південно\u00ADазійський',
    middleEastern: 'Близько\u00ADсхідний',
    latin: 'Латино\u00ADамериканський',
    browColor: 'Колір брів',
    faceHeading: 'Риси обличчя',
    faceParts: 'Частина обличчя',
    randomFace: 'Випадкове обличчя',
    resetFace: 'Скинути',
    scanFace: 'Зчитати обличчя',
    scanHint: 'Дивись прямо, обличчя спокійне, губи зімкнені. Помісти обличчя в овал.',
    scanPrivacy: 'Фото лишається на цьому пристрої: воно не зберігається й нікуди не надсилається.',
    scanNow: 'Зчитати',
    scanning: 'Зчитуємо обличчя…',
    takePhoto: 'Зробити фото',
    noFace: 'Обличчя не знайдено. Спробуй при кращому світлі й нічим його не затуляй.',
    turnedAway: 'Подивись прямо в камеру й спробуй ще раз.',
    noCamera: 'Камеру не вдалося відкрити. Дозволь її в браузері або зроби фото.',
    scanFailed: 'Зчитати не вдалося. Спробуй ще раз.',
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
    legs: 'Довжина ніг',
    weight: 'Вага',
    muscle: 'М’язи',
    shoulders: 'Плечі',
    waist: 'Талія',
    hips: 'Стегна',
    breast: 'Груди',
    resetBody: 'Скинути',
    goalStatement: 'Кожен Мандрівник має свій Шлях.',
    goalQuestion: 'Який твій?',
    selfGrowth: 'Саморозвиток',
    fitness: 'Фізична форма',
    knowledge: 'Знання',
    career: 'Багатство',
    discipline: 'Дисципліна',
    harmony: 'Внутрішня гармонія',
    pathOf: 'Шлях',
    homeTabs: 'Розділи',
    settings: 'Налаштування',
    music: 'Музика',
    effects: 'Ефекти',
    turnOn: 'увімкнути',
    turnOff: 'вимкнути',
    inventoryTab: 'Інвентар',
    storage: 'Речі, які не вдягнені',
    shop: 'Крамниця',
    price: 'Ціна',
    buy: 'Купити',
    canAfford: 'золота вистачає',
    bought: { boots: 'Шкіряні чоботи успішно куплені!' } as Partial<Record<GarmentId, string>>,
    tooDear: 'бракує золота',
    goldMissing: 'Бракує золота: {n}.',
    goldHint: 'Золото дають за квести: зазирни до Квест логу.',
    shirt: 'Полотняна сорочка',
    trousers: 'Штани',
    boots: 'Шкіряні чоботи',
    playerTab: 'Герой',
    questsTab: 'Квест лог',
    libraryTab: 'Бібліотека',
    questNews: 'є щось нове',
    level: 'Рівень',
    experience: 'Досвід',
    gold: 'Золото',
    reward: 'Нагорода',
    questDone: 'Виконано',
    questsActive: 'Активні',
    questsFinished: 'Готові',
    questsMain: 'Головні',
    questsSide: 'Другорядні',
    questsKinds: 'Вид квестів',
    questsShown: 'Які квести показати',
    noMainQuests: 'Головних квестів ще немає.',
    noSideQuests: 'Другорядних квестів зараз немає.',
    noFinishedQuests: 'Готових квестів ще немає.',
    markQuestDone: 'Квест виконано',
    markStepDone: 'Крок виконано',
    newQuest: 'Новий квест',
    lessonNew: 'Тут створюють власні квести. Створімо перший.',
    lessonName: 'Придумай невелику справу на сьогодні та запиши її.',
    lessonCard: 'Це твій квест. Торкнися картки.',
    lessonMark: 'Коли справді зробиш справу, відкрий картку знову й натисни «Квест виконано»: нагорода твоя.',
    wizardWhatQuestion: 'Що ти хочеш зробити?',
    deedType: 'Зробити один раз',
    deedTypeHint: 'Проста справа: забрати посилку, подзвонити другу.',
    habitType: 'Робити регулярно',
    habitTypeHint: 'Звичка: бігати тричі на тиждень.',
    goalType: 'Досягти великої мети',
    goalTypeHint: 'Довгий шлях із планом: купити машину.',
    deedNamePlaceholder: 'Забрати посилку',
    habitNamePlaceholder: 'Бігати',
    goalNamePlaceholder: 'Купити машину',
    wizardAreaQuestion: 'До якої сфери життя він належить?',
    questArea: 'Сфера',
    sportArea: 'Спортивна',
    careerArea: 'Професійна',
    materialArea: 'Матеріальна',
    mindArea: 'Інтелектуальна',
    socialArea: 'Соціальна',
    spiritArea: 'Духовна',
    questName: 'Назва',
    wizardFirstStepQuestion: 'Який перший крок?',
    firstStepHint: 'Якщо до мети веде кілька кроків, опиши перший. Це можна пропустити.',
    firstStepPlaceholder: 'Порахувати, скільки відкладати щомісяця',
    firstStepShown: 'Перший крок',
    wizardCriteriaQuestion: 'Які критерії виконання цієї мети?',
    criteriaHint: 'Опиши, як саме ти зрозумієш, що мету досягнуто.',
    criteriaPlaceholder: 'Автомобіль за 10000 до наступного літа',
    criteriaShown: 'Критерії',
    wizardRegularStepsQuestion: 'Які подальші регулярні кроки треба виконувати, щоб досягти цієї мети?',
    regularStepsHint: 'Якщо досить одного кроку, це можна пропустити.',
    regularStepsPlaceholder: 'Щомісяця відкладати частину зарплати',
    regularStepsShown: 'Регулярні кроки',
    wizardRepeatQuestion: 'Скільки по-вашому кроків треба для досягнення цієї мети?',
    once: 'Один раз',
    repeated: 'Кілька разів',
    howOften: 'Як часто',
    daily: 'Щодня',
    fewWeekly: 'Кілька разів на тиждень',
    weekly: 'Щотижня',
    monthly: 'Щомісяця',
    daysTotal: 'Скільки днів загалом?',
    weeksTotal: 'Скільки тижнів загалом?',
    monthsTotal: 'Скільки місяців загалом?',
    whichWeekdays: 'У які дні тижня?',
    whichWeekday: 'У який день тижня?',
    fewWeekdaysHint: 'Вибери щонайменше два дні.',
    whichMonthDay: 'Котрого числа?',
    remindAt: 'О котрій нагадати? (за бажанням)',
    atTime: 'о',
    onMonthDay: '{n}-го числа',
    weekday1: 'Пн',
    weekday2: 'Вт',
    weekday3: 'Ср',
    weekday4: 'Чт',
    weekday5: 'Пт',
    weekday6: 'Сб',
    weekday7: 'Нд',
    fewerSteps: 'Менше',
    moreSteps: 'Більше',
    wizardStatsQuestion: 'Що він прокачує?',
    wizardStatsHint: 'Вибери одну чи дві характеристики.',
    questCreated: 'Квест успішно створено!',
    markedToday: 'Сьогодні виконано',
    unseenQuests: 'нових: {n}',
    questStreak: 'Вчасно {n} поспіль',
    wizardSummary: 'Перевір свій квест',
    wizardSummaryHint: 'Так він виглядатиме в журналі квестів.',
    statsRaised: 'Прокачує',
    wizardNext: 'Далі',
    createQuest: 'Підтвердити',
    dressQuest: 'Одягтися',
    dressQuestText: 'Вдягни сорочку й штани в Інвентарі.',
    buyBootsQuest: 'Купити чоботи',
    buyBootsQuestText: 'Купи шкіряні чоботи у торговця в Крамниці. Вони коштують 120 золота.',
    selfGrowthPath: 'Шукача',
    fitnessPath: 'Воїна',
    knowledgePath: 'Мага',
    careerPath: 'Купця',
    disciplinePath: 'Лицаря',
    harmonyPath: 'Монаха',
    statsHeadingStart: 'Налаштування',
    statsHeadingEnd: 'базових характеристик',
    freePoints: 'Вільні очки:',
    shareStats: 'Розподілити порівну',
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

/** Screens with the framed portrait, in order. Nothing on them is compulsory. */
/** The sections under the steps of the main screen, from left to right. */
const HOME_TABS = ['player', 'quests', 'inventory', 'library'] as const
/** The body sliders that leave the legs in the view (see FOCUS in CharacterPortrait3D.tsx). */
const SLIDERS_WITH_LEGS: readonly BodySliderId[] = ['height', 'weight', 'muscle']

const LOOK_STEPS = ['type', 'hair', 'colours', 'face'] as const

/** How long the word that a thing is bought stays, in milliseconds. */
const BOUGHT_FOR = 4000

function App() {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [sound, setSound] = useState(loadSoundSettings)
  const [showSettings, setShowSettings] = useState(false)
  const musicEnabled = sound.isMusicOn && sound.music > 0
  const [journeyStarted, setJourneyStarted] = useState(false)
  const [isRegistering, setIsRegistering] = useState(false)
  const [showNameScreen, setShowNameScreen] = useState(false)
  const [showCharacterScreen, setShowCharacterScreen] = useState(false)
  // Character creation: gender screen, then the steps of LOOK_STEPS, the last of them the face editor, then the body screen. The goal question
  // keeps the body screen's 3D view, so its camera can glide to the face.
  const [selectedGender, setSelectedGender] = useState<Gender | null>(null)
  const [heritageId, setHeritageId] = useState<HeritageId | null>(null)
  const [hairStyleId, setHairStyleId] = useState<HairStyleId | null>(null)
  const [skinTone, setSkinTone] = useState<string | null>(null)
  const [hairColorId, setHairColorId] = useState<HairColorId | null>(null)
  /** Null: the eyebrows follow the hair. */
  const [browColorId, setBrowColorId] = useState<HairColorId | null>(null)
  const [eyeColorId, setEyeColorId] = useState<EyeColorId | null>(null)
  const [showLookScreen, setShowLookScreen] = useState(false)
  const [lookStep, setLookStep] = useState<(typeof LOOK_STEPS)[number]>('type')
  const showHairScreen = showLookScreen && lookStep === 'hair'
  const showFaceScreen = showLookScreen && lookStep === 'face'
  const [faceSliders, setFaceSliders] = useState<FaceSliderValues>({})
  const [showBodyScreen, setShowBodyScreen] = useState(false)
  const [showGoalScreen, setShowGoalScreen] = useState(false)
  const [selectedGoal, setSelectedGoal] = useState<GoalId | null>(null)
  // The base attributes follow in the same scene as the goal question.
  const [showStatsScreen, setShowStatsScreen] = useState(false)
  // The main screen keeps the scene too: the camera steps back to the whole figure.
  const [showHomeScreen, setShowHomeScreen] = useState(false)
  /** The Player section, opened from the main screen. */
  const [showPlayerScreen, setShowPlayerScreen] = useState(false)
  /** The Quest Log, opened from the main screen in the same way. */
  const [showQuestScreen, setShowQuestScreen] = useState(false)
  /** A section of the main screen is open over the scene, with the camera on the figure. */
  const showSection = showPlayerScreen || showQuestScreen
  /** Gold, experience and the quests that are done. */
  const [progress, setProgress] = useState(START_PROGRESS)
  /** Something in the Quest Log waits for the player: its cell pulses until it is opened. */
  const [questNews, setQuestNews] = useState(true)
  /** A new player is led to the Quest Log: until it is first opened, everything else on the main screen is dark and dead. */
  const [questLogFound, setQuestLogFound] = useState(false)
  /** In the Quest Log the player is led on: to make a first simple deed and to open its card. */
  const [questLessonDone, setQuestLessonDone] = useState(false)
  const guiding = showHomeScreen && !showSection && !questLogFound
  /** The Inventory: the stone wardrobe over the main screen. */
  const [showInventory, setShowInventory] = useState(false)
  /** The window of the Inventory in the view: what is worn, the things that are not worn, or the shop. */
  const [inventoryView, setInventoryView] = useState<InventoryView>('wardrobe')
  const showStorage = inventoryView === 'storage'
  /** The clothes that are on. Every garment but the underwear is put on and taken off in the Inventory. */
  const [worn, setWorn] = useState<readonly GarmentId[]>([])
  /** The clothes the player has; the others are for sale in the shop. */
  const [owned, setOwned] = useState(START_OWNED)
  const wares = useMemo(() => (selectedGender ? waresFor(GARMENTS[selectedGender], owned, progress.gold) : []), [selectedGender, owned, progress.gold])
  /** The thing of the shop the player looks at, with its price. */
  const [wareId, setWareId] = useState<GarmentId | null>(null)
  const shownWare = wares.find((ware) => ware.id === wareId)
  /** The thing bought a moment ago: a strip of parchment says so and fades away by itself. */
  const [boughtId, setBoughtId] = useState<GarmentId | null>(null)
  useEffect(() => {
    if (boughtId === null) return
    const timer = window.setTimeout(() => setBoughtId(null), BOUGHT_FOR)
    return () => window.clearTimeout(timer)
  }, [boughtId])
  const nichesRef = useRef<HTMLDivElement>(null)
  const [statPoints, setStatPoints] = useState<StatPoints>(NO_STAT_POINTS)
  // True once the player has moved on from the goal question: the scene has
  // opened, so the cards need not wait for the camera again.
  const [sceneSettled, setSceneSettled] = useState(false)
  /** The body slider that is out on the panel. */
  const [bodyPart, setBodyPart] = useState<BodySliderId>('weight')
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
  const [playerName, setPlayerName] = useState('')
  const [notice, setNotice] = useState('')
  /** Holder of what the 3D view keeps on the stone: the knife on the arch, the name on the steps. */
  const stoneRef = useRef<HTMLDivElement>(null)
  const legsRef = useRef<HTMLDivElement>(null)
  const musicRef = useRef<HTMLAudioElement>(null)
  const homeMusicRef = useRef<HTMLAudioElement>(null)
  const language: Language = navigator.language.toLowerCase().startsWith('uk') ? 'uk' : 'en'
  const text = translations[language]

  useLayoutEffect(() => {
    if (showLookScreen || showBodyScreen || showGoalScreen) window.scrollTo(0, 0)
  }, [showLookScreen, lookStep, showBodyScreen, showGoalScreen, showSection])

  useEffect(() => {
    applySound(loadSoundSettings())
  }, [])

  useEffect(() => {
    if (!showHomeScreen) return
    stoneSound.prepare()
    pickSound.prepare()
  }, [showHomeScreen])

  function applySound({ music, effects, isMusicOn, isEffectsOn }: SoundSettings) {
    setEffectsStrength(strengthOf(effects, isEffectsOn))
    // Silent music is paused, and keeps its level for later.
    for (const { current } of [musicRef, homeMusicRef]) if (current && isMusicOn && music > 0) setMusicStrength(current, strengthOf(music, true))
  }

  /** Every move of the Inventory, up, down or to another of its windows, sounds like sliding stone. */
  function moveInventory(view: 'closed' | InventoryView) {
    void stoneSound.play()
    setShowInventory(view !== 'closed')
    setInventoryView(view === 'closed' ? 'wardrobe' : view)
  }

  /** Puts a garment on, or takes it off. */
  function pickGarment(garment: GarmentId) {
    void pickSound.play()
    const next = worn.includes(garment) ? worn.filter((other) => other !== garment) : [...worn, garment]
    setWorn(next)
    payQuests(progress, next, owned)
  }

  /** A quest is paid the moment it is done, and the Quest Log has news. */
  function payQuests(now: Progress, nextWorn: readonly GarmentId[], nextOwned: readonly GarmentId[]) {
    const paid = completeQuests(now, { worn: nextWorn, owned: nextOwned })
    setProgress(paid)
    if (paid !== now) setQuestNews(true)
  }

  /** Buys a thing of the shop: it goes to the things that are not worn. */
  function buyWare({ id, price }: Ware) {
    if (progress.gold < price || owned.includes(id)) return
    void pickSound.play()
    const next = [...owned, id]
    setOwned(next)
    setWareId(null)
    setBoughtId(id)
    payQuests({ ...progress, gold: progress.gold - price }, worn, next)
  }

  function openQuestLog() {
    setShowQuestScreen(true)
    setQuestNews(false)
    setQuestLogFound(true)
  }

  function showPrototypeMessage(message: string) {
    setNotice(message)
  }

  function handleMusicError(error: unknown) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      return
    }

    showPrototypeMessage(text.musicPlaybackError)
  }

  function startBackgroundMusic() {
    const audio = musicRef.current
    applySound(sound)

    if (!audio || !musicEnabled || journeyStarted || !audio.paused) {
      return
    }

    void audio.play().catch(handleMusicError)
  }

  /** Straight from the touch, or a phone would not let the music start again. */
  function changeSound(change: Partial<SoundSettings>) {
    const next = { ...sound, ...change }
    setSound(next)
    saveSoundSettings(next)
    applySound(next)
    const audio = (journeyStarted ? homeMusicRef : musicRef).current
    if (!next.isMusicOn || next.music === 0) audio?.pause()
    else if (audio?.paused) void audio.play().catch(handleMusicError)
  }

  /** The button of the first screen silences everything; the settings of the main screen part music and effects. */
  function handleMusicToggle() {
    const isOn = !musicEnabled
    changeSound({ isMusicOn: isOn, isEffectsOn: isOn, ...(isOn && sound.music === 0 ? { music: 1 } : {}) })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    startBackgroundMusic()
    const formData = new FormData(event.currentTarget)
    const identity = String(formData.get('identity') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    // VITE_TEST_LOGIN opens the test login in a build too. It is no protection: the hosting must ask for a password.
    const testLogin = import.meta.env.DEV || import.meta.env.VITE_TEST_LOGIN === 'true'
    if (testLogin && identity === 'admin' && password === '0000') {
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
    // Not every garment is there for both.
    setWorn((now) => now.filter((garment) => GARMENTS[gender].includes(garment)))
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
    const next = LOOK_STEPS[LOOK_STEPS.indexOf(lookStep) + 1]
    if (next) setLookStep(next)
    else setShowBodyScreen(true)
    setNotice('')
  }

  /** Back to the character's own hair, in the colours of the chosen type; the face stays. */
  function handleHairReset() {
    setHairStyleId(null)
    setHairColorId(null)
    setBrowColorId(null)
  }

  function handleLookBack() {
    const previous = LOOK_STEPS[LOOK_STEPS.indexOf(lookStep) - 1]
    if (previous) setLookStep(previous)
    else setShowLookScreen(false)
  }

  function handleBodySliderChange(id: BodySliderId | 'legs', value: number) {
    setBodySliders((values) => ({ ...values, [id]: value }))
  }

  function handleBodyReset() {
    setBodySliders(DEFAULT_BODY_SLIDERS)
  }

  function handleBodySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
    // The main screen has music of its own. It starts straight from this touch, or a phone would not allow it.
    applySound(sound)
    if (musicEnabled) void homeMusicRef.current?.play().catch(handleMusicError)
    setJourneyStarted(true)
    setShowHomeScreen(true)
    setShowStatsScreen(false)
    setShowGoalScreen(false)
    setNotice('')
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
      {/* Loaded only when the main screen is near. */}
      <audio
        ref={homeMusicRef}
        loop
        onError={() => showPrototypeMessage(text.musicPlaybackError)}
        preload={showStatsScreen || showHomeScreen ? 'auto' : 'none'}
        src={homeMusic}
      />
      <section
        className={`auth-card${showNameScreen ? ' auth-card--onboarding' : ''}${showCharacterScreen ? ' auth-card--character-creation' : ''}${showLookScreen ? ' auth-card--look' : ''}${showHairScreen ? ' auth-card--hair' : ''}${showFaceScreen && !showBodyScreen ? ' auth-card--face' : ''}${showBodyScreen ? ' auth-card--body' : ''}${showBodyScreen && !showGoalScreen && !showHomeScreen ? ' auth-card--build' : ''}${showHomeScreen && !showSection ? ' auth-card--home' : ''}${showInventory ? ' auth-card--inventory' : ''}${showGoalScreen || showSection ? ' auth-card--goal' : ''}${showStatsScreen || showSection ? ' auth-card--stats' : ''}${sceneSettled ? ' auth-card--settled' : ''}`}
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
              {showHomeScreen && selectedGoal && !showQuestScreen && (
                // A new key: the 3D view has set its own place and size on the one on the steps.
                <div key={showSection ? 'section' : 'steps'} ref={showSection ? undefined : stoneRef} className={showSection ? 'player-heading' : 'home-steps'}>
                  <header className={`home-header home-header--${selectedGoal}`}>
                    <PathEmblem goal={selectedGoal} />
                    <div className="home-header__title">
                      <h2 className={`home-header__name${playerName.length > 12 ? ' home-header__name--long' : ''}`} id="body-screen-title">{playerName}</h2>
                      <span className="level-badge" aria-label={`${text.level} ${levelOf(progress.xp)}`}>
                        <span aria-hidden="true">{levelOf(progress.xp)}</span>
                      </span>
                    </div>
                    <p className="home-header__path">
                      {text.pathOf} <span lang={language}>{text[`${selectedGoal}Path`]}</span>
                    </p>
                  </header>
                </div>
              )}
              {showHomeScreen && !showSection && !showInventory && (
                // The gold of the player, in the top right corner, opposite the gear.
                <p className="home-gold" aria-label={`${text.gold}: ${progress.gold}`}>
                  <Coin />
                  <strong key={progress.gold} aria-hidden="true">{progress.gold}</strong>
                </p>
              )}
              {showHomeScreen && !showSection && !showInventory && (
                <button type="button" className="settings-button" inert={guiding} aria-label={text.settings} aria-haspopup="dialog" onClick={() => setShowSettings(true)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path
                      fillRule="evenodd"
                      d="M10.300 1.500H13.700L14.300 4.500 16.300 5.300 18.800 3.600 21.200 6 19.500 8.500 20.300 10.500 22.500 10.900V13.700L20.300 14.300 19.500 16.300 20.400 18.800 18 21.200 15.500 19.500 13.500 20.300 12.900 22.500H10.300L9.700 20.300 7.700 19.500 5.200 20.400 2.800 18 4.500 15.500 3.700 13.500 1.500 12.900V10.300L3.700 9.700 4.500 7.700 3.600 5.200 6 2.800 8.500 4.500 9.700 4ZM12 8A4 4 0 1 0 12 16 4 4 0 1 0 12 8Z"
                    />
                  </svg>
                </button>
              )}
              {showSettings && (
                <SettingsDialog
                  sound={sound}
                  language={language}
                  labels={text}
                  onChange={changeSound}
                  onEffectsSet={() => void pickSound.play()}
                  onClose={() => setShowSettings(false)}
                />
              )}
              {showHomeScreen && !showSection && (
                // The experience towards the next level, along the ledge of the cells under the steps.
                <div
                  className="home-xp"
                  role="meter"
                  aria-label={text.experience}
                  aria-valuemin={0}
                  aria-valuemax={XP_PER_LEVEL}
                  aria-valuenow={xpInLevel(progress.xp)}
                  aria-valuetext={`${xpInLevel(progress.xp)} / ${XP_PER_LEVEL} XP`}
                >
                  <span className="home-xp__track">
                    <span className="home-xp__bar" style={{ width: `${(100 * xpInLevel(progress.xp)) / XP_PER_LEVEL}%` }} />
                  </span>
                </div>
              )}
              {showHomeScreen && !showSection && (
                <nav className={`home-tabs${guiding ? ' home-tabs--guiding' : ''}`} aria-label={text.homeTabs} inert={showInventory}>
                  {HOME_TABS.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      className={`home-tab${guiding && tab === 'quests' ? ' home-tab--guided' : ''}`}
                      lang={language}
                      inert={guiding && tab !== 'quests'}
                      onClick={
                        tab === 'player'
                          ? () => setShowPlayerScreen(true)
                          : tab === 'quests'
                            ? openQuestLog
                            : tab === 'inventory'
                              ? () => moveInventory('wardrobe')
                              : undefined
                      }
                    >
                      {guiding && tab === 'quests' && <span className="home-tab__guide" aria-hidden="true" />}
                      <span className="home-tab__name">{text[`${tab}Tab`]}</span>
                      {tab === 'quests' && questNews && <span className="visually-hidden">, {text.questNews}</span>}
                    </button>
                  ))}
                </nav>
              )}
              {!showHomeScreen && (
                <h2 className={showGoalScreen ? 'character-heading goal-heading' : 'visually-hidden'} id="body-screen-title">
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
              )}
              <div className="body-stage" inert={guiding}>
                <CharacterPortrait3D
                  modelUrl={CHARACTER_MODEL_URLS[selectedGender]}
                  hairUrl={hairUrl(selectedGender, hairStyleId)}
                  framing="fullBody"
                  closeUp={showGoalScreen || showSection}
                  stepBack={showStatsScreen || showHomeScreen}
                  focus={showHomeScreen ? undefined : bodyPart}
                  resting={showHomeScreen && !showSection}
                  wardrobeOpen={showInventory}
                  inventoryView={showInventory ? inventoryView : 'wardrobe'}
                  questNews={questNews}
                  figureHidden={showQuestScreen}
                  worn={worn}
                  garments={GARMENTS[selectedGender]}
                  wares={wares}
                  nichesRef={nichesRef}
                  stoneRef={stoneRef}
                  legsRef={legsRef}
                  appearance={appearance}
                />
              </div>

              {showInventory && (
                <div ref={nichesRef} className="inventory" role="dialog" aria-modal="true" aria-label={inventoryView === 'shop' ? text.shop : showStorage ? text.storage : text.inventoryTab}>
                  {/* Always there, so that a screen reader notices when the words come. */}
                  <div className="bought" role="status">
                    {boughtId && (
                      <p className="quest-created bought__note" key={boughtId}>
                        <span className="button-flourish" aria-hidden="true">✦</span>
                        <strong className="quest-created__title" lang={language}>{text.bought[boughtId]}</strong>
                        <span className="button-flourish" aria-hidden="true">✦</span>
                      </p>
                    )}
                  </div>
                  {/* The coloured windows in the gables: the red arrow leads back, the blue one on. */}
                  {inventoryView === 'shop' ? (
                    <>
                      <button
                        type="button"
                        className="window-button window-button--back"
                        data-place="window-shop-back"
                        aria-label={text.back}
                        onClick={() => moveInventory('storage')}
                      />
                      <p className="home-gold shop-gold" aria-label={`${text.gold}: ${progress.gold}`}>
                        <Coin />
                        <strong key={progress.gold} aria-hidden="true">{progress.gold}</strong>
                      </p>
                      {wares.map(({ id, price, isAffordable }, index) => (
                        <button
                          key={id}
                          type="button"
                          className={`niche ware ware--${isAffordable ? 'enough' : 'short'}`}
                          data-place={`cell-${index}`}
                          aria-haspopup="dialog"
                          aria-label={`${text[id]}, ${text.price}: ${price}, ${isAffordable ? text.canAfford : text.tooDear}`}
                          onClick={() => setWareId(id)}
                        >
                          <span className="ware__price" aria-hidden="true">
                            <Coin />
                            {price}
                          </span>
                        </button>
                      ))}
                      {shownWare && (
                        <BuyDialog
                          ware={shownWare}
                          gold={progress.gold}
                          language={language}
                          labels={text}
                          onBuy={() => buyWare(shownWare)}
                          onClose={() => setWareId(null)}
                        />
                      )}
                    </>
                  ) : showStorage ? (
                    <>
                      <button
                        type="button"
                        className="window-button window-button--back"
                        data-place="window-back"
                        aria-label={text.back}
                        onClick={() => moveInventory('wardrobe')}
                      />
                      <button
                        type="button"
                        className="window-button window-button--on"
                        data-place="window-shop"
                        aria-label={text.shop}
                        onClick={() => moveInventory('shop')}
                      />
                      {/* The wooden sign beside it leads there too; for the keyboard and screen readers one button is enough. */}
                      <button
                        type="button"
                        className="sign-button"
                        data-place="sign-shop"
                        tabIndex={-1}
                        aria-hidden="true"
                        onClick={() => moveInventory('shop')}
                      />
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="window-button window-button--back"
                        data-place="window-left"
                        aria-label={text.back}
                        onClick={() => moveInventory('closed')}
                      />
                      <button
                        type="button"
                        className="window-button window-button--on"
                        data-place="window-right"
                        aria-label={text.storage}
                        onClick={() => moveInventory('storage')}
                      />
                    </>
                  )}
                  {/* Things are put on from the second window and taken off in the first; an empty niche is no button. */}
                  {inventoryView !== 'shop' && GARMENTS[selectedGender].filter((garment) => owned.includes(garment) && worn.includes(garment) !== showStorage).map((garment, index) => (
                    <button
                      key={`${garment}-${showStorage}`}
                      type="button"
                      className="niche"
                      data-place={showStorage ? `cell-${index}` : garment}
                      aria-label={text[garment]}
                      aria-pressed={worn.includes(garment)}
                      onClick={() => pickGarment(garment)}
                    />
                  ))}
                </div>
              )}

              {showPlayerScreen && (
                <>
                  <PlayerPanel points={statPoints} progress={progress} language={language} labels={text} />
                  <BackButton label={text.back} onClick={() => setShowPlayerScreen(false)} />
                </>
              )}

              {showQuestScreen && (
                <QuestPanel
                  progress={progress}
                  language={language}
                  labels={text}
                  lesson={!questLessonDone}
                  onLessonDone={() => setQuestLessonDone(true)}
                  onCreate={(draft) => setProgress((now) => addQuest(now, draft))}
                  onStep={(id) => {
                    void pickSound.play()
                    setProgress((now) => completeStep(now, id))
                  }}
                  onSeeFinished={() => setProgress(seeFinished)}
                  onClose={() => setShowQuestScreen(false)}
                />
              )}

              {!showHomeScreen && (
                <>
                  {showStatsScreen ? (
                    <StatsPanel
                      points={statPoints}
                      language={language}
                      labels={text}
                      onChange={(stat, change) => setStatPoints((points) => changeStat(points, stat, change))}
                      onShare={() => setStatPoints(shareStatPoints)}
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
                    <BodyPanel
                      key="build"
                      sliders={BODY_SLIDERS.filter((slider) => slider.genders.includes(selectedGender))}
                      current={bodyPart}
                      values={bodySliders}
                      language={language}
                      labels={text}
                      onSelect={setBodyPart}
                      onChange={handleBodySliderChange}
                      onRandom={() => setBodySliders(randomBody())}
                      onReset={handleBodyReset}
                    />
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
                  {showGoalScreen ? (
                    <BackButton label={text.back} onClick={showStatsScreen ? handleStatsBack : handleGoalBack} />
                  ) : (
                    <>
                      <div ref={stoneRef} className="stone-back">
                        <BackButton label={text.back} onClick={() => setShowBodyScreen(false)} />
                      </div>
                      {/* Away while the camera is close to a part above the legs. */}
                      <div ref={legsRef} className="leg-length" inert={!SLIDERS_WITH_LEGS.includes(bodyPart)}>
                        <input
                          className="body-panel__slider"
                          type="range"
                          min={-1}
                          max={1}
                          step={0.02}
                          value={bodySliders.legs}
                          aria-label={text.legs}
                          aria-orientation="vertical"
                          onChange={(event) => handleBodySliderChange('legs', Number(event.target.value))}
                        />
                      </div>
                    </>
                  )}
                </>
              )}
            </form>
          ) : showLookScreen && selectedGender ? (
            <form className="character-form" onSubmit={handleLookSubmit}>
              {(lookStep === 'colours' || lookStep === 'face') && (
                <h2 className="visually-hidden" id="look-screen-title">
                  {showFaceScreen ? text.faceHeading : text.lookHeading}
                </h2>
              )}
              <div className="character-stage">
                <img className="character-stage__art" src={characterArtImage} alt="" aria-hidden="true" />
                <div className="look-portrait">
                  <span className="character-portrait">
                    <CharacterPortrait3D
                      modelUrl={CHARACTER_MODEL_URLS[selectedGender]}
                      hairUrl={hairUrl(selectedGender, hairStyleId)}
                      turnable={showHairScreen}
                      faceEditing={showFaceScreen}
                      appearance={appearance}
                    />
                    {showHairScreen && <span className="body-stage__hint" aria-hidden="true">{text.turnHint}</span>}
                  </span>
                  <span className="character-name" lang={language}>{text[selectedGender]}</span>
                </div>
                {showFaceScreen && (
                  <FaceScan
                    gender={selectedGender}
                    heritageId={heritageId}
                    labels={text}
                    onScan={(read) => setFaceSliders((values) => ({ ...values, ...read }))}
                  />
                )}
              </div>

              {showFaceScreen ? (
                <FacePanel
                  values={faceSliders}
                  labels={text}
                  onChange={(id, value) => setFaceSliders((values) => ({ ...values, [id]: value }))}
                  onRandom={() => setFaceSliders(randomFace())}
                  onReset={() => setFaceSliders({})}
                />
              ) : lookStep === 'type' ? (
                <MagicChoices
                  key="type"
                  title={text.heritage}
                  name="heritage"
                  options={HERITAGE_IDS.map((id) => ({ id, label: text[id] }))}
                  value={heritageId}
                  language={language}
                  resetLabel={text.resetChoice}
                  canReset={heritageId !== null}
                  onSelect={setHeritageId}
                  onReset={() => setHeritageId(null)}
                />
              ) : lookStep === 'hair' ? (
                <Fragment key="hair">
                  <MagicChoices
                    title={text.hairStyle}
                    name="hairStyle"
                    options={HAIR_STYLE_IDS[selectedGender].map((id) => ({ id, label: text.hairStyles[id] }))}
                    value={hairStyleId}
                    language={language}
                    resetLabel={text.resetChoice}
                    canReset={hairStyleId !== null || hairColorId !== null || browColorId !== null}
                    onSelect={setHairStyleId}
                    onReset={handleHairReset}
                  />
                  <ColorRow
                    title={text.hairColor}
                    name="hairColor"
                    colors={HAIR_COLORS.map(({ id, swatch }) => ({ id, swatch, label: text[id] }))}
                    value={hairColorId}
                    onSelect={setHairColorId}
                  />
                  <ColorRow
                    title={text.browColor}
                    name="browColor"
                    colors={HAIR_COLORS.map(({ id, swatch }) => ({ id, swatch, label: text[id] }))}
                    value={browColorId}
                    onSelect={setBrowColorId}
                  />
                </Fragment>
              ) : (
                <Fragment key="colours">
                  <ColorRow
                    title={text.skinTone}
                    name="skinTone"
                    colors={SKIN_TONES.map((tone, index) => ({
                      id: tone as string,
                      swatch: tone,
                      label: text.skinToneOption.replace('{number}', String(index + 1)),
                    }))}
                    value={skinTone}
                    onSelect={setSkinTone}
                    action={
                      <ResetButton
                        label={text.resetChoice}
                        disabled={skinTone === null && eyeColorId === null}
                        onClick={() => {
                          setSkinTone(null)
                          setEyeColorId(null)
                        }}
                      />
                    }
                  />
                  <ColorRow
                    title={text.eyeColor}
                    name="eyeColor"
                    colors={EYE_COLORS.map(({ id, swatch }) => ({ id, swatch, label: text[id] }))}
                    value={eyeColorId}
                    onSelect={setEyeColorId}
                  />
                </Fragment>
              )}

              <button type="submit" className="enter-button character-continue">
                <span className="button-flourish" aria-hidden="true">✦</span>
                <span>{text.continueJourney}</span>
                <span className="button-flourish" aria-hidden="true">✦</span>
              </button>
              <BackButton label={text.back} onClick={handleLookBack} />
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
                        onClick={(event) => {
                          handleGenderSelect(gender)
                          pulse(event.currentTarget)
                        }}
                      >
                        <span className="character-portrait">
                          <CharacterPortrait3D
                            modelUrl={CHARACTER_MODEL_URLS[gender]}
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
