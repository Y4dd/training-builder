import type { MouseEvent } from 'react'
import type { Review } from './model'

/** Someone's words at the end of a sentence, which may bring their own period. */
export const quoted = (text: string | null) => (text ? `“${text}”${/[.!?]$/.test(text) ? '' : '.'}` : '“(no text)”.')

/** What a source said when it was last reviewed, what it says now, and the button that settles it. */
export function ReviewNote({ review, subject, gone, shown, about, onDone }: {
  review: Review
  subject: string
  gone?: string
  /** What it says now is already above the note. */
  shown?: boolean
  about: string
  onDone: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <div className="review">
      <p>
        <strong>Needs review.</strong>{' '}
        {review.now === null
          ? gone
          : shown
            ? <>{subject} used to say {quoted(review.was)}</>
            : <>{subject} said {quoted(review.was)} It now says {quoted(review.now)}</>}
      </p>
      <button type="button" className="button" onClick={onDone}>
        {review.now === null ? 'Remove the link' : 'Still right'}
        <span className="visually-hidden"> for {about}</span>
      </button>
    </div>
  )
}
