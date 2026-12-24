---
name: Training builder
description: A quiet, familiar work tool where the person's own words are the content.
colors:
  accent: "light-dark(#2456d6, #8fb0ff)"
  accent-hover: "light-dark(#1b45b4, #b0c7ff)"
  accent-ink: "light-dark(#1b45b4, #c3d4ff)"
  accent-tint: "light-dark(#e9effd, #22304f)"
  on-accent: "light-dark(#ffffff, #0b1a40)"
  done: "light-dark(#1a7a46, #6fcf97)"
  k: "light-dark(#5b3bb5, #cbb8ff)"
  k-tint: "light-dark(#efeafb, #352c55)"
  s: "light-dark(#a3266f, #ffafd8)"
  s-tint: "light-dark(#fbe8f2, #4b2139)"
  a: "light-dark(#0b6a73, #86dbe2)"
  a-tint: "light-dark(#dff2f4, #17424a)"
  scroll: "light-dark(#c3c7d0, #4a4d57)"
  review: "light-dark(#6b4500, #ffd68a)"
  review-tint: "light-dark(#fff2d6, #3b2d0e)"
  review-line: "light-dark(#b87a08, #a87f30)"
  danger: "light-dark(#b3261e, #ffa8a0)"
  bg: "light-dark(#ffffff, #17181b)"
  canvas: "light-dark(#f8f9fb, #131417)"
  panel: "light-dark(#f4f5f8, #1d1e22)"
  hover: "light-dark(rgb(0 0 0 / 0.05), rgb(255 255 255 / 0.07))"
  line: "light-dark(#e2e4e9, #2e3037)"
  field-line: "light-dark(#878d98, #7b808c)"
  ink: "light-dark(#1a1c20, #ececef)"
  muted: "light-dark(#5a5f69, #a6aab3)"
  known: "light-dark(#e1e4ea, #34373f)"
typography:
  title:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
  reading:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  writing:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  radius: "8px"
spacing:
  s1: "0.25rem"
  s2: "0.5rem"
  s3: "0.75rem"
  s4: "1rem"
  s5: "1.5rem"
  s6: "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.radius}"
    padding: "0.5rem 1rem"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    padding: "0.5rem 1rem"
  button-secondary-hover:
    backgroundColor: "{colors.accent-tint}"
  button-quiet:
    textColor: "{colors.accent}"
    typography: "{typography.body}"
    rounded: "{rounded.radius}"
    padding: "0.25rem 0.5rem"
  button-quiet-hover:
    backgroundColor: "{colors.accent-tint}"
  input:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    typography: "{typography.writing}"
    rounded: "{rounded.radius}"
    padding: "0.5rem 0.75rem"
  nav-item:
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    padding: "6px 0.75rem"
  nav-item-hover:
    backgroundColor: "{colors.hover}"
  nav-item-current:
    backgroundColor: "{colors.accent-tint}"
    textColor: "{colors.accent-ink}"
  review-note:
    backgroundColor: "{colors.review-tint}"
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    padding: "0.75rem 1rem"
  choice:
    textColor: "{colors.ink}"
    rounded: "{rounded.radius}"
    padding: "0.5rem 0.75rem"
  choice-hover:
    backgroundColor: "{colors.canvas}"
  choice-checked:
    backgroundColor: "{colors.accent-tint}"
---

# Design System: Training builder

The steps for designing a screen are in `CLAUDE.md` under “Designing a screen”. Follow them before changing anything here.

## Overview

**Creative North Star: "Category Standard"**

This is a quiet, familiar work tool for long typing sessions. It looks like the good editors people already know: a light grey menu, white surfaces, thin lines, one typeface and one blue for action. The user chose this look on 2026-12-21 over two bolder themes.

The person's own words and the drawing are the content. The interface is a step smaller than what they write, and it stays out of the way. Color always carries a meaning, so a screen with nothing to flag is almost all neutral.

Light and dark come from the same tokens. Each color is one `light-dark()` pair in `src/styles.css`, and the system setting picks the side.

