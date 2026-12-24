// An invented project for demos and tests. It uses nobody's coursework.
import { markLooked } from './progress'
import { decide, members, setNeedsFirst } from './hierarchy'
import { setTraining, setWithin, writeObjective } from './objectives'
import { acts, writeAct } from './analysis'
import { addItem, addKsa, blankProject, find, HPS, CAUSE, link, LISTED, newItem, OUTLINED, outline, setValue, single, type Entering, type KsaType, type Project } from './model'
import { trainIn, writeSheet } from './worksheets'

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

type Answered = Record<string, string | string[][]>

const FIRMNESS = ['How firmly the plant sits', 'Slides out when tipped\nHeld by a few roots\nStuck all the way around']
const POT = ['Pot', 'Soft plastic\nHard plastic\nClay']
const SIZE = ['Size of the plant', 'Fits in one hand\nNeeds both hands']
const EVERY = { addressed: 'yes', chance: 'no' }

const COURSE_TEST: Answered = {
  item: 'Repot a houseplant into a pot about 5 cm wider.',
  conditions: 'A plant whose roots show at the drainage hole. A larger pot, potting mix, a trowel and a watering can.',
  student: 'When you are ready to be tested, ask your instructor for a plant that has outgrown its pot. At your station you will find a trowel, potting mix, a watering can and pots of several sizes. Choose a pot and repot the plant. Tell your instructor when you are finished.',
  ...EVERY,
}

const TESTS: Record<string, Answered> = {
  'Gather supplies': {
    item: 'Put everything you need on the table.', conditions: 'A plant that has outgrown its pot, a tape measure and a shelf of supplies.', evaluates: 'na', ...EVERY,
    student: 'Your instructor will give you a plant that has outgrown its pot. From the shelf, bring everything you need to repot it to your table. Tell your instructor when you have it all.',
  },
  'Remove the plant': {
    item: 'Take the plant out of its pot.', conditions: 'A potted plant, a trowel and a covered table.', evaluates: 'na', addressed: 'no',
    student: 'Your instructor will give you a potted plant. At your station you will find a trowel and a covered table. Using them, take the plant out of its pot and lay it on the table.',
    varying: [FIRMNESS, POT, SIZE],
    variationItems: [
      ['At station 1 you will find a small plant in a soft plastic pot. Take it out and lay it on the table.'],
      ['At station 2 you will find a plant that is stuck in a clay pot. Using the trowel, take it out and lay it on the table.'],
    ],
  },
  'Check the roots': {
    item: 'Trim what is rotten and loosen the rest.', conditions: 'A plant out of its pot, good light and clean scissors.', evaluates: 'na', addressed: 'yes', chance: 'yes',
    student: 'Your instructor will give you a plant that is out of its pot, and clean scissors. Get its roots ready for the new pot. Put everything you cut off on the tray.',
    validation: 'Your instructor will give you a second plant. Get its roots ready too. If there is nothing to cut, say so.',
  },
  'Repot the plant': {
    item: 'Set the plant in its new pot.', conditions: 'A plant with its roots checked, a new pot, potting mix and a trowel.', evaluates: 'na', ...EVERY,
    student: 'Your instructor will give you a plant with its roots checked. At your station you will find a new pot, potting mix and a trowel. Put the plant in its new pot and take your hands away.',
  },
  'Water the plant': {
    item: 'Water the plant.', conditions: 'A plant that has just been repotted, a watering can and a saucer.', evaluates: 'na', ...EVERY,
    student: 'Water the plant that you have just repotted, using the watering can and the saucer at your station. You have 10 minutes.',
  },
  'tool and supply names': {
    item: 'Name each tool and supply.', conditions: 'A table with every supply on it.', evaluates: 'yes', ...EVERY, train: 'within', sense: 'no',
    student: 'At station 1 you will find a table with every supply on it. Point to each one and say its name.',
  },
  'judge resistance by feel': {
    item: 'Say whether each plant is loose or stuck.', conditions: 'A potted plant and no tools.', evaluates: 'no', better: 'partly', more: 'yes', addressed: 'no',
    student: 'At station 2 you will find a potted plant. Without using a tool, tip the pot and say “loose” or “stuck”.',
    rewrite: 'At station 2 you will find a potted plant. Without using a tool, tip the pot, say “loose” or “stuck”, and tell your instructor what you felt that made you say so.',
    moreItems: [['At station 3 you will find two potted plants. Say which one is held more firmly.']],
    varying: [FIRMNESS, POT, ['Soil', 'Dry\nDamp\nSoaked'], SIZE],
    variationItems: [
      ['At station 4 you will find a small plant in a soft plastic pot with dry soil. Say “loose” or “stuck”.'],
      ['At station 5 you will find a large plant in a clay pot with soaked soil. Say “loose” or “stuck”.'],
      ['At station 6 you will find a plant held by a few roots in a hard plastic pot. Say “loose” or “stuck”.'],
    ],
    train: 'within', sense: 'yes',
    which: 'Remove the plant. This is the first time they have to feel whether a plant is stuck, and pulling on one that is would break its stems.',
  },
  'signs of root rot': {
    item: 'Point to the rotten roots.', conditions: 'Healthy and rotten roots side by side, in good light.', evaluates: 'yes', addressed: 'yes', chance: 'yes',
    student: 'On the table by the window you will find a tray of roots. Point to every rotten one, and say when you are done.',
    validation: 'Your instructor will give you a second tray. Point to every rotten root on it.',
    train: 'own', why: 'Most plants that people bring have no rot, so they would not see any while checking their own.',
  },
  'parts of a plant': {
    item: 'Label the parts of a plant.', conditions: 'A drawing without labels.', evaluates: 'yes', ...EVERY, train: 'within', sense: 'no',
    student: 'Your instructor will give you a drawing of a plant without labels. Write the name of each part beside it.',
  },
}

