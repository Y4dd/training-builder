/** Previous, next and a jump list, for going through a list one entry at a time. */
export function WalkerNav({ noun, options, at, onGo }: {
  noun: string
  options: { id: string; text: string }[]
  at: number
  onGo: (at: number) => void
}) {
  return (
    <div className="walker-nav">
      {/* aria-disabled, not disabled: a button that goes disabled under the keyboard loses focus. */}
      <button type="button" className="button" aria-disabled={at === 0} onClick={() => at > 0 && onGo(at - 1)}>
        Previous {noun}
      </button>
      <button
        type="button"
        className="button"
        aria-disabled={at === options.length - 1}
        onClick={() => at < options.length - 1 && onGo(at + 1)}
      >
        Next {noun}
      </button>
      <label className="walker-jump">
        <span>Go to {noun}</span>
        <select value={options[at]!.id} onChange={(e) => onGo(options.findIndex((o) => o.id === e.target.value))}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
        </select>
      </label>
    </div>
  )
}