**Key Characteristics:**
- Light grey menu, white work area, hairline dividers
- One blue, for where you are and what to do next
- Green for done, amber for "needs review", grey for "already known"
- A color for each type of KSA, always with its letter
- Inter throughout, with weight and size doing the ranking
- One primary button at most, and it is the next piece of work

## Colors

Cool neutrals with one clear blue. Every other color has one meaning. The frontmatter holds the exact pairs.

### Primary
- **Working Blue** (`accent`): the primary button, links, the focus ring, the checked choice, the current box and the lines that touch it.
- **Working Blue, Hover** (`accent-hover`): the primary button under the pointer.
- **Working Blue, Text** (`accent-ink`): the current page's name in the menu.
- **Blue Wash** (`accent-tint`): behind the current menu item, the current line or box, and a checked choice. Also the hover on secondary and quiet buttons.
- **On Blue** (`on-accent`): text on a blue fill. It is dark in the dark theme, where the blue is light.

### Status
- **Done Green** (`done`): the tick of a finished step or section. It is never a fill.
- **Review Amber** (`review`, `review-tint`, `review-line`): text, fill and border of anything that needs review.
- **Removal Red** (`danger`): the text of buttons that remove or replace work. It is never a fill.

### Types of KSA
A small letter on a tint wherever a KSA is named on a working screen: lists, entry titles, choices, the type choice and the headings of the KSA list. In the drawing and on finished pages “K:” stays as text, as the course writes it, and only the letter and its colon are colored, at 600. Menus, review notes and messages stay plain.
- **Knowledge Violet** (`k`, `k-tint`)
- **Skill Pink** (`s`, `s-tint`)
- **Ability Teal** (`a`, `a-tint`)

### Neutral
- **Surface** (`bg`): the work area, top bar, fields and the sheet of a finished page.
- **Canvas** (`canvas`): behind the drawing and the sheet.
- **Menu Grey** (`panel`): the menu, and the outline or KSA line in use.
- **Hover Veil** (`hover`): menu items under the pointer.
- **Hairline** (`line`): dividers and edges that only separate.
- **Control Line** (`field-line`): the border of fields, choices, secondary buttons and drawn boxes. It is darker than a hairline so a control can be found.
- **Ink** (`ink`): main text, the outline of task boxes, and the fill of a message bar.
- **Muted** (`muted`): intros, hints, sources, counts and numbers.
- **Known Grey** (`known`): the fill of a box that learners already know.

### Named Rules
**The One Blue Rule.** Blue marks the current place, the current choice, or something to act on. Do not use it as decoration or to label a type of thing.

**The One Meaning Rule.** A color means the same thing everywhere, and a letter, icon or word says it too. A new color needs a new meaning.

**The Amber Rule.** Amber means "needs review" and nothing else. Pair it with the flag icon or the words "Needs review".

**The Pair Rule.** Every new color is a `light-dark()` token in `src/styles.css`. Printing relies on this: it switches the page to light and every color follows.

## Typography

**Font:** Inter Variable, bundled with the app (with system-ui, sans-serif)

**Character:** One plain, legible family. Weight 600 marks titles, tasks, field labels, buttons and the current item. Everything else is 400.

### Hierarchy
- **Title** (600, 1.25rem, 1.3): the title of a screen, the entry being worked on, and dialog titles.
- **Reading** (400, 1.0625rem, 1.55): the text of a finished page. Its headings are set in em, so print can scale them together.
- **Writing** (400, 1rem, 1.5): everything the person types.
- **Body** (400, 0.875rem, 1.5): the whole interface. Field labels are the same size at 600.

### Named Rules
**The Three Sizes Rule.** 14px for the interface, 16px for what the person writes, 20px for titles. Only the finished page, the start page and the letter of a KSA's type have others. The letter is 12px, or 14px beside an entry's title.

**The Writer First Rule.** What the person types is at least 1rem. Labels, hints and menus around it are smaller.

**The Steady Numbers Rule.** Counts and positions use tabular figures, so they don't shift as they change.

