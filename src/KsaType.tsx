import type { ReactNode } from 'react'
import { nameOf } from './hierarchy'
import { bareKsa, type Item } from './model'
import './ksa-type.css'

/** The letter of a KSA's type, in its color. */
export const Type = ({ type }: { type: string | undefined }) => <span className="ksa-type" data-type={type}>{type}</span>

/** Until a KSA is written there is nothing for its letter to stand beside. */
const written = (item: Item) => item.kind === 'ksa' && bareKsa(item.values.text ?? '') !== ''

/** The name of a task or KSA on a working screen, with a tile in place of the "K:" that `nameOf` starts with. */
export function TiledName({ item, children }: { item: Item; children?: ReactNode }) {
  if (!written(item)) return <span>{nameOf(item)}{children}</span>
  return (
    <span className="has-type">
      <Type type={item.values.type} /> <span>{nameOf(item).slice('K: '.length)}{children}</span>
    </span>
  )
}

/** Text that starts with an item's name, as the course writes it: only a KSA's "K:" is colored. `as` is for the drawing. */
export function LetteredName({ item, text = nameOf(item), as: Tag = 'span' }: { item: Item; text?: string; as?: 'span' | 'tspan' }) {
  if (!written(item)) return text
  return <><Tag className="letter" data-type={item.values.type}>{text.slice(0, 2)}</Tag>{text.slice(2)}</>
}
