// An invented project for demos and tests. It uses nobody's coursework.
import { markLooked } from './progress'
import { decide, members, setNeedsFirst } from './hierarchy'
import { setTraining, setWithin, writeObjective } from './objectives'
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

/** The situation, what they have, speed, what is correct, what is good, and the whole sentence. */
type Answers = [environment: string, materials: string, speed: string, accuracy: string, quality: string, text: string]

const WHOLE: Answers = [
  'At home, when roots show at the drainage hole or circle the surface', 'A larger pot, fresh potting mix, a trowel and a watering can', 'N/A',
  'The new pot is about 5 cm wider and the plant sits 2 cm below the rim', 'The plant stands upright and no roots show',
  'Given a plant whose roots show at the drainage hole, and a larger pot, potting mix and tools, repot the plant. It should stand upright 2 cm below the rim of a pot about 5 cm wider, with no roots showing.',
]

const TASK_OBJECTIVES: Record<string, Answers> = {
  'Gather supplies': ['At home, with a plant that has outgrown its pot', 'A tape measure and whatever is in the house', 'N/A', 'Everything on the supply list is on the table, and the pot has a drainage hole', 'N/A',
    'Given a plant that has outgrown its pot, gather the supplies. Everything on the supply list must be on the table, including a pot about 5 cm wider with a drainage hole.'],
  'Remove the plant': ['A plant that may be stuck in its pot', 'A trowel and a covered table', 'N/A', 'The root ball comes out whole', 'No stems are broken',
    'Given a potted plant, a trowel and a covered table, remove the plant so that the root ball comes out whole and no stems break.'],
  'Check the roots': ['A plant out of its pot, in good light', 'Clean scissors', 'N/A', 'All brown, soft roots are gone and the firm ones are left', 'Circling roots hang loose',
    'Given a plant out of its pot and clean scissors, check the roots until every brown, soft root is trimmed and the circling ones hang loose.'],
  'Repot the plant': ['A plant with its roots checked', 'The new pot, potting mix and a trowel', 'N/A', 'The base of the plant sits 2 cm below the rim', 'The plant stands without help',
    'Given a plant with its roots checked, a new pot and potting mix, repot the plant so that its base sits 2 cm below the rim and it stands without help.'],
  'Water the plant': ['Right after repotting', 'A watering can and a saucer', 'Before the soil dries, within 10 minutes', 'Water runs from the drainage hole and the saucer is emptied', 'No soil washes over the rim',
    'Given a newly repotted plant and a watering can, water the plant within 10 minutes, until water runs from the hole. Empty the saucer, and wash no soil over the rim.'],
}

/** The action a KSA becomes, its answers, and the task it is taught within, unless it is taught by itself. */
const KSA_OBJECTIVES: Record<string, [performance: string, answers: Answers, within?: string]> = {
  'tool and supply names': ['Name each tool and supply (point to it)', ['N/A', 'A table with every supply on it', 'N/A', 'Every one is named correctly', 'N/A',
    'Given a table with every supply on it, name each one (point to it) correctly.'], 'Gather supplies'],
  'judge resistance by feel': ['Judge resistance (say “loose” or “stuck”)', ['Before pulling on a plant', 'A potted plant, and no tools', 'N/A', 'The answer matches whether the plant slides out', 'N/A',
    'Given a potted plant and no tools, judge its resistance (say “loose” or “stuck”) so that the answer matches whether it slides out.'], 'Remove the plant'],
  'signs of root rot': ['Recognize root rot (point to the bad roots)', ['In good light', 'Healthy and rotten roots side by side', 'N/A', 'Every rotten root is found, and no healthy one is picked', 'N/A',
    'Given healthy and rotten roots side by side in good light, recognize root rot (point to the bad roots) without missing one or picking a healthy one.']],
  'parts of a plant': ['Name the parts of a plant (label a drawing)', ['N/A', 'A drawing without labels', 'N/A', 'Root ball, stem and base are labeled correctly', 'N/A',
    'Given a drawing without labels, name the parts of a plant (label the drawing), with the root ball, stem and base all correct.'], 'Check the roots'],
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

  const FIELDS = ['environment', 'materials', 'speed', 'accuracy', 'quality', 'text']
  const overall = single(p, 'overall')!.id
  WHOLE.forEach((answer, n) => { p = setValue(p, overall, FIELDS[n]!, answer) })
  p = link(p, overall, 'performance', performance, 'text')
  const write = (id: string, answers: Answers) => answers.forEach((answer, n) => { p = writeObjective(p, id, FIELDS[n]!, answer) })
  for (const [task, answers] of Object.entries(TASK_OBJECTIVES)) write(named(task), answers)
  for (const [ksa, [action, answers, within]] of Object.entries(KSA_OBJECTIVES)) {
    p = writeObjective(p, named(ksa), 'performance', action)
    write(named(ksa), answers)
    p = setTraining(p, named(ksa), within ? 'within' : 'own')
    if (within) p = setWithin(p, named(ksa), named(within), true)
  }
  for (const { item } of outline(p)) p = markLooked(p, 'ksas', item)
  for (const item of members(p)) p = markLooked(p, 'relationships', item)
  return p
}
