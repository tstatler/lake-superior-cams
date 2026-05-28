import { useSession } from './hooks/useSession'
import { LoginForm } from './components/LoginForm'
import { Timeline } from './components/Timeline'
import './App.css'

export default function App() {
  const { status, handle, login, logout } = useSession()

  if (status === 'loading') {
    return <p className="status">Restoring session…</p>
  }

  if (status === 'unauthenticated') {
    return (
      <main className="app">
        <LoginForm onLogin={login} />
      </main>
    )
  }

  return (
    <main className="app">
      <header className="app-header">
        <h1>Home</h1>
        <div className="account">
          <span>@{handle}</span>
          <button onClick={logout}>Sign out</button>
        </div>
      </header>
      <Timeline />
    </main>
  )
}
