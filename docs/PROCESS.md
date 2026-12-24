# How this project is run

This describes how the work has actually gone, for someone who can't see the chats. It covers 21 December 2026 to 24 December 2026. All dates are local time.

Claude wrote it, from the session logs, the git history and the project files. "The owner" is the person the app is being built for. "Claude" is the main session, which does most of the work.

Two marks are used:

- **[Unsure]**: the record doesn't settle it, or it is Claude's reading.
- **[Summary]**: known only from Claude's own summary of an earlier part of the chat, not checked against the original messages.

For what the app is and its rules, read [CLAUDE.md](../CLAUDE.md), [PRODUCT.md](../PRODUCT.md) and [DESIGN.md](../DESIGN.md). Files marked "not in git" exist only on the owner's computer.

## In short

1. The owner starts each phase and approves new screens, as a mockup, before they are built.
2. Claude reads the instructor's material, makes a mockup, waits for a yes, builds, checks in a browser and reports.
3. Helpers are used for separate pieces of work or a fresh opinion. There is no permanent team.
4. Claude commits only when the owner says so. Since 24 December there is a private backup on GitHub, pushed on the same terms.

The mockup step came late. Phases 1 to 3 were built without it.

## Phases and where the plan stands

| Phase | What it covers | State |
|---|---|---|
| 1 | Task analysis, and the knowledge, skills and abilities (KSAs) it needs | Committed 21 Dec, `cacd478` |
| 2 | Target population, prerequisites, drawn hierarchy | Committed 21 Dec, `d931ea2` |
| Redesign | New look on every screen, progress, reviews | Committed 21 Dec, `752ee03` |
| 3 | Performance objectives | Committed 22 Dec, `515bfb4` |
| Design cleanup | Simpler screens, the mockup-first workflow, KSA colors | Committed 22 Dec, `542e387` to `0bc984c` |
| 4 and 5 | Performance tests, practice and feedback, task analyses for KSAs trained alone | Committed 24 Dec, `58d1c58` |
| 6 | Performance analysis and goal analysis | Approved, built and committed 24 Dec |
| 7 | Flowchart, Word export | Optional, not started |

**Now:** eleven steps work from start to finish, and all 155 tests pass. All of it is committed and backed up in a private GitHub repository. The backup leaves out what git ignores: the instructor's files, the private pack and the mockups.

**Approved in part:** a mockup of all the remaining steps, `.impeccable/mocks/remaining-steps.html` (not in git), would take the app from 9 steps to 18. On 24 December the owner approved only performance analysis and goal analysis. Modeling, instruction, rationale, delivery systems, student modules, the trainer guide and evaluations are not approved, and `CLAUDE.md` lists most of them under "Later".

**Not tested in any phase:** Safari, a real phone, a real screen reader.

## The subagents

There is no standing set of three. "Three" fits two different groups, and other helpers were used as well:

| When | Helpers | Purpose |
|---|---|---|
| Phase 1 | **Three builders** | One screen each |
| Before the redesign | Two reviewers | Critique and audit |
| After the redesign | Two reviewers and a documenter | Check the result, write `DESIGN.md` |
| Design cleanup | **Three separate sessions** | One approved change each |

Phases 2 and 3, tests, practice and the current mockup were built by Claude alone.

### The three phase 1 builders

The owner asked for "3 subsessions, only delegate when appropriate". Claude used three helpers inside its own session, not separate sessions, and said so when reporting. Claude first wrote the data model, course-pack types, styles and sample data, then the app shell while they worked.

All three **received** the same kind of brief:

- which finished files to read first
- the only three files they could write: a component, its CSS and its tests
- the exact component interface, the behavior, and design and accessibility rules
- limits: no edits to other files, no installs, no commits, no dev server, no reading of the instructor's private material
- what "done" means: no type errors in their files and their own tests passing
- a report of under 150 words: what was built, what the model lacks, what couldn't be verified

| Builder | Job | What it returned |
|---|---|---|
| **Outline editor** | `OutlineEditor.tsx`: write tasks, steps and decisions by keyboard, mouse or touch | The screen and 8 tests. Said the model lacked nothing, and warned that long outlines have many Tab stops. |
| **KSA screens** | `Ksas.tsx`: go through the outline line by line adding KSAs, then list every unique one | Two screens and 12 tests. Reported that the model couldn't merge duplicates, so it wrote `mergeKsa`, and said what that function didn't cover. |
| **Finished page** | `StepDocument.tsx`: show a step as a readable page that prints to PDF | The page and 7 tests. Reported that blanks on the KSA page opened a section where they couldn't be filled in. |