const ROT_STEPS: [text: string, options?: string[]][] = [
  ['Hold the root ball in good light'],
  ['Press one root at a time between two fingers'],
  ['Is it brown and soft?', ['If yes, point to it', 'If no, go to the next root']],
  ['Turn the root ball and check the other side'],
]

const REMOVING = `The instructor shows the whole task once, with a plant that slides out. In pairs, students then practice at a covered table with small plants in soft pots.
Exercise 1: tip a plant that slides out and lift it by the root ball.
Exercise 2: run the trowel around the edge of a pot the instructor has already loosened, then tip it.
Exercise 3: do the whole task alone.`
const REMOVING_VARIED = REMOVING.replace('do the whole task alone.', 'do the whole task alone with a plant held by a few roots.\nExercise 4: do it again with a clay pot, and then with a plant that needs both hands.')

/** The practice after each step, and why they can tell by themselves how it went. */
const simple = (first: string, second: string, third: string, why: string): Answered => ({
  practice1: first, practice2: `${first} ${second}`.trim(), practice3: `${first} ${second} ${third}`.replace('  ', ' '),
  adequacy: 'all', adequacyWhy: why, diagnostic: 'all', diagnosticWhy: 'The list says what to look for, so they can see what is missing.',
  corrective: 'all', correctiveWhy: 'They have just been shown how to do it right.', criteria: 'yes',
})

const PRACTICES: Record<string, Answered> = {
  'Gather supplies': {
    whole: 'yes', once: 'yes',
    ...simple('Each student gets a plant and brings what it needs from the shelf to the table.', '', 'They check the table against the supply list.', 'The supply list is on the wall.'),
  },
  'Remove the plant': {
    whole: 'yes', once: 'no',
    hard: [
      ['Does the plant slide out?', 'Say “loose” when the pot is already off\nSay “loose” or “stuck” with two very different plants\nSay it with any plant'],
      ['If no, run the trowel around the inside edge and tip again', 'Run the trowel around an empty pot\nRun it around a pot with loose soil'],
    ],
    approximations: [['Lift out a plant that is already loose'], ['Free and lift out a plant with help from a partner'], ['Do the whole task alone']],
    practice1: REMOVING, practice2: REMOVING_VARIED,
    adequacy: 'some', adequacyWhy: 'A whole root ball and a broken stem are easy to see, so they can check exercises 1, 3 and 4 by looking.',
    adequacyHow: 'In exercise 2 the partner watches the trowel and uses the checklist, because the student cannot see inside the pot.',
    diagnostic: 'no', diagnosticHow: 'The instructor watches each pair during exercises 2 to 4 and says what went wrong: the angle of the trowel, the grip, or pulling on the stem.',
    corrective: 'some', correctiveWhy: 'Most will tip the pot again once they hear that it is still stuck.',
    correctiveHow: 'The instructor shows the grip or the angle again, and a card at each table lists what to try next.',
    practice3: `${REMOVING_VARIED}\nIn every exercise the partner follows a checklist: root ball whole, no stems broken, soil on the paper. The instructor walks around, says what went wrong and shows the grip again.`,
    criteria: 'yes',
  },
  'Check the roots': {
    whole: 'no', chain: 'forward', rounds: [['Say which roots to cut'], ['Say which roots to cut, then cut them'], ['Cut the bad roots and loosen the rest']],
    ...simple('Pairs work on one plant in good light and add a step in each round.', '', 'The partner compares the roots with the photos on the table.', 'The photos show a finished root ball.'),
  },
  'Repot the plant': {
    whole: 'no', chain: 'back', rounds: [['Fill around a plant that is already set'], ['Set the plant and fill around it'], ['Do every step']],
    ...simple('Each student has a tray to work over, and adds an earlier step in each round.', '', 'They hold a ruler against the rim.', 'The ruler shows whether the plant sits 2 cm below the rim.'),
  },
  'Water the plant': {
    whole: 'yes', once: 'yes',
    ...simple('Each student waters the plant they have just repotted.', '', 'They look at the saucer and the rim.', 'Water in the saucer and soil on the table are easy to see.'),
  },
  'signs of root rot': {
    whole: 'yes', once: 'yes',
    ...simple('Each student sorts a tray of ten roots into good and bad.', '', 'They turn each root over to see the answer on its tag.', 'Every root has a tag underneath.'),
  },
}