## Layout

The shell is a 3.25rem top bar that stays in view, a 15.5rem menu, then the work. The menu numbers every step and opens only the current one. Every screen's title starts 2rem in and 1.75rem down.

- **Forms:** one column, up to 52rem wide. Intros and hints stop at 70 characters.
- **Guidance:** in its own column at the right when there is room, folded above the work when there isn't. One entry at a time, it is always folded at the foot of the question.
- **One entry at a time:** the map of all entries fills the space, and the question is docked at its right (21 to 25rem). Where answers are written at length (objectives, tests, practice and the steps of a KSA), the sides swap: a list at the left (16 to 21rem) and the writing in the wide side, up to 46rem. Below 68rem the question comes first and the map follows.
- **Finished pages:** a sheet up to 50rem wide on the canvas. A drawing gets up to 84rem.
- **Spacing:** a six-step scale. Use the small steps inside a group and 1.5rem between groups.

Below 52rem the menu folds into a disclosure under the top bar. On touch screens, buttons and menu items grow to at least 2.75rem tall.

A printed drawing keeps its labels at 8 points or more. It gets a larger page instead of smaller text.

## Elevation & Depth

The app is flat. Depth comes from three close greys and hairlines: menu, canvas and white surface. Only things that float over the work cast a shadow.

### Shadow Vocabulary
- **Toast** (`box-shadow: 0 6px 20px rgb(0 0 0 / 0.18)`): the undo message and the project menu.
- **Dialog** (`box-shadow: 0 16px 48px rgb(0 0 0 / 0.25)`): the replace dialog, over a dimmed page.

### Named Rules
**The Flat Rule.** If it sits in the page, it has no shadow. Give it a hairline or a different grey. The one exception is the chosen part of the type switch, which has a hairline-thin shadow.

## Shapes

Gently rounded corners (8px) on buttons, fields, choices, notes and sheets. Borders are 1px. Panels that meet the edge of the window stay square.

In the drawing, boxes have tighter corners (4px) because they are small. Outlines carry meaning there: a heavier dark line is a task, a dashed line is partly known, and a thick blue line is the current box. One straight, heavy line separates what is trained from what is already known.

Icons are drawn on a 16px grid with one 1.5px rounded stroke, in the color of their text.

## Components

### Buttons
Plain and clear. The label says what the button does.
- **Shape:** 8px corners, 2.5rem tall, weight 600.
- **Primary:** blue fill. The one next piece of work.
- **Secondary:** no fill, control-line border, ink text. Every other action.
- **Quiet:** no border, blue text, 2rem tall. Small actions that repeat, such as those on a row. In the top bar the text is ink.
- **Removal:** a secondary or quiet button with red text, or a grey × at the right of a row that turns red under the pointer. In the list of unique KSAs it is the word “Remove”, because it removes the KSA from the whole project.
- **Hover / Focus:** fills change over 150ms. Focus is a 2px blue outline, 2px away. On a message bar it takes the bar's text color, because blue can't be seen there. Reduced motion turns transitions off.
- **Disabled:** 45% opacity.

The link to the next section is primary only when the current section is finished. Until then it is secondary, and an unfinished form shows no primary button. On a finished page, "Print or save as PDF" is primary only when nothing is blank or waiting for review.

### Inputs / Fields
- **Style:** surface fill, control-line border, 8px corners, text at 1rem. The label sits above, with hints between label and field.
- **Focus:** the border and outline turn blue.
- **Text areas:** grow with what is typed.
- **Outline lines:** no border at rest, so the outline reads as text. A hairline shows on hover, and the line in use gets a grey background. “Decision” stays in sight on every decision line, as plain ink text with no fill, and so does the mark on a vague line in a goal's performances.
- **KSA lines:** like outline lines, with “Know” or “Know how to” in muted text inside the line, and long text wrapping under it. The type and “Remove” show only on the line in use: in reserved space on wide screens, below the line on narrow or touch screens. At the right, “2 lines” opens what needs the KSA, and a small open circle marks one with no text.
- **Tips:** ink text under the field with a small info icon. A tip hides while its field is being typed in.

