import { useState, type FormEvent } from 'react'
import cornerImage from '../img/corner.png'
import coupleImage from '../img/couple_1.jpeg'
import crestImage from '../img/logo_1.png'
import './App.css'

type Language = 'en' | 'uk'
type Gender = 'woman' | 'man'

const translations = {
  en: {
    authorization: 'Authorization',
    identity: 'Name or email',
    identityPlaceholder: 'Your name or email',
    password: 'Password',
    passwordPlaceholder: 'Your password',
    remember: 'Remember me',
    forgot: 'Forgot your password?',
    enter: 'Enter',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    googleSignIn: 'Continue with Google',
    appleSignIn: 'Continue with Apple',
    musicToggle: 'Toggle background music',
    invalidCredentials: 'Incorrect local test credentials. Please try again.',
    enterYourName: 'Enter your name',
    startJourney: 'Start your journey',
    namePlaceholder: 'Your name',
    nameRequired: 'Please enter your name to continue.',
    journeyStarted: 'Welcome, {name}. Your journey begins!',
    characterHeading: 'Choose your character, {name}',
    characterPrompt: 'Select a character to confirm your choice.',
    woman: 'Woman',
    man: 'Man',
    standardWoman: 'Standard woman',
    standardMan: 'Standard man',
    defaultChoice: 'Default',
    characterSelected: '{gender} selected.',
    continueJourney: 'Continue',
    journeyStartedAs: 'Welcome, {name}. Your {gender} character is ready!',
    coupleAlt: 'A medieval couple with a falcon',
    forgotNotConnected: 'Password recovery will be available when authentication is connected.',
    providerNotConnected: 'Social sign-in will be connected later.',
  },
  uk: {
    authorization: 'Авторизація',
    identity: 'Ім’я або електронна пошта',
    identityPlaceholder: 'Ваше ім’я або електронна пошта',
    password: 'Пароль',
    passwordPlaceholder: 'Ваш пароль',
    remember: 'Запам’ятати мене',
    forgot: 'Забули пароль?',
    enter: 'Увійти',
    showPassword: 'Показати пароль',
    hidePassword: 'Сховати пароль',
    googleSignIn: 'Продовжити через Google',
    appleSignIn: 'Продовжити через Apple',
    musicToggle: 'Перемкнути фонову музику',
    invalidCredentials: 'Невірні тестові облікові дані. Спробуйте ще раз.',
    enterYourName: 'Введіть своє ім’я',
    startJourney: 'Розпочати подорож',
    namePlaceholder: 'Ваше ім’я',
    nameRequired: 'Введіть своє ім’я, щоб продовжити.',
    journeyStarted: 'Вітаємо, {name}! Твоя подорож починається.',
    characterHeading: 'Обери персонажа, {name}',
    characterPrompt: 'Обери персонажа, щоб підтвердити свій вибір.',
    woman: 'Жінка',
    man: 'Чоловік',
    standardWoman: 'Звичайна жінка',
    standardMan: 'Звичайний чоловік',
    defaultChoice: 'За замовчуванням',
    characterSelected: 'Обрано: {gender}.',
    continueJourney: 'Продовжити',
    journeyStartedAs: 'Вітаємо, {name}! Персонаж — {gender} — готовий до пригод.',
    coupleAlt: 'Середньовічна пара із соколом',
    forgotNotConnected: 'Відновлення пароля з’явиться після підключення авторизації.',
    providerNotConnected: 'Вхід через сторонні сервіси буде підключено пізніше.',
  },
} satisfies Record<Language, Record<string, string>>

function Crest() {
  return <img className="crest" src={crestImage} alt="Asteria coat of arms" />
}

