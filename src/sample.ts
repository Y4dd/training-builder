// An invented project for demos and tests. It uses nobody's coursework.
import { addItem, addKsa, blankProject, newItem, setValue, type KsaType, type Project } from './model'

type Line = [text: string, options?: { decision?: boolean; ksas?: [KsaType, string][]; lines?: Line[] }]

const LINES: Line[] = [
  ['Gather supplies', {
    ksas: [['K', 'tool and supply names']],
    lines: [
      ['Measure the width of the current pot', { ksas: [['A', 'read a tape measure']] }],
      ['Get a new pot about 5 cm wider, with a drainage hole'],
      ['Get fresh potting mix, a trowel and a watering can'],
      ['Cover the table with newspaper'],
    ],
  }],
  ['Remove the plant', {
    lines: [
      ['Tip the pot on its side with one hand over the soil'],
      ['Does the plant slide out?', {
        decision: true,
        ksas: [['A', 'judge resistance by feel']],
        lines: [['If yes, lift it out by the root ball'], ['If no, run the trowel around the inside edge and tip again']],
      }],
    ],
  }],
  ['Check the roots', {
    ksas: [['K', 'signs of root rot']],
    lines: [
      ['Are any roots brown and soft?', {
        decision: true,
        lines: [['If yes, trim them back to firm root', { ksas: [['A', 'use scissors safely']] }], ['If no, go to the next task']],
      }],
      ['Loosen circling roots with your fingers'],
    ],
  }],
  ['Repot the plant', {
    lines: [
      ['Fill the new pot one third full of potting mix', { ksas: [['A', 'estimate fullness']] }],
      ['Set the plant so its base sits 2 cm below the rim'],
      ['Fill around the roots and press lightly', { ksas: [['A', 'judge resistance by feel']] }],
    ],
  }],
  ['Water the plant', { lines: [['Water slowly until it runs from the drainage hole'], ['Empty the saucer']] }],
]

export function sampleProject(packId: string): Project {
  let p: Project = { ...blankProject(packId), name: 'Sample: repot a houseplant' }
  const performance = p.items[0]!.id
  const values = {
    job: 'Indoor gardener',
    text: 'Repot a houseplant',
    trigger: 'Roots show at the drainage hole or circle the surface of the soil',
    end: 'The plant stands upright in a larger pot, watered and drained',
  }
  for (const [field, value] of Object.entries(values)) p = setValue(p, performance, field, value)

  const add = ([text, { decision, ksas = [], lines = [] } = {}]: Line, parent?: string) => {
    const item = newItem(!parent ? 'task' : decision ? 'decision' : 'step', { text }, parent)
    p = addItem(p, item)
    for (const [type, ksa] of ksas) p = addKsa(p, item.id, type, ksa)
    for (const line of lines) add(line, item.id)
  }
  for (const line of LINES) add(line)
  return p
}
