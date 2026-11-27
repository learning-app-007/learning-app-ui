import './App.css'
import { useEffect, useState } from 'react'

const services = [
  'Content service',
  'Progress service',
  'Recommendations',
]

interface User {
  id: number
  name: string
  interests: string[]
  learning_goals: string[]
}

function App() {
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    fetch('/api/users/me')
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to fetch user')
        }
        return response.json()
      })
      .then(data => setUser(data))
      .catch(error => console.error(error))
  }, [])
  
  return (
    <main className="app-shell">
      <header className="topbar">
        <nav className="account-actions" aria-label="Account">
          <button className="button button-quiet" type="button">Log in</button>
          <button className="button button-primary" type="button">Create account</button>
        </nav>
        <p>{user ? user.name : 'Loading user...'}</p>
      </header>

      <section className="service-grid" aria-label="Service placeholders">
        {services.map((service) => (
          <article className="service-card" key={service}>
            <h1>{service}</h1>
            <div className="service-placeholder" aria-label={`${service} placeholder`} />
          </article>
        ))}
      </section>
    </main>
  )
}

export default App
