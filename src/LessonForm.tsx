import { useState, type FormEvent } from 'react'
/*
 * Explore uses this form to create a lesson with a link, an explanation, or both.
 * The form checks the required fields, and the Content API validates and saves the lesson.
 * After saving, the form uses the slug returned by the API to open the new lesson.
 */

export function LessonForm({ action, tags }: { action: string; tags: string[] }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Check that the form has enough content before sending it to the API.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const url = String(form.get('url')).trim()
    const explanation = String(form.get('explanation')).trim()
    if (!title || !(url || explanation)) {
      setError('Enter a title and provide a link or an explanation.')
      return
    }

    setError('')
    setSaving(true)
    try {
      const response = await fetch(action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, url: url || null, explanation: explanation || null,
          tags: String(form.get('tags')).split(','),
        }),
      })
      if (!response.ok) {
        setError(response.status === 422 ? 'Check the title and use an HTTP or HTTPS link.' : 'Could not save your lesson. Try again.')
        return
      }
      const { slug }: { slug: string } = await response.json()
      window.location.assign(`/explore/${slug}`)
    } catch {
      setError('Could not save your lesson. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <details className="learning-card lesson-form">
      <summary>Add a lesson</summary>
      <form onSubmit={submit}>
        <p>Provide a link, an explanation, or both.</p>
        <label>Title <input name="title" required /></label>
        <label>Link <input name="url" type="url" placeholder="https://" /></label>
        <label>Explanation <textarea name="explanation" rows={4} /></label>
        <label>Tags, separated by commas <input name="tags" list="lesson-tags" /></label>
        <datalist id="lesson-tags">
          {tags.map(tag => <option value={tag} key={tag} />)}
        </datalist>
        {error && <p role="alert">{error}</p>}
        <button className="button button-primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save lesson'}
        </button>
      </form>
    </details>
  )
}
