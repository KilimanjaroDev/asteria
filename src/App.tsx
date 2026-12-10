import { useEffect, useState, type FormEvent } from 'react'
import './App.css'

type Language = 'en' | 'uk'

const translations = {
  en: {
    welcome: 'Welcome to',
    authorization: 'Authorization',
    identity: 'Name or email',
    identityPlaceholder: 'Your name or email',
    password: 'Password',
    passwordPlaceholder: 'Your password',
    remember: 'Remember me',
    forgot: 'Forgot your password?',
    enter: 'Enter',
    or: 'or',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    googleSignIn: 'Continue with Google',
    appleSignIn: 'Continue with Apple',
    forgotNotConnected: 'Password recovery will be available when authentication is connected.',
    authNotConnected: 'Sign-in is not connected yet. This is a visual prototype.',
    providerNotConnected: 'Social sign-in will be connected later.',
  },
  uk: {
    welcome: 'Ласкаво просимо до',
    authorization: 'Авторизація',
    identity: 'Ім’я або електронна пошта',
    identityPlaceholder: 'Ваше ім’я або електронна пошта',
    password: 'Пароль',
    passwordPlaceholder: 'Ваш пароль',
    remember: 'Запам’ятати мене',
    forgot: 'Забули пароль?',
    enter: 'Увійти',
    or: 'або',
    showPassword: 'Показати пароль',
    hidePassword: 'Сховати пароль',
    googleSignIn: 'Продовжити через Google',
    appleSignIn: 'Продовжити через Apple',
    forgotNotConnected: 'Відновлення пароля з’явиться після підключення авторизації.',
    authNotConnected: 'Вхід ще не підключено. Це візуальний прототип.',
    providerNotConnected: 'Вхід через сторонні сервіси буде підключено пізніше.',
  },
} satisfies Record<Language, Record<string, string>>

function Crest() {
  return (
    <svg
      className="crest"
      viewBox="0 0 56 64"
      role="img"
      aria-label="Asteria crest"
    >
      <path
        className="crest-wreath"
        d="M8 16c-7 5-7 14 2 21M48 16c7 5 7 14-2 21M8 25l-5-5m8 12-7 1m44-13 5-5m-8 12 7 1"
      />
      <path className="crest-shield" d="M28 3 48 10v19c0 14-9 24-20 31C17 53 8 43 8 29V10z" />
      <path className="crest-shield-inner" d="M28 9 42 14v15c0 10-6 18-14 24-8-6-14-14-14-24V14z" />
      <path
        className="crest-star"
        d="m28 16 3.2 8.1 8.7.5-6.7 5.6 2.2 8.4-7.4-4.7-7.4 4.7 2.2-8.4-6.7-5.6 8.7-.5z"
      />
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
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.8 12.8c0-2 1.6-3 1.7-3.1a4 4 0 0 0-3.2-1.7c-1.4-.1-2.7.9-3.4.9s-1.7-.9-2.9-.9a4.3 4.3 0 0 0-3.6 2.2c-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7s1.7.7 2.8.7 1.8-1 2.5-2a9 9 0 0 0 1.1-2.3 3.6 3.6 0 0 1-1.4-3.7ZM14.6 6.6a3.8 3.8 0 0 0 .9-2.8 4 4 0 0 0-2.6 1.3 3.5 3.5 0 0 0-.9 2.7 3.4 3.4 0 0 0 2.6-1.2Z" />
    </svg>
  )
}

function App() {
  const [language, setLanguage] = useState<Language>('en')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [notice, setNotice] = useState('')
  const text = translations[language]

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  function showPrototypeMessage(message: string) {
    setNotice(message)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    showPrototypeMessage(text.authNotConnected)
  }

  return (
    <main className="page-shell">
      <section className="auth-card" aria-labelledby="brand-title">
        <div className="corner corner--top-left" aria-hidden="true" />
        <div className="corner corner--top-right" aria-hidden="true" />
        <div className="corner corner--bottom-left" aria-hidden="true" />
        <div className="corner corner--bottom-right" aria-hidden="true" />

        <nav className="language-switch" aria-label="Language">
          <button
            type="button"
            className={language === 'en' ? 'is-selected' : ''}
            aria-pressed={language === 'en'}
            onClick={() => setLanguage('en')}
          >
            EN
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className={language === 'uk' ? 'is-selected' : ''}
            aria-pressed={language === 'uk'}
            onClick={() => setLanguage('uk')}
          >
            УКР
          </button>
        </nav>

        <div className="auth-content">
          <header className="brand">
            <div className="brand-ornament" aria-hidden="true">
              <span />
              <Crest />
              <span />
            </div>
            <p className="welcome">{text.welcome}</p>
            <h1 id="brand-title">Asteria</h1>
            <p className="page-title">{text.authorization}</p>
          </header>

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
            <span />
            <i>{text.or}</i>
            <span />
          </div>

          <div className="social-sign-in" aria-label={text.or}>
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

          <p className="prototype-notice" role="status" aria-live="polite">
            {notice}
          </p>
        </div>
      </section>
    </main>
  )
}

export default App
