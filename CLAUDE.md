# Training builder

A static web app that guides someone through developing a training, one step and one section at a time. Answers carry forward from step to step, and each step ends in a readable web page. Built by a graduate student from their Training and Development course, with the instructor's approval.

## Commands
```sh
npm run dev            # the app on port 5199, with the private pack if there is one
npm run check          # types and tests
npm run build          # a static site in dist/, without the private pack
npm run build:private  # the same with the private pack; never publish it
```

## Rules
- **Never commit** the instructor's files or wording, coursework, or classmates' names. `reference/` and `packs/private/` are gitignored. The course folder in OneDrive is read-only: never change or move anything there.
- **The instructor's instructions and templates are the authority.** Group submissions only show what a finished document looks like. Don't invent rules or field names.
- **No AI-generated content in version 1.** The user does the thinking. Hints come from the course materials and name their source.
- **An earlier change never rewrites a later item.** It flags it as needing review.
- **Demo and test data is invented** (`src/sample.ts`), never the instructor's example or the group's project.
- No accounts, no server, no requests to other hosts. Fonts are bundled.

## Designing a screen
Follow this for every new screen and every visual change to an existing one, with or without Impeccable. A small fix that changes no layout skips to step 4.

1. **Look first.** Run the app and take screenshots of the screen as it is: unfinished, finished and needs review.
2. **Mock it up before any code.** One self-contained HTML file in `.impeccable/mocks/` (gitignored, because it holds the instructor's wording), with the current screen to compare. Use the longest real wording from the private pack, never short sample text, and show the same three states in light and dark.
3. **The user approves the mockup by eye.** Say what it takes away. Build nothing until they say yes.
4. **Build to the mockup** with the tokens in `src/styles.css` and the rules in `DESIGN.md`. One layout at a time: form, outline or list, one entry at a time, finished page.
5. **Compare screenshots with the mockup**: the three states, light and dark, 1440, 1280, 900 and 390 wide. Check that nothing breaks at 320. Look at every other screen that shares the code. Then use it with the mouse and the keyboard.
6. **Critique and audit last**, only to catch what broke. A score is not the goal. A fix that adds an element removes another or says why it can't.
7. **Update `DESIGN.md`**, its `.impeccable/design.json` and the decisions below in the same commit.

The rules that keep it clean:
- Show each fact once on a screen. Mark what is left to do, not what is done.
- Three text sizes: 14px interface, 16px what the person writes, 20px titles. Finished pages have their own, and the letter of a KSA's type is 12px, or 14px beside an entry's title.
- Bold is for titles, tasks, field labels, buttons and the current item.
- Titles start at the same place on every screen, and buttons don't move when the content changes.
- A color always means one thing, and a letter, icon or word says it too.
- Guidance stays folded until it is asked for, wherever the work is one entry at a time. A field's own short hint still shows between its label and the field.

## How it fits together
- `src/model.ts`: the project and every change to it, as pure functions, plus `parseProject`, which checks files.
- `src/pack.ts`: the types for a course pack. `packs/*/…json` holds the steps, sections, fields, hints and finished-page layout as data. The screens hold only K/S/A and their names, “Know”/“Know how to”, “Decision”, and the plain names of what the app makes (objective, test, practice); every other word from a course goes in its pack. Nothing validates a pack yet, so a typo in one shows up as a broken screen.
- `src/packs.ts`: loads packs, private first. Packs share step, section and field ids, so a project opens in any of them.
- `src/App.tsx`: the shell. `SectionBody` maps a section's `type` to its screen: `form`, `outline`, `ksas`, `ksaList`, `relationships`, `prerequisites`, `objectives`, `worksheet`, `ksaOutlines`, `hps`, `goalList`, `sentences`.
- `src/OutlineEditor.tsx`, `src/Ksas.tsx`, `src/HierarchySteps.tsx`, `src/ObjectiveSteps.tsx`, `src/WorksheetSteps.tsx`, `src/AnalysisSteps.tsx`, `src/StepDocument.tsx`: the screens. `ReviewNote`, `Field` and `KsaType` are shared. `src/Walker.tsx` is the frame for every section gone through one entry at a time: a map of all entries, with the question docked at its right. Where answers are written at length (objectives, tests, practice, KSA outlines), the sides swap: the list at the left, the writing in the wide side (`walk-wide`). `EntryList` is that map as a list.
- `src/progress.ts`: how far along each section is, computed from the answers.
- `src/hierarchy.ts`: what must be learned before what, and the prerequisite decisions. `src/layout.ts` places the boxes and arrows, `src/HierarchyDrawing.tsx` draws them.
- `src/objectives.ts`: which tasks and KSAs need an objective, reading and writing them, and what is blank in one.
- `src/worksheets.ts`: tests and practices, which are the same kind of form. Which questions are asked (`when`), what an answer starts from (`keeps`), lists, and what is blank.
- `src/analysis.ts`: the six factors, with their causes and solutions, and the performances a goal comes down to.
- `src/useProject.ts`, `src/storage.ts`: saving in the browser, undo, other tabs, export.

**A new step** that fits the existing section types is only pack data. A new kind of section needs a type in `pack.ts`, a screen, and a case in `SectionBody` and `settles` (which reviews are answered there). A new kind of item goes in `KINDS`, and `describe` must say what dependents read from it.

## Decisions
- **Everything is an item** with a permanent id: the performance, tasks, steps, decisions, KSAs. "Task 3" is only a position, so moving a line flags nothing.
- **Needs review is computed, never stored.** A link keeps the source's text from when it was made or last reviewed (`seen`). If the source reads differently now, or is gone, the dependent is flagged. Undoing the change clears it. Only direct dependents are flagged.
- **The hierarchy is partly derived.** A KSA sits under each task whose lines need it; the user only adds task-to-task and KSA-to-KSA links (`needsFirst`). Links that others already imply are not drawn, and a loop is refused.
- **A prerequisite decision sits on its item** (`values.entering`), with a link to the item itself so rewording it flags the decision. The T-Pop answers behind the decisions are linked once from the `tpop` item, so one changed answer raises one notice, not one per decision.
- **The drawing is laid out by the app**, never by hand: prerequisites always sit below one straight line. "Partly" and undecided items stay above it. `hierarchy.test.ts` checks random hierarchies for overlaps.
- **An objective is its own item**, linked to its task or KSA (`objectiveFor`). It is made on the first edit, not on opening. Its performance starts as the task or KSA reads, without “know”, and is never updated after that. The one for the whole performance is the single item `overall`, filled in as an ordinary form.
- **Everything above the line needs an objective**, partly known and undecided items too. The note on a partly known one is shown above the objective, so changing it flags the objective. When an item becomes a prerequisite or a step, its objective is hidden, not removed. When the item is removed, the objective is shown for review until someone removes it.
- **The app never puts the objective sentence together.** The parts are above it, and the course's two sentence formats are a hint.
- **A KSA can be trained in several tasks**, as in the instructor's example, with a note on which part goes where. “N/A” is an answer; an empty field is a blank.
- **Labels are the form's field names.** The directions the form keeps in brackets after them are hints, so the finished page reads cleanly.
- **A carried field** shows text written elsewhere and is linked on the first edit beside it.
- **A KSA exists once** and links to every line that needs it. Its text is stored without "know" or "know how to"; `ksaLabel` adds it. This squares the slides (names of 1–5 words) with the example's "A: Know how to …".
- **The look is the category standard**, chosen by the user on 2026-12-21 over two bolder themes: light grey menu, white surfaces, Inter. Blue means the current place or the next action, green “done”, amber only “needs review”, grey “already known”. Knowledge, skill and ability have a color each (violet, pink, teal), always with the letter: a tile on the working screens, a colored “K:” in the drawing and on finished pages. Writing tips are ink with an info icon, messages are a dark bar with a warning icon, and “Decision” in the outline is plain ink. The user asked for slightly more color with a meaning on 2026-12-22; which hues was Claude's choice. One primary button per screen, and it is the next piece of work. Colors are tokens in `src/styles.css`. The brief is `.impeccable/surfaces/src-app-tsx.md`.
- **A walker shows its place once**: the highlighted line. The "Line 2 of 22" menu is for narrow screens, and for drawings, which the keyboard can't reach.
- **Unique KSAs are one line each**, like the outline. The merge message shows once per set, on the last line, and merging keeps the first. The total is hidden text that takes focus after the last removal.
- **Choosing K, S or A with a mouse goes on to the text box.** The arrow keys stay on the choice, and touch does too, because opening the keyboard would move the page.
- **On narrow and touch screens a press changes the KSA line in use only when it ends** (`data-used`), or the page would move under the pointer and lose the click.
- **An existing KSA is reused by typing it.** The box suggests those of the chosen type, and adding one that exists links it.
- **Progress is computed**, except “looked at” (`values['looked:…']`), stored when the user moves on from a line or box, because many need nothing. It is saved with `quiet`, so it never takes away an Undo offer.
- **Ctrl+Z works from any text box** except a half-typed KSA: typing in the others changes the project, which already ends the Undo offer.
- **The app reopens at the page it was left on**, kept in the browser beside the project and not in the project file. An address that names a page wins.
- **A walker opens** where it was left, else at the first entry to review or finish. The place and a half-typed KSA are kept in memory only (`Memory`), not in the project.
- **Reviews and blanks open the exact field, line or box** (`openAt` in `App.tsx`). A finished page lists them beside Print and never blocks printing.
- **Printed labels stay at 8 points or more**: `printPage` picks a larger page instead of shrinking the drawing.
- **Tests and practices are one item each per task or KSA**, linked to it (`about`) and made on the first edit. They are flagged when the objective they were written from, the conditions in the test or the KSAs trained within the task change. A renamed task doesn't flag them: its objective already is.
- **A question is a blank only while it is asked.** Answers on the path not taken are kept, never shown and never counted.
- **A list is stored as JSON text** in `values`, so files keep one shape. `rowsOf` reads it and treats anything else as empty.
- **A KSA nobody has placed yet counts as a blank** in the KSA outlines and KSA practice, and opens the question in its test. A task's practice names it too, and doesn't say “None”.
- **The outline of a KSA trained alone** is lines under the KSA, edited with the same `OutlineEditor` (`root`). They are hidden, not removed, when the KSA goes back into a task.
- **A finished test or practice starts with what the student gets**, and leaves out an earlier description that was kept as it was.
- **A section can turn out not to be needed** (`skip` in the pack, `needed` in `pack.ts`): with no discrepancy, or a goal that isn't vague, the rest of that step leaves the menu, the counts, the reviews and the finished page. Its answers are kept and come back with the answer. “Next” then goes past the finished page to the next step.
- **The six factors are one item**, the `analysis`, with a value per question (`hps:E:1`). A factor with a “No” asks for its cause and solution. The slides ask for the causes and solutions of the discrepancy, and the mockup put them at the factor. When the discrepancy changes there is one notice, shown at every factor with a cause, and one press settles it.
- **The summary of the six factors is counted from the answers** (`factorCounts`) and never typed. The app doesn't conclude from it whether training would help.
- **Finding that training isn't the answer never blocks anything.** The person can go on.
- **A goal's performances are lines under the goal** (`act`, `fuzzy`), edited with the same `OutlineEditor`, so they never mix with the tasks. Only lines that aren't vague get a sentence.
- **Something carried from an earlier step is linked only once it says something**, so filling in a skipped step later flags nothing.
- **Output is a web page**, with print to PDF (December 2026). Word export is an optional last phase.
- **Validation** covers only what the materials state outright and a machine can check. Everything else is a hint.
- **`hintsFor` is the seam** for any later source of hints.
- **The port is fixed** (`vite.config.ts`): browsers keep saved work per address, so another port would look like lost work.
- **A list pasted at the start of a filled line goes above it**, so that line keeps its text and the KSAs linked to it. Pasted in the middle, the text after the caret moves to the last new line, as in any editor. A lone capital like “I. Smith” is kept as an initial unless the letter or numeral next to it starts a line too.
- **A project without a name goes by its performance** everywhere: the header, the export file and the finished pages (`projectName`).
- **One project per browser**, replaced only after asking. Undo is offered until the next change, for removals and pasted lists.
- **Template mistakes** keep the instructor's wording, with a small correction note beside it.
- When objectives and tests disagree on whether a KSA is trained alone, the tests' answer wins (`trainingOf`), prefilled from the objective: the practice form points to the tests. “Unsure” there starts blank here.
- A KSA may be partly prerequisite, with a note; it is still trained.
- Performance analysis leaves out the manager-role sections, which belong to the class role-play.

## Phases
1. Task analysis and KSAs, end to end. **Built.**
2. T-Pop, prerequisites and the drawn hierarchy. **Built.** The hierarchy's hints come only from the slides; its assignment instructions are missing.
3. Performance objectives. **Built.**
4. Performance tests. **Built.** No blank form exists, so the field names come from the instructor's filled-in example.
5. Practice and feedback, with task analyses for KSAs trained alone. **Built.**
6. Performance and goal analysis with an interactive HPS diagram. **Built.** The Unit 1 slides are the only source, because there are no assignment instructions. The user approved these two steps of `.impeccable/mocks/remaining-steps.html` on 2026-12-24, and none of its others.
7. Optional: flowchart, Word export.

Later, as more pack data: modeling and instruction, module drafting, tryout, evaluation.

Each phase ends in something that runs. Before calling one done, run `npm run check` and use the app in a browser, light and dark, wide and narrow.
