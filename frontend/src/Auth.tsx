import { useState } from "react"
import {
  emailSuggestion,
  normalizeEmail,
  validEmail,
  validPassword,
} from "../../shared/email"
import { apiOrigin, call, type LiveUser } from "./api"

export function Auth({
  register,
  booking,
  enter,
}: {
  register: boolean
  booking: boolean
  enter: (token: string, user: LiveUser) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [email, setEmail] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const suggestion = emailSuggestion(email)
  const next = booking ? "?next=book" : ""

  return (
    <section className="auth-section" aria-labelledby="auth-title">
      <div className="wrap auth-layout">
        <aside className="auth-story">
          <div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
          <h2>
            A little practice.
            <br />A lot more <em>confidence.</em>
          </h2>
          <p>
            Your driving journey, all in one place. Book your next lesson,
            follow your progress, and get ready for the road ahead.
          </p>
          <div className="auth-art">
            <img
              src="/brand/lac.jpg"
              alt="L.A.C. Driving School training car on a vintage-style poster"
            />
            <span>GOOD DRIVING STARTS WITH YOU.</span>
          </div>
          <div className="auth-story-note">
            <span aria-hidden="true">✓</span> Patient instruction. Practical
            skills. Your pace.
          </div>
        </aside>

        <div className="auth-card">
          <div className="auth-card-heading">
            <span className="auth-kicker">L.A.C. ACCOUNT</span>
            <h1 id="auth-title">
              {register ? "Start your journey." : "Welcome back."}
            </h1>
            <p>
              {register
                ? "Create your student account and take the first step."
                : booking
                  ? "Sign in to choose a time and book your lesson."
                  : "Sign in to manage your lessons and keep moving forward."}
            </p>
          </div>

          <form
            className="auth-form"
            noValidate
            aria-busy={busy}
            onChange={() => setError("")}
            onSubmit={async (event) => {
              event.preventDefault()
              if (busy || !apiOrigin) return
              const form = event.currentTarget
              const values = new FormData(form)
              const address = normalizeEmail(email)
              const password = String(values.get("password") ?? "")
              const firstName = String(values.get("firstName") ?? "").trim()
              const lastName = String(values.get("lastName") ?? "").trim()
              if (register && (!firstName || !lastName)) {
                setError("Enter your first and last name.")
                form
                  .querySelector<HTMLInputElement>(
                    !firstName ? '[name="firstName"]' : '[name="lastName"]'
                  )
                  ?.focus()
                return
              }
              if (!validEmail(address)) {
                setError("Enter a valid email, such as name@example.com.")
                form.querySelector<HTMLInputElement>('[name="email"]')?.focus()
                return
              }
              if (register ? !validPassword(password) : !password) {
                setError(
                  register
                    ? "Use at least 12 characters and at most 72 bytes for the password."
                    : "Enter your password."
                )
                form
                  .querySelector<HTMLInputElement>('[name="password"]')
                  ?.focus()
                return
              }
              if (register && password !== values.get("confirmPassword")) {
                setError("Your passwords do not match.")
                form
                  .querySelector<HTMLInputElement>('[name="confirmPassword"]')
                  ?.focus()
                return
              }
              setBusy(true)
              setError("")
              try {
                const result = await call<{ token: string; user: LiveUser }>(
                  register ? "auth/register" : "auth/login",
                  "",
                  {
                    email: address,
                    password,
                    ...(register
                      ? {
                          firstName,
                          lastName,
                          phone: String(values.get("phone") ?? "").trim(),
                        }
                      : {}),
                  }
                )
                enter(result.token, result.user)
              } catch (error) {
                setError((error as Error).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            <fieldset disabled={busy || !apiOrigin}>
              <legend className="sr-only">
                {register ? "Student account details" : "Sign-in details"}
              </legend>
              {register && (
                <div className="auth-name-row">
                  <label>
                    First name
                    <input
                      name="firstName"
                      autoComplete="given-name"
                      required
                      maxLength={100}
                      placeholder="First name"
                    />
                  </label>
                  <label>
                    Last name
                    <input
                      name="lastName"
                      autoComplete="family-name"
                      required
                      maxLength={100}
                      placeholder="Last name"
                    />
                  </label>
                </div>
              )}
              <label>
                Email address
                <input
                  type="email"
                  name="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={254}
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-describedby={suggestion ? "email-suggestion" : undefined}
                />
              </label>
              {suggestion && (
                <p id="email-suggestion" className="auth-hint" role="status">
                  Did you mean{" "}
                  <button
                    type="button"
                    className="auth-text-button"
                    onClick={() => {
                      setEmail(suggestion)
                      setError("")
                    }}
                  >
                    {suggestion}
                  </button>
                  ? You can keep the address you entered.
                </p>
              )}
              {register && (
                <label>
                  <span>
                    Phone number{" "}
                    <span className="auth-optional">(optional)</span>
                  </span>
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    maxLength={50}
                    placeholder="604 555 0123"
                  />
                </label>
              )}
              <label htmlFor="auth-password">Password</label>
              <div className="auth-password">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={register ? 12 : undefined}
                  maxLength={72}
                  placeholder={
                    register ? "Create a password" : "Enter your password"
                  }
                  aria-describedby={register ? "password-hint" : undefined}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {register && (
                <>
                  <p id="password-hint" className="auth-hint">
                    Use at least 12 characters. A short phrase works well.
                  </p>
                  <label>
                    Confirm password
                    <input
                      type={showPassword ? "text" : "password"}
                      name="confirmPassword"
                      autoComplete="new-password"
                      required
                      maxLength={72}
                      placeholder="Enter your password again"
                    />
                  </label>
                </>
              )}
              {error && (
                <p role="alert" className="auth-error">
                  {error}
                </p>
              )}
              <button type="submit" className="primary auth-submit">
                {busy
                  ? register
                    ? "Creating your account…"
                    : "Signing in…"
                  : register
                    ? "Create student account"
                    : "Sign in"}
                {!busy && <span aria-hidden="true">↗</span>}
              </button>
            </fieldset>
            {!apiOrigin && (
              <p role="status" className="auth-error">
                School sign-in and registration are unavailable on this
                deployment.
              </p>
            )}
          </form>

          <p className="auth-switch">
            {register ? "Already have an account?" : "New to L.A.C.?"}{" "}
            <a href={(register ? "/login" : "/register") + next}>
              {register ? "Sign in" : "Create a student account"}
            </a>
          </p>
          <div className="auth-support">
            {register ? (
              <>
                Already taking lessons with us? Contact the school to connect an
                existing student record.
              </>
            ) : (
              <>Forgot your password? Contact the school to reset it.</>
            )}
            <a href="/hours#faq">
              Get help <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
