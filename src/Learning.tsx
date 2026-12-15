import { useEffect, useState } from 'react'
import { LessonForm } from './LessonForm'
/*
 * Home shows progress and the recommendation produced from the latest completion.
 * Explore uses the same catalog for filtering. Opening a lesson fetches its full details.
 * Progress stores completions for the current user by lesson ID.
 */

interface LessonSummary {
  id: string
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

interface Completion {
  lesson_id: string
}

interface Recommendation {
  lesson_id: string
  based_on_lesson_id: string
  reason: string
}

const lessonsUrl = '/api/content/lessons'
const progressUrl = '/api/progress/completions'

export function Learning({ page, lessonId, userId, userUnavailable }: {
  page: 'home' | 'explore'
  lessonId?: string
  userId?: number
  userUnavailable: boolean
}) {
  const [request, setRequest] = useState<ContentRequest>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [completed, setCompleted] = useState<string[] | null>(null)
  const [progressError, setProgressError] = useState(false)
  const [progressAttempt, setProgressAttempt] = useState(0)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'pending' | 'error'>('idle')

  function retryProgress() {
    setCompleted(null)
    setProgressError(false)
    setProgressAttempt(attempt => attempt + 1)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadContent() {
      // Fetch the full lesson only on its detail page.
      try {
        const url = lessonId ? `${lessonsUrl}/${encodeURIComponent(lessonId)}` : lessonsUrl
        const response = await fetch(url, { signal: controller.signal })
        if (lessonId && response.status === 404) {
          setRequest({ status: 'missing' })
          return
        }
        if (!response.ok) throw new Error('Failed to fetch lessons')

        if (lessonId) {
          const lesson: Lesson = await response.json()
          if (!controller.signal.aborted) setRequest({ status: 'lesson', lesson })
        } else {
          const lessons: LessonSummary[] = await response.json()
          if (!controller.signal.aborted) setRequest({ status: 'catalog', lessons })
        }
      } catch {
        if (!controller.signal.aborted) setRequest({ status: 'error' })
      }
    }

    void loadContent()
    return () => controller.abort()
  }, [lessonId, attempt])

