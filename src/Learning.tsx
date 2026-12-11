import { useEffect, useState } from 'react'
import { LessonForm } from './LessonForm'
/*
 * Home uses the Content API catalog to show progress and the next unfinished lesson.
 * Explore uses the same catalog for filtering. Opening a lesson fetches its full details.
 * Completion is stored by lesson slug in this browser, independently of the catalog.
 */

interface LessonSummary {
  slug: string
  title: string
  url: string | null
  tags: string[]
}

interface Lesson extends LessonSummary {
  explanation: string | null
}

type ContentRequest =
  | { status: 'loading' | 'error' | 'missing' }
  | { status: 'catalog'; lessons: LessonSummary[] }
  | { status: 'lesson'; lesson: Lesson }

const lessonsUrl = '/api/content/lessons'
const progressKey = 'learning-app.completed-lessons'

function readProgress(): string[] {
  // Start with an empty list if stored progress is unreadable or has the wrong format.
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(progressKey) ?? '[]')
    return Array.isArray(stored) ? stored.filter(slug => typeof slug === 'string') : []
  } catch {
    return []
  }
}

export function Learning({ page, slug }: { page: 'home' | 'explore'; slug?: string }) {
  const [request, setRequest] = useState<ContentRequest>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [completed, setCompleted] = useState(readProgress)
  const [storageError, setStorageError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function loadContent() {
      // Fetch the full lesson only on its detail page.
      try {
        const url = slug ? `${lessonsUrl}/${encodeURIComponent(slug)}` : lessonsUrl
        const response = await fetch(url, { signal: controller.signal })
        if (slug && response.status === 404) {
          setRequest({ status: 'missing' })
          return
        }
        if (!response.ok) throw new Error('Failed to fetch lessons')

        const data = await response.json()
        if (!controller.signal.aborted) {
          setRequest(slug ? { status: 'lesson', lesson: data } : { status: 'catalog', lessons: data })
        }
      } catch {
        if (!controller.signal.aborted) setRequest({ status: 'error' })
      }
    }

    void loadContent()
    return () => controller.abort()
  }, [slug, attempt])

  useEffect(() => {
    const refreshProgress = () => setCompleted(readProgress())
    window.addEventListener('pageshow', refreshProgress)
    window.addEventListener('storage', refreshProgress)
    return () => {
      window.removeEventListener('pageshow', refreshProgress)
      window.removeEventListener('storage', refreshProgress)
    }
  }, [])

  function completeLesson(lessonSlug: string) {
    // Include any completions already saved by another tab.
    const updated = [...new Set([...readProgress(), lessonSlug])]
    try {
      localStorage.setItem(progressKey, JSON.stringify(updated))
      setCompleted(updated)
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  if (request.status === 'lesson') {
    const { lesson } = request
    return (
      <article className="learning-page">
        <a href="/explore">Back to Explore</a>
        <h1 className="page-heading">{lesson.title}</h1>
        {lesson.explanation && <p className="lesson-explanation">{lesson.explanation}</p>}
        {lesson.url && <p><a href={lesson.url} target="_blank" rel="noopener noreferrer">Open resource</a></p>}
        {completed.includes(lesson.slug) ? (
          <p role="status">Lesson completed</p>
        ) : (
          <button className="button button-primary" type="button" onClick={() => completeLesson(lesson.slug)}>
            Mark as complete
          </button>
        )}
        {storageError && <p role="alert">Could not save your progress in this browser.</p>}
      </article>
    )
  }

  const isHome = page === 'home'
  const heading = isHome ? 'Your learning' : slug ? 'Lesson' : 'Explore'

  return (
    <section className="learning-page">
      <h1 className="page-heading">{heading}</h1>
      {request.status === 'loading' && <p role="status">Loading lessons…</p>}
      {request.status === 'missing' && <p role="alert">Lesson not found.</p>}
      {request.status === 'error' && (
        <>
          <p role="alert">Could not load lessons.</p>
          <button className="button button-primary" type="button" onClick={() => {
            setRequest({ status: 'loading' })
            setAttempt(attempt => attempt + 1)
          }}>Try again</button>
        </>
      )}
      {request.status === 'catalog' && (isHome ? (
        <LearningProgress lessons={request.lessons} completed={completed} />
      ) : (
        <LessonCatalog lessons={request.lessons} completed={completed} />
      ))}
      {slug && <p><a href="/explore">Back to Explore</a></p>}
    </section>
  )
}

function LearningProgress({ lessons, completed }: { lessons: LessonSummary[]; completed: string[] }) {
  const remaining = lessons.filter(lesson => !completed.includes(lesson.slug))
  const count = lessons.length - remaining.length
  const next = remaining[0]

  return (
    <div className="learning-card">
      <p>{lessons.length ? `${count} of ${lessons.length} lessons completed` : 'No lessons available yet.'}</p>
      {count > 0 && next && (
        <a className="button button-primary learning-action" href={`/explore/${next.slug}`}>Continue learning</a>
      )}
      <a href="/explore">{count === 0 && next ? 'Find your first lesson' : 'Explore lessons'}</a>
      <p className="learning-note">Progress is saved in this browser.</p>
    </div>
  )
}

function LessonCatalog({ lessons, completed }: { lessons: LessonSummary[]; completed: string[] }) {
  // Use tags from the loaded catalog to populate the filter and the form suggestions.
  const [tag, setTag] = useState('')
  const tags = [...new Set(lessons.flatMap(lesson => lesson.tags))].sort()
  const visible = tag ? lessons.filter(lesson => lesson.tags.includes(tag)) : lessons

  return (
    <>
      <LessonForm action={lessonsUrl} tags={tags} />
      {tags.length > 0 && (
        <p><label>Filter by tag{' '}
          <select value={tag} onChange={event => setTag(event.target.value)}>
            <option value="">All</option>
            {tags.map(tag => <option value={tag} key={tag}>#{tag}</option>)}
          </select>
        </label></p>
      )}
      {visible.length === 0 && <p>No lessons available yet.</p>}
      <ul className="lesson-list">
        {visible.map(lesson => (
          <li className="learning-card" key={lesson.slug}>
            <h2><a href={`/explore/${lesson.slug}`}>{lesson.title}</a></h2>
            {lesson.url && <p className="learning-note">{new URL(lesson.url).hostname}</p>}
            {lesson.tags.length > 0 && <p className="learning-note">{lesson.tags.map(tag => `#${tag}`).join(' ')}</p>}
            {completed.includes(lesson.slug) && <p className="learning-note">Completed</p>}
          </li>
        ))}
      </ul>
    </>
  )
}
