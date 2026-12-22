import samplePack from '../packs/sample/pack.json'
import type { Pack } from './pack'

const privatePacks: Record<string, Pack> = __PRIVATE_PACKS__
  ? import.meta.glob<Pack>('../packs/private/*.json', { eager: true, import: 'default' })
  : {}

/** Private packs first: when one is there, it is the one to work in. */
export const packs: Pack[] = [...Object.values(privatePacks), samplePack as Pack]

/** Packs share step, section and field ids, so a project opens in any of them. */
export function packFor(id: string): Pack {
  return packs.find((p) => p.id === id) ?? packs[0]!
}