All three also said they hadn't tested Firefox, Safari, a screen reader or their screen inside the real app.

Claude then joined the pieces, ran all the tests and used the app in a browser. **The "missing" and "not verified" parts of the reports were the most useful:** Claude fixed the finished-page problem before phase 1 was finished, and extended `mergeKsa` in phases 2 and 3 **[Summary]**.

### The reviewers and the documenter

Reviewers may change nothing in the project. They work apart so that neither influences the other.

- **Design reviewer.** Receives the product's purpose, a scoring rubric, a way to take screenshots and a list of screens and states to try. Returns a score out of 40, ranked problems with the place and a fix, and what it couldn't check.
- **Technical reviewer.** Receives an audit checklist and is told to measure, not give opinions. Returns a score out of 20 and measured faults in accessibility, speed, theming and small-screen layout.
- **Documenter.** Received the finished code and screenshots. Was asked to return `DESIGN.md`, its data file, and any place where the code broke its own rules.

After the fixes, the two post-redesign reviewers were asked to rerun their own findings and report what they saw, "not whether you think it was meant to be fixed".

### The three design cleanup sessions

These were real sessions, each in its own git worktree and branch. A second Claude session, opened by the owner to work on the design, started them after the owner said "Use subsessions to build all four".

| Session | Job |
|---|---|
| Unique KSAs | Show each KSA as one line |
| KSA letters | Color the K, S or A everywhere it appears |
| Tips and Decision | Stop using amber and blue for more than one meaning |

- **Received:** the approved mockup, exact files to touch and to leave alone, its own port, and the tests and screenshots required. They were told the design was settled: "build it, don't redesign it".
- **Returned:** a commit on its own branch, what was checked, differences from the mockup, and lines to add to the design docs. They were told not to merge or push.

The second session compared each branch with the mockup and asked the owner before merging.

## Critique

### When

| Point | Who | Example |
|---|---|---|
| Before a visible change | The owner, looking at a mockup | Tests and practice, approved with "Build it as shown" |
| At the end of a phase | Claude, in a browser | Phase 2 in light and dark, desktop and phone width, and as PDFs |
| Around the redesign | Independent reviewers | Scored before, during and after |
| After each round since 23 Dec | Claude, using the app from an empty project | See below |

The last row comes from a standing goal the owner set: keep iterating, and after each round critique "flow, cohesion and usability", centered on "Is this going to be useful while also easy to use?" An automatic check repeats this whenever Claude stops.

Claude also asks a separate advisor model for a second opinion, usually before starting a large piece of work and before calling it done. In phase 3 it caught course wording written into the code and mismatched task numbers **[Summary]**.

### What is checked

- `npm run check`: types and tests. The build is also run.
- Real use with mouse and keyboard, starting from an empty project.
- Three states: unfinished, finished, needs review.
- Light and dark, at 1440, 1280, 900 and 390 pixels wide, with nothing breaking at 320.
- Finished pages as PDFs.
- That the public build contains none of the instructor's wording.
- For tests and practice, also Chrome and Firefox, and Claude's own accessibility script. That script is not a standard tool.

Not every check is run every time. Late small fixes were often checked only in Edge, and four of the last redesign fixes weren't rechecked in a browser before Claude reported.

### What makes the plan change

| Cause | Example |
|---|---|
| **The owner says so** | The first brief asked for Word documents. "We don't have to stick to Word documents" then made web pages the main output and Word export optional. |
| **Source material is missing or arrives** | The brief asked for the first two steps first. Those are performance and goal analysis, but Claude proposed moving them to phase 6: nothing carries forward from them, and their instructions were missing. When the owner added files on 23 Dec, the plan grew to cover every remaining step. |
| **A review finds a real problem** | The first critique found that an empty project and a finished one had the same menu. Progress became part of the redesign. |
| **Using the app shows a problem** | Pasting a list at the start of a filled line moved that line's text away from its KSAs. The list now goes above it. |
| **A mockup has a gap** | On 23 Dec Claude found the remaining-steps mockup made everyone do a goal analysis. It now asks first whether one is needed. |

A better score alone doesn't settle anything, and neither does the automatic check asking for completion. Neither counts as approval to build.

