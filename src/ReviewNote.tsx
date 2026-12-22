import type { MouseEvent } from 'react'
import type { Review } from './model'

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
            ? <>{subject} used to say “{review.was || '(no text)'}”.</>
            : <>{subject} said “{review.was || '(no text)'}”. It now says “{review.now || '(no text)'}”.</>}
      </p>
      <button type="button" className="button" onClick={onDone}>
        {review.now === null ? 'Remove the link' : 'Still right'}
        <span className="visually-hidden"> for {about}</span>
      </button>
    </div>
  )
}