### Choices
A full-width row for each answer, at least 2.75rem tall, with a control-line border. The whole row can be clicked. The checked row gets a blue border and blue wash. A row that can't be chosen loses its strong border and says why. Answers of a word or two, such as Yes, No and N/A, sit side by side instead, each at least 7rem wide.

### Follow-up Questions
A question that depends on an answer appears under it once that answer is given, one step further in, with a hairline down its left side that joins it to the question above. A question that isn't asked is never a blank, and what was written there comes back if the answer does.

### Lists
Numbered rows of one or two boxes, with a quiet “Add” below. Two boxes share one line of column names above the first row. On a phone the boxes stack, each under its own name. A grey × removes a row, with Undo. Only a list whose order matters has arrows.

### Navigation
Steps are numbered, and a green tick takes the number's place when one is done. Sections are listed under the current step, which is bold. The current page has a blue wash and blue text. At the right sits a count such as 3/8 for what is started elsewhere, or an amber flag with the number to review, which opens the first one.

The project's name in the top bar opens a menu with its name to edit, “Open a project file” and “New training”. Export keeps its place when “Saved in this browser” isn't shown.

### Message
A bar of `ink` with `bg` text and a warning icon, so it flips in the dark theme. It says that work isn't being saved or that a file can't be opened. Its button takes the bar's text color, with an underline on hover.

### Review Note
Amber border and tint, 8px corners. It opens with "Needs review.", says what the source was and, unless that is already the title above it, what it is now. It ends in one secondary button that settles it. When several things changed for one test or practice, one note lists them all.

### Entry Walker
This is the signature pattern. Beside a list, the screen's title and the entry's title share a line. Beside a drawing, the “Box 1 of 13” menu comes above the entry's title. A count such as “10 of 22 looked at” ends the screen's title line. The question panel holds the entry's name and the choices or fields. A KSA's name starts with its letter, and a long one wraps under itself. "Previous" and "Next" sit in a bar at its foot and never move. Where answers are written at length, pressing one puts the keyboard at the top of the new entry. The map beside it is the drawing or the line list, and picking anything there opens its question. In the list, the current line has the blue wash, a small open circle marks a line still to do, and finished lines have no mark.

### Factor Diagram
Six boxes around the path from input to consequences, with the arrows in the control line. It is a map like the drawing, with the questions docked at its right, but its boxes are buttons with one Tab stop, and the arrow keys move to the box drawn in that direction, so it has no menu above the title. The current box has a blue border and wash. Each box ends with what its answers come to: an open circle until they are done, the flag when they need review, and otherwise “No problem” or how many are “No”. Below 52rem the arrows go and the boxes become a list under the questions. The finished page shows the same diagram without buttons.

### Finished Page
A white sheet on the canvas, set for reading. A bar above it holds what is blank or needs review, then the print button. Print drops the interface and the sheet's border, and always uses the light colors. The letter of a KSA's type keeps its color in print.

A test or practice starts with what the student gets, in a canvas box with a heavy ink line at its left. The answers that led there follow, without repeating it. In print the box never splits across pages, and a question stays with its answer.

## Do's and Don'ts

### Do:
- **Do** keep to one primary button on a screen, and make it the next piece of work.
- **Do** use the control line for anything that can be typed in or clicked, and the hairline for dividers.
- **Do** back every status color with an icon, a word or a line style.
- **Do** take sizes, spacing and colors from the tokens in `src/styles.css`.
- **Do** check new screens in light and dark, wide and narrow.

### Don't:
- **Don't** add a color without a meaning, or a second typeface.
- **Don't** show the same fact twice on a screen.
- **Don't** use amber for errors, tips or emphasis.
- **Don't** make the link to the next section primary while the current one is unfinished.
- **Don't** put a shadow on anything that sits in the page.
- **Don't** shrink a printed drawing's labels below 8 points.
