import './App.css'
import { useEffect, useState } from 'react'
import { Learning } from './Learning'

const pages = [
  { path: '/', label: 'Home' },
  { path: '/profile', label: 'Profile' },
  { path: '/explore', label: 'Explore' },
]

interface User {
  id: number
  name: string
  interests: string[]
  learning_goals: string[]
}

type ProfileRequest =
  | { status: 'loading' }
  | { status: 'ready'; user: User }
  | { status: 'error' }

function Profile({ request, retry }: { request: ProfileRequest; retry: () => void }) {
  return (
    <section aria-labelledby="profile-heading">
      <h1 className="page-heading" id="profile-heading">Profile</h1>

      {request.status === 'loading' && <p role="status">Loading profile…</p>}

      {request.status === 'error' && (
        <div>
          <p role="alert">Could not load your profile.</p>
          <button className="button button-primary" type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      {request.status === 'ready' && (
        <div className="profile-card">
          <h2>{request.user.name}</h2>
          <div className="profile-details">
            {[
              { label: 'Interests', items: request.user.interests, empty: 'No interests listed.' },
              { label: 'Learning goals', items: request.user.learning_goals, empty: 'No learning goals listed.' },
            ].map(({ label, items, empty }) => (
              <section key={label}>
                <h3>{label}</h3>
                {items.length > 0 ? (
                  <ul>
                    {items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                  </ul>
                ) : <p>{empty}</p>}
              </section>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function App() {
  const [profile, setProfile] = useState<ProfileRequest>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const lessonId = path.match(/^\/explore\/([a-z0-9-]+)$/)?.[1]
  const userId = profile.status === 'ready' ? profile.user.id : undefined
  const userUnavailable = profile.status === 'error'

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const response = await fetch('/api/users/me', { signal: controller.signal })
        if (!response.ok) {
          throw new Error('Failed to fetch user')
        }
        const user: User = await response.json()
        if (!controller.signal.aborted) {
          setProfile({ status: 'ready', user })
        }
      } catch {
        if (!controller.signal.aborted) {
          setProfile({ status: 'error' })
        }
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [attempt])

  function retryProfile() {
    setProfile({ status: 'loading' })
    setAttempt(attempt => attempt + 1)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <nav className="page-navigation" aria-label="Main navigation">
          {pages.map(page => (
            <a
              key={page.path}
              className="button button-quiet"
              href={page.path}
              aria-current={page.path === path ? 'page' : page.path === '/explore' && lessonId ? 'location' : undefined}
            >
              {page.label}
            </a>
          ))}
        </nav>
        <nav className="account-actions" aria-label="Account">
          <button className="button button-quiet" type="button">Log in</button>
          <button className="button button-primary" type="button">Create account</button>
        </nav>
        {profile.status === 'ready' && <p>{profile.user.name}</p>}
        {path !== '/profile' && profile.status === 'loading' && <p>Loading user...</p>}
      </header>

      {path === '/' ? (
        <Learning page="home" userId={userId} userUnavailable={userUnavailable} />
      ) : path === '/profile' ? (
        <Profile request={profile} retry={retryProfile} />
      ) : path === '/explore' || lessonId ? (
        <Learning page="explore" lessonId={lessonId} userId={userId} userUnavailable={userUnavailable} />
      ) : (
        <h1 className="page-heading">Page not found</h1>
      )}
    </main>
  )
}

export default App
