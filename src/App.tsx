import { useState, type FormEvent } from 'react'
import cornerImage from '../img/corner.png'
import coupleImage from '../img/couple_1.jpeg'
import crestImage from '../img/logo_1.png'
import './App.css'

type Language = 'en' | 'uk'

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
    coupleAlt: 'Середньовічна пара із соколом',
    forgotNotConnected: 'Відновлення пароля з’явиться після підключення авторизації.',
    providerNotConnected: 'Вхід через сторонні сервіси буде підключено пізніше.',
  },
} satisfies Record<Language, Record<string, string>>

function Crest() {
  return <img className="crest" src={crestImage} alt="Asteria coat of arms" />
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
    showPrototypeMessage(text.journeyStarted.replace('{name}', name))
  }

  return (
    <main className="page-shell">
      <section
        className={`auth-card${showNameScreen ? ' auth-card--onboarding' : ''}`}
        aria-labelledby={showNameScreen ? 'name-screen-title' : 'brand-title'}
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

          {showNameScreen ? (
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

          {(!showNameScreen || notice) && (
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