const ANALYSIS: Record<string, string> = {
  should: 'Members keep their houseplants healthy at home.',
  doing: 'no',
  instead: 'They leave a plant in its old pot until it wilts, then buy a new one.',
  'hps:A:1': 'yes', 'hps:A:2': 'yes', 'hps:A:3': 'yes',
  'hps:B:1': 'yes', 'hps:B:2': 'yes', 'hps:B:3': 'yes', 'hps:B:4': 'yes',
  'hps:C:1': 'yes', 'hps:C:2': 'yes', 'hps:C:3': 'yes',
  'hps:D:1': 'no', 'hps:D:2': 'yes',
  'cause:D': 'Nobody looks at the plants again after the evening.',
  'solution:D': 'Invite members to bring their plant back after a month.',
  'hps:E:1': 'no', 'hps:E:2': 'yes',
  'cause:E': 'Most have never repotted a plant, so they don’t know when or how.',
  'solution:E': 'Teach them to repot a houseplant.',
  'hps:F:1': 'yes',
  problem: 'cant', aid: 'no',
}

/** Each action, its sentence, and who will show it, unless members know it already. */
type Act = [text: string, sentence: string, who?: string]
const ACTS: (Act | [vague: string, under: Act[]])[] = [
  ['Repots the plant', 'Repots the plant when roots show at the drainage hole.', 'The library’s plant volunteers'],
  ['Takes good care of the soil', [
    ['Waters the plant', 'Waters when the top 2 cm of soil is dry.'],
    ['Empties the saucer', 'Empties the saucer within an hour of watering.', 'A card that goes home with the plant'],
  ]],
]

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
  const analysis = single(p, 'analysis')!.id
  for (const [field, answer] of Object.entries(ANALYSIS)) p = setValue(p, analysis, field, answer)
  for (const part of ['should', 'instead']) p = link(p, analysis, CAUSE, analysis, part)
  p = link(p, analysis, HPS, analysis, HPS)
  const goal = single(p, 'goal')!.id
  p = setValue(setValue(p, goal, 'fuzzies', 'yes'), goal, 'text', 'Members care well for their houseplants.')
  p = link(link(p, goal, 'expected', analysis, 'should'), goal, LISTED, goal)
  const list = ([text, more]: (typeof ACTS)[number], parent: string) => {
    const line = newItem(typeof more === 'string' ? 'act' : 'fuzzy', { text }, parent)
    p = addItem(p, line)
    if (typeof more !== 'string') for (const under of more) list(under, line.id)
  }
  for (const act of ACTS) list(act, goal)
  const said = ACTS.flatMap((a) => (typeof a[1] === 'string' ? [a as Act] : a[1]))
  acts(p).forEach(({ item }, n) => {
    const [, sentence, who] = said[n]!
    p = writeAct(writeAct(p, item, 'sentence', sentence), item, 'can', who ? 'no' : 'yes')
    if (who) p = writeAct(p, item, 'who', who)
  })
  const store = (answer: string | string[][]) => (typeof answer === 'string' ? answer : JSON.stringify(answer))
  const courseTest = single(p, 'courseTest')!.id
  for (const [field, answer] of Object.entries(COURSE_TEST)) p = setValue(p, courseTest, field, store(answer))
  p = link(p, courseTest, 'objective', overall, 'text')
  for (const [text, type] of ROT_STEPS.map(([t, o]) => [t, o ? 'decision' : 'step'] as const)) {
    const line = newItem(type, { text }, named('signs of root rot'))
    p = addItem(p, line)
    for (const option of ROT_STEPS.find(([t]) => t === text)![1] ?? []) p = addItem(p, newItem('step', { text: option }, line.id))
  }
  p = link(p, named('signs of root rot'), OUTLINED, named('signs of root rot'))
  for (const [kind, all] of [['test', TESTS], ['practice', PRACTICES]] as const) {
    for (const [text, answers] of Object.entries(all)) {
      const target = find(p, named(text))!
      const of = target.kind === 'task' ? 'task' : 'ksa'
      for (const [field, answer] of Object.entries(answers)) {
        p = field === 'train' ? trainIn(p, { kind, of }, target, answer as 'own' | 'within') : writeSheet(p, { kind, of }, target, field, store(answer))
      }
    }
  }
  for (const { item } of outline(p)) p = markLooked(p, 'ksas', item)
  for (const item of members(p)) p = markLooked(p, 'relationships', item)
  return p
}
