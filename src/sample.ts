// An invented project for demos and tests. It uses nobody's coursework.
import { markLooked } from './progress'
import { decide, members, setNeedsFirst } from './hierarchy'
import { addItem, addKsa, blankProject, link, newItem, outline, setValue, single, type Entering, type KsaType, type Project } from './model'

type Line = [text: string, options?: { decision?: boolean; ksas?: [KsaType, string][]; lines?: Line[] }]

const LINES: Line[] = [
  ['Gather supplies', {
    ksas: [['K', 'tool and supply names'], ['K', 'centimeters']],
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
    ksas: [['K', 'signs of root rot'], ['K', 'parts of a plant']],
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

const LEARNERS: Record<string, string> = {
  targetPopulation: 'Adults who signed up for a free plant care evening at a library',
  ageRange: 'About 20 to 75, most of them over 40',
  education: 'From high school to graduate degrees, few in biology',
  demographics: 'Mostly renters in apartments, some with small balconies',
  hobbies: 'Cooking, reading, walking, some crafts',
  interests: 'Making a home feel cared for, saving money',
  rewards: 'Taking a healthy plant home, and praise for how it looks',
  reasons: 'A plant of theirs is struggling, or a friend brought them along',
  attitudes: 'Keen, though some worry they will kill the plant',
  biases: 'Some believe that more water is always better',
  priorTraining: 'Most have watered a plant, and few have repotted one',
  likelyKsas: 'Measuring and using scissors, which adults do at home all the time',
  tools: 'Scissors, a tape measure and a watering can, but not always a trowel',
  physical: 'Able to lift 2 kg. Some have stiff hands',
  reading: 'Comfortable with a newspaper article',
  avoid: 'Latin plant names, and jokes about killing plants',
  responsibilities: 'Jobs, children and pets, so an hour at a time at most',
}

/** What is learned first, then what needs it. */
const FIRST: [first: string, then: string][] = [
  ['centimeters', 'read a tape measure'],
  ['parts of a plant', 'signs of root rot'],
  ['Remove the plant', 'Repot the plant'],
]

const DECISIONS: Record<string, Entering> = {
  centimeters: 'yes', 'read a tape measure': 'yes', 'use scissors safely': 'yes', 'estimate fullness': 'yes', 'tool and supply names': 'partly',
}

export function sampleProject(packId: string): Project {
  let p: Project = { ...blankProject(packId), name: 'Sample: repot a houseplant' }
  const performance = single(p, 'performance')!.id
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

  const tpop = single(p, 'tpop')!.id
  for (const [field, value] of Object.entries(LEARNERS)) p = setValue(p, tpop, field, value)
  p = link(p, tpop, 'performance', performance, 'text')

  const named = (text: string) => members(p).find((i) => i.values.text === text)!.id
  for (const [first, then] of FIRST) p = setNeedsFirst(p, named(then), named(first), true)
  for (const { id, values: { text = '' } } of members(p)) p = decide(p, id, DECISIONS[text] ?? 'no', Object.keys(LEARNERS))
  p = setValue(p, named('tool and supply names'), 'enteringNote', 'They know scissors and watering cans. Teach trowel, potting mix and drainage.')
  for (const { item } of outline(p)) p = markLooked(p, 'ksas', item)
  for (const item of members(p)) p = markLooked(p, 'relationships', item)
  return p
}