function CharacterPortrait({ gender }: { gender: Gender }) {
  const isWoman = gender === 'woman'

  return (
    <svg
      className={`character-portrait__art character-portrait__art--${gender}`}
      viewBox="0 0 200 220"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="200" height="220" fill="#ead9b9" />
      <circle cx="100" cy="94" r="77" fill="#f5e9d0" />
      <path
        className="character-portrait__garment"
        d="M27 220c5-48 27-69 57-77l16 16 16-16c30 8 52 29 57 77Z"
      />
      <path d="M84 135h32v29H84z" fill="#d79c75" />
      {isWoman && (
        <path
          d="M63 91c-9-35 5-64 37-68 33-4 49 18 42 57l-4 75-20 27-4-48H83l-4 48-20-26Z"
          fill="#704126"
        />
      )}
      <path d="M63 91c0-27 14-45 37-45s37 18 37 45v34c0 27-16 45-37 45s-37-18-37-45Z" fill="#e5b18a" />
      {!isWoman && (
        <path d="M64 91c-2-29 12-48 36-49 25-1 39 18 36 49l-12-17-12 5-15-9-18 12Z" fill="#5a3825" />
      )}
      {isWoman && (
        <path d="M62 88c2-29 17-44 39-44s36 16 38 43l-14-12-10 5-17-12-17 13Z" fill="#704126" />
      )}
      <path d="M80 105h7m26 0h7" fill="none" stroke="#573a2b" strokeLinecap="round" strokeWidth="3" />
      <path d="M97 115l-3 10h8" fill="none" stroke="#b97859" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <path d="M91 133c5 4 13 4 18 0" fill="none" stroke="#8e4f43" strokeLinecap="round" strokeWidth="2" />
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
  const [showNameScreen, setShowNameScreen] = useState(false)
  const [showCharacterScreen, setShowCharacterScreen] = useState(false)
  const [selectedGender, setSelectedGender] = useState<Gender>('woman')
  const [genderConfirmed, setGenderConfirmed] = useState(false)
  const [playerName, setPlayerName] = useState('')
  const [notice, setNotice] = useState('')
  const text = translations.en

  function showPrototypeMessage(message: string) {
    setNotice(message)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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

  function handleNameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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
    setSelectedGender(gender)
    setGenderConfirmed(true)
    setNotice(text.characterSelected.replace('{gender}', text[gender]))
  }

  function handleCharacterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!genderConfirmed) {
      showPrototypeMessage(text.characterPrompt)
      return
    }

    showPrototypeMessage(
      text.journeyStartedAs
        .replace('{name}', playerName)
        .replace('{gender}', text[selectedGender].toLowerCase()),
    )
  }

  return (
    <main className="page-shell">
      <section
        className={`auth-card${showNameScreen ? ' auth-card--onboarding' : ''}${showCharacterScreen ? ' auth-card--character-creation' : ''}`}
        aria-labelledby={showCharacterScreen ? 'character-screen-title' : showNameScreen ? 'name-screen-title' : 'brand-title'}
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
                <p className="page-title">{text.authorization}</p>
              </div>
            </header>
          )}

          {showCharacterScreen ? (
            <form className="character-form" onSubmit={handleCharacterSubmit}>
              <h2 className="character-heading" id="character-screen-title">
                {text.characterHeading.replace('{name}', playerName)}
              </h2>
              <div className="character-options" role="radiogroup" aria-labelledby="character-screen-title">
                {(['woman', 'man'] as const).map((gender) => {
                  const isSelected = selectedGender === gender
                  const characterName = gender === 'woman' ? text.standardWoman : text.standardMan

                  return (
                    <button
                      key={gender}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={`character-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => handleGenderSelect(gender)}
                    >
                      {gender === 'woman' && (
                        <span className="character-default">{text.defaultChoice}</span>
                      )}
                      <span className="character-portrait">
                        <CharacterPortrait gender={gender} />
                      </span>
                      <span className="character-name">{characterName}</span>
                    </button>
                  )
                })}
              </div>
              {!genderConfirmed && <p className="character-prompt">{text.characterPrompt}</p>}
              <button type="submit" className="enter-button character-continue" disabled={!genderConfirmed}>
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
              <form className="auth-form" onSubmit={handleSubmit}>
                <div className="form-field">
                  <label htmlFor="identity">{text.identity}</label>
                  <input
                    autoComplete="username"
                    id="identity"
                    name="identity"
                    placeholder={text.identityPlaceholder}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="password">{text.password}</label>
                  <div className="password-input">
                    <input
                      autoComplete="current-password"
                      id="password"
                      name="password"
                      placeholder={text.passwordPlaceholder}
                      required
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
                </div>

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

                <button type="submit" className="enter-button">
                  <span className="button-flourish" aria-hidden="true">✦</span>
                  <span>{text.enter}</span>
                  <span className="button-flourish" aria-hidden="true">✦</span>
                </button>
              </form>

              <div className="divider" aria-hidden="true">
                <span className="divider-emblem" />
              </div>

              <div className="social-actions">
                <div className="social-sign-in">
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
                </div>
                <button
                  type="button"
                  className={`social-button social-button--music${musicEnabled ? '' : ' is-muted'}`}
                  aria-label={text.musicToggle}
                  aria-pressed={musicEnabled}
                  onClick={() => setMusicEnabled((enabled) => !enabled)}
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
