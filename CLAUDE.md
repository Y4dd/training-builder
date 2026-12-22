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

## How it fits together
- `src/model.ts`: the project and every change to it, as pure functions, plus `parseProject`, which checks files.
- `src/pack.ts`: the types for a course pack. `packs/*/…json` holds the steps, sections, fields, hints and finished-page layout as data. The screens hold only K/S/A and their names, “Know”/“Know how to”, and “Decision”; every other word from a course goes in its pack. Nothing validates a pack yet, so a typo in one shows up as a broken screen.
- `src/packs.ts`: loads packs, private first. Packs share step, section and field ids, so a project opens in any of them.
- `src/App.tsx`: the shell. `SectionBody` maps a section's `type` to its screen: `form`, `outline`, `ksas`, `ksaList`, `relationships`, `prerequisites`.
- `src/OutlineEditor.tsx`, `src/Ksas.tsx`, `src/HierarchySteps.tsx`, `src/StepDocument.tsx`: the screens. `WalkerNav` and `ReviewNote` are shared between them.
- `src/hierarchy.ts`: what must be learned before what, and the prerequisite decisions. `src/layout.ts` places the boxes and arrows, `src/HierarchyDrawing.tsx` draws them.
- `src/useProject.ts`, `src/storage.ts`: saving in the browser, undo, other tabs, export.

**A new step** that fits the existing section types is only pack data. A new kind of section needs a type in `pack.ts`, a screen, and a case in `SectionBody` and `settles` (which reviews are answered there). A new kind of item goes in `KINDS`, and `describe` must say what dependents read from it.

## Decisions
- **Everything is an item** with a permanent id: the performance, tasks, steps, decisions, KSAs. "Task 3" is only a position, so moving a line flags nothing.
- **Needs review is computed, never stored.** A link keeps the source's text from when it was made or last reviewed (`seen`). If the source reads differently now, or is gone, the dependent is flagged. Undoing the change clears it. Only direct dependents are flagged.
- **The hierarchy is partly derived.** A KSA sits under each task whose lines need it; the user only adds task-to-task and KSA-to-KSA links (`needsFirst`). Links that others already imply are not drawn, and a loop is refused.
- **A prerequisite decision sits on its item** (`values.entering`), with a link to the item itself so rewording it flags the decision. The T-Pop answers behind the decisions are linked once from the `tpop` item, so one changed answer raises one notice, not one per decision.
- **The drawing is laid out by the app**, never by hand: prerequisites always sit below one straight line. "Partly" and undecided items stay above it. `hierarchy.test.ts` checks random hierarchies for overlaps.
- **A carried field** shows text written elsewhere and is linked on the first edit beside it.
- **A KSA exists once** and links to every line that needs it. Its text is stored without "know" or "know how to"; `ksaLabel` adds it. This squares the slides (names of 1–5 words) with the example's "A: Know how to …".
- **Output is a web page**, with print to PDF (December 2026). Word export is an optional last phase.
- **Validation** covers only what the materials state outright and a machine can check. Everything else is a hint.
- **`hintsFor` is the seam** for any later source of hints.
- **The port is fixed** (`vite.config.ts`): browsers keep saved work per address, so another port would look like lost work.
- **One project per browser**, replaced only after asking. Undo is offered until the next change.
- **Template mistakes** keep the instructor's wording, with a small correction note beside it.
- When objectives and tests disagree on whether a KSA is trained alone, the tests' answer wins, prefilled from the objective: the practice form points to the tests.
- A KSA may be partly prerequisite, with a note; it is still trained.
- Performance analysis leaves out the manager-role sections, which belong to the class role-play.

## Phases
1. Task analysis and KSAs, end to end. **Built.**
2. T-Pop, prerequisites and the drawn hierarchy. **Built.** The hierarchy's hints come only from the slides; its assignment instructions are missing.
3. Performance objectives.
4. Performance tests.
5. Practice and feedback, with task analyses for KSAs trained alone.
6. Performance and goal analysis with an interactive HPS diagram. Waits on the missing instruction files and a blank HPS form.
7. Optional: flowchart, Word export.

Later, as more pack data: modeling and instruction, module drafting, tryout, evaluation.

Each phase ends in something that runs. Before calling one done, run `npm run check` and use the app in a browser, light and dark, wide and narrow.