## Decisions made only in chat

These are not in `CLAUDE.md`, `DESIGN.md` or `PRODUCT.md`, or are only partly there.

**The owner said it or chose it**

- Commits, merges and new phases start when the owner says so. One looser case: phase 2 was committed after "Go on", because Claude had said it would commit before the redesign.
- "Complete" meant tests, practice and a critique, with performance and goal analysis waiting for files and no Word export. The owner chose this **before** the files arrived. **[Unsure]** whether it still holds.
- A test shows the whole objective sentence. The instructor's example does this, while the written instructions mention only the performance.
- The app works out from an earlier answer whether a KSA's test belongs at the end of a unit or within it, and doesn't ask again.
- Category Standard was chosen over Claude's recommendation, Safety Card. The docs record the choice but not that it went against the advice.

**Claude's default, and the owner didn't object**

- Nothing is published, and the instructor's wording stays in a private pack. The rule against publishing is in the docs; the choice not to deploy at all is not.
- PDF comes first. Claude asked whether Word files must still be handed in, and never got a direct answer. **[Unsure]**
- Browser tests use temporary profiles, because the owner's own project may be saved at the app's usual address.

**Claude's proposals, still unanswered**

- The 18-step menu, grouped into Analyze, Design, Develop and Evaluate. The app still has one plain list.
- The layout of the student modules and trainer guide, for which there is no template.
- Not copying a checklist that is based on a published book, and leaving room for the user's own questions.

**Offers still open**

- Download a test browser with Safari's engine.
- Make the app reachable from a phone for testing.
- Remove one course label from the first commit's history. The label is gone from the current files, and it only matters if the repo is ever made public. It is in the private backup.

## Where the process failed, or the owner had to step in

### The owner stepped in

1. **The output format.** The owner's first brief asked for each step as a Word document. While Claude was still planning, the owner said it didn't have to be Word. This was a change of mind, not a failure, and nothing had been built yet.
2. **"It still does not feel completely clean."** This is the biggest process failure so far. Review scores rose from 24 to 30 to 33 out of 40, and the owner still wasn't satisfied. The second session found the causes: the owner had approved a look on a few screens, not each screen; the mockups used short sample text; the score measured usability, not composition; and `DESIGN.md` had been written from the finished build, so checking against it proved little. The "Designing a screen" steps in `CLAUDE.md` are the result.
3. **Missing course files.** Claude asked for them in the first plan, on 21 Dec. They arrived on 23 Dec, after the owner asked which folder Claude was looking in. The first request didn't give exact folders. **[Unsure]** whether that caused the delay.
4. **Git identity.** The repo had none, so Claude made the first commit with the identity from another of the owner's projects and said so. The owner then set it properly.

### Claude got it wrong

- **Reported a check that proved nothing.** In phase 3, a screen-width check ran before the pages had loaded and was reported as passing. Claude told the owner and reran it **[Summary]**.
- **Marked work done that wasn't.** Two paste faults were ticked off without being fixed, and the report left them out. The next report corrected this, with fixes and tests.
- **Said nothing was left to do.** The next round found another fault: changing the note on a partly known item didn't flag its objective.
- **Used the wrong kind of source file.** Claude copied a group submission, thinking it was a blank form. It told the owner, deleted its copy and left the original alone.
- **Built past the mockup.** Tests and practice include changes the owner hadn't seen, such as one combined review note instead of several. They were listed afterwards, not asked about first.

### The setup got in the way

- **Tests missed a crash.** During the redesign, a screen crashed in Edge while the tests passed. This is why browser use is part of every phase.
- **Reviewers had no app to review.** Claude sent the first two reviewers to addresses where nothing was running. Both started their own copies.
- **The automatic check can't tell "waiting" from "unfinished".** It has fired 37 times, and in 28 of those turns Claude did nothing but say it was waiting. The owner can stop it with `/goal clear`.
- **Work stayed uncommitted for two days.** Claude kept offering in a chat the owner wasn't reading. The owner answered on 24 December from another session, which had listed the open questions of every project in one place.

## What this document can't tell you

- Why the owner made most choices. The record has the decisions, but rarely the reasons.
- What the owner has tried in the app. **[Unsure]** Tests and practice were approved as a mockup, and there is no comment yet on the built screens.
- Everything said in the design cleanup sessions. Claude read their briefs, the owner's messages and the main reports, not the full logs.