  useEffect(() => {
    if (userId === undefined) return
    const controller = new AbortController()

    async function loadProgress() {
      try {
        const response = await fetch(`${progressUrl}?user_id=${userId}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Failed to fetch progress')
        const completions: Completion[] = await response.json()
        if (!controller.signal.aborted) setCompleted(completions.map(item => item.lesson_id))
      } catch {
        if (!controller.signal.aborted) setProgressError(true)
      }
    }

    // Refresh when Back restores this page from the browser cache.
    const refreshProgress = (event: PageTransitionEvent) => {
      if (event.persisted) retryProgress()
    }
    void loadProgress()
    window.addEventListener('pageshow', refreshProgress)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', refreshProgress)
    }
  }, [userId, progressAttempt])

  async function completeLesson(id: string) {
    if (userId === undefined || saveStatus === 'saving') return
    setSaveStatus('saving')
    try {
      const response = await fetch(progressUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, lesson_id: id }),
      })
      if (response.status === 503) {
        setSaveStatus('pending')
        return
      }
      if (!response.ok) throw new Error('Failed to save progress')
      const completion: Completion = await response.json()
      setCompleted(current => [...new Set([...(current ?? []), completion.lesson_id])])
      setSaveStatus('idle')
    } catch {
      setSaveStatus('error')
    }
  }

  const progressMessage = userUnavailable ? (
    <p role="alert">Could not load your profile. <a href="/profile">Open Profile</a> to try again.</p>
  ) : progressError ? (
    <>
      <p role="alert">Could not load your progress.</p>
      <button className="button button-quiet" type="button" onClick={retryProgress}>Retry progress</button>
    </>
  ) : completed === null ? <p role="status">Loading progress…</p> : null

  if (request.status === 'lesson') {
    const { lesson } = request
    const showCompletion = completed?.includes(lesson.id) && saveStatus === 'idle'
    return (
      <article className="learning-page">
        <a href="/explore">Back to Explore</a>
        <h1 className="page-heading">{lesson.title}</h1>
        {lesson.explanation && <p className="lesson-explanation">{lesson.explanation}</p>}
        {lesson.url && <p><a href={lesson.url} target="_blank" rel="noopener noreferrer">Open resource</a></p>}
        {progressMessage}
        {showCompletion && (
          <p role="status">Lesson completed</p>
        )}
        {completed !== null && !showCompletion && (
          <button className="button button-primary" type="button" disabled={saveStatus === 'saving'} onClick={() => completeLesson(lesson.id)}>
            {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'pending' ? 'Retry publication' : 'Mark as complete'}
          </button>
        )}
        {saveStatus === 'pending' && <p role="alert">Completion saved. Retry to publish the event.</p>}
        {saveStatus === 'error' && <p role="alert">Could not save your progress. Try again.</p>}
      </article>
    )
  }

  const isHome = page === 'home'
  const heading = isHome ? 'Your learning' : lessonId ? 'Lesson' : 'Explore'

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
      {request.status === 'catalog' && (
        <>
          {progressMessage}
          {isHome ? (
            completed === null ? <p><a href="/explore">Explore lessons</a></p>
              : <LearningProgress key={userId} lessons={request.lessons} completed={completed} userId={userId} />
          ) : <LessonCatalog lessons={request.lessons} completed={completed ?? []} />}
        </>
      )}
      {lessonId && <p><a href="/explore">Back to Explore</a></p>}
    </section>
  )
}

function LearningProgress({ lessons, completed, userId }: {
  lessons: LessonSummary[]
  completed: string[]
  userId?: number
}) {
  const [recommendation, setRecommendation] = useState<Recommendation | null>(null)
  const latestLessonId = completed[0]
  const count = lessons.filter(lesson => completed.includes(lesson.id)).length

  useEffect(() => {
    if (userId === undefined || !latestLessonId) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0

    async function loadRecommendation() {
      attempts += 1
      try {
        const response = await fetch(`/api/recommendations?user_id=${userId}`, { signal: controller.signal })
        if (response.status === 200) {
          const result: Recommendation = await response.json()
          if (!controller.signal.aborted && result.based_on_lesson_id === latestLessonId) {
            setRecommendation(result)
            return
          }
        }
      } catch {
        // The recommendation can arrive after Home has loaded.
      }
      if (!controller.signal.aborted && attempts < 15) timer = setTimeout(loadRecommendation, 1000)
    }

    void loadRecommendation()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [latestLessonId, userId])

  const next = recommendation?.based_on_lesson_id === latestLessonId && recommendation
    ? lessons.find(lesson => lesson.id === recommendation.lesson_id && !completed.includes(lesson.id))
    : undefined

  return (
    <div className="learning-card">
      <p>{lessons.length ? `${count} of ${lessons.length} lessons completed` : 'No lessons available yet.'}</p>
      {next && (
        <div>
          <p>Next lesson picked from last completion</p>
          <a className="button button-primary learning-action" href={`/explore/${next.id}`}>{next.title}</a>
          <p className="learning-note">{recommendation?.reason}</p>
        </div>
      )}
      <a href="/explore">{count === 0 && lessons.length > 0 ? 'Find your first lesson' : 'Explore lessons'}</a>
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
          <li className="learning-card" key={lesson.id}>
            <h2><a href={`/explore/${lesson.id}`}>{lesson.title}</a></h2>
            {lesson.url && <p className="learning-note">{new URL(lesson.url).hostname}</p>}
            {lesson.tags.length > 0 && <p className="learning-note">{lesson.tags.map(tag => `#${tag}`).join(' ')}</p>}
            {completed.includes(lesson.id) && <p className="learning-note">Completed</p>}
          </li>
        ))}
      </ul>
    </>
  )
}
