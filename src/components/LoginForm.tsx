import { useState, type FormEvent } from 'react'

interface LoginFormProps {
  onLogin: (identifier: string, password: string) => Promise<void>
}

export function LoginForm({ onLogin }: LoginFormProps) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(undefined)
    setSubmitting(true)
    try {
      await onLogin(identifier, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="login-form">
      <h1>Sign in to Bluesky</h1>
      <label>
        Handle or email
        <input
          type="text"
          autoComplete="username"
          placeholder="you.bsky.social"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
        />
      </label>
      <label>
        App password
        <input
          type="password"
          autoComplete="current-password"
          placeholder="xxxx-xxxx-xxxx-xxxx"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      <p className="hint">
        Use an{' '}
        <a href="https://bsky.app/settings/app-passwords" target="_blank" rel="noreferrer">
          app password
        </a>
        , not your main account password.
      </p>
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}
