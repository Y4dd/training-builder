---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/StepDocument.tsx","src/HierarchySteps.tsx","src/Ksas.tsx"]
---

# Training builder: the whole app

Mode: Operate for the editor, Read for the finished pages. Chosen by the user on 2026-12-21: Category Standard. On 2026-12-22 the user approved a cleaner one-entry-at-a-time screen and asked for a few more colors with a meaning.

## Direction contract
- THESIS: a quiet, familiar work tool. The person's own words and the drawing are the content; the interface stays out of the way.
- OWN-WORLD: light grey rail, white surfaces, hairlines, blue for the current place and the next action, green for done, amber only for "needs review", grey for "already known", and a color with a letter for each type of KSA. Inter. 8px corners. No serif, no color without a meaning.
- STORY: where am I, what is done, what is next. The menu shows progress for every step; each screen has one primary button, and it is always the next piece of work.
- FIRST VIEWPORT: 52px top bar (name, saved, export), 248px rail with numbered steps and only the current one open, then the work. In walkers the drawing or the line list is the workspace and the question is docked at its right; where answers are written at length, the list is at the left and the writing in the wide side.
- FORM: standard app layout, chosen over a safety card and a behaviour chart shown on the same real screen.
- FINISH: it matches the mockup the user approved, by the steps in `CLAUDE.md` under "Designing a screen". Each fact shows once. Light and dark, compared from 1440 to 390 wide, with nothing broken at 320, and print stays at 8pt or more.

## Behaviour
- A walker opens at the first unfinished entry, and comes back to where it was left, with a half-typed KSA kept.
- "Looked at" is stored on a line or box when the person moves on from it, because many need nothing added.
- Finished pages say what is blank or needs review beside Print, and link to it. They never block printing.
- A drawing that would print under 8pt gets a larger page, not smaller text.
- Every review and blank links to the exact field, line or box.
