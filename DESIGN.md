---
name: Training builder
description: A quiet, familiar work tool where the person's own words are the content.
colors:
  accent: "light-dark(#2456d6, #8fb0ff)"
  accent-hover: "light-dark(#1b45b4, #b0c7ff)"
  accent-ink: "light-dark(#1b45b4, #c3d4ff)"
  accent-tint: "light-dark(#e9effd, #22304f)"
  on-accent: "light-dark(#ffffff, #0b1a40)"
  done: "light-dark(#b0c3f4, #3f5798)"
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
  headline:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.015em"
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
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Inter Variable', system-ui, sans-serif"
    fontSize: "0.8125rem"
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
    typography: "{typography.label}"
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
    padding: "0.25rem 0.5rem"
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

## Overview

**Creative North Star: "Category Standard"**

This is a quiet, familiar work tool for long typing sessions. It looks like the good editors people already know: a light grey menu, white surfaces, thin lines, one typeface and one blue. The user chose this look on 2026-12-21 over two bolder themes.

The person's own words and the drawing are the content. The interface is a step smaller than what they write, and it stays out of the way. Color always carries a meaning, so a screen with nothing to flag is almost all neutral.

Light and dark come from the same tokens. Each color is one `light-dark()` pair in `src/styles.css`, and the system setting picks the side.

**Key Characteristics:**
- Light grey menu, white work area, hairline dividers
- One blue, for where you are and what to do next
- Amber for "needs review", grey for "already known"
- Inter throughout, with weight and size doing the ranking
- One primary button at most, and it is the next piece of work

## Colors

Cool neutrals with one clear blue. Amber and red are status colors, not accents. The frontmatter holds the exact pairs.

### Primary
- **Working Blue** (`accent`): the primary button, links, the focus ring, the checked choice, the current box and the lines that touch it.
- **Working Blue, Hover** (`accent-hover`): the primary button under the pointer.
- **Working Blue, Text** (`accent-ink`): the current page's name in the menu.
- **Blue Wash** (`accent-tint`): behind the current menu item, the current line or box, and a checked choice. Also the hover on secondary and quiet buttons.
- **On Blue** (`on-accent`): text on a blue fill. It is dark in the dark theme, where the blue is light.
- **Finished Blue** (`done`): finished ticks in the progress strip. It is paler than the current tick.

### Status
- **Review Amber** (`review`, `review-tint`, `review-line`): text, fill and border of anything that needs review.
- **Removal Red** (`danger`): the text of buttons that remove or replace work. It is never a fill.

### Neutral
- **Surface** (`bg`): the work area, top bar, fields and the sheet of a finished page.
- **Canvas** (`canvas`): behind the drawing, the line list and the sheet.
- **Menu Grey** (`panel`): the menu, and the outline line in use.
- **Hover Veil** (`hover`): menu items under the pointer.
- **Hairline** (`line`): dividers and edges that only separate.
- **Control Line** (`field-line`): the border of fields, choices, secondary buttons and drawn boxes. It is darker than a hairline so a control can be found.
- **Ink** (`ink`): main text, and the outline of task boxes.
- **Muted** (`muted`): intros, hints, sources, counts and numbers.
- **Known Grey** (`known`): the fill of a box that learners already know.

### Named Rules
**The One Blue Rule.** Blue marks the current place, the current choice, or something to act on. Do not use it as decoration or to label a type of thing.

**The Amber Rule.** Amber means "needs review" and nothing else. Pair it with the flag icon or the words "Needs review".

**The Pair Rule.** Every new color is a `light-dark()` token in `src/styles.css`. Printing relies on this: it switches the page to light and every color follows.

## Typography

**Font:** Inter Variable, bundled with the app (with system-ui, sans-serif)

**Character:** One plain, legible family. Weight 600 marks headings, labels and buttons. Everything else is 400.

### Hierarchy
- **Headline** (600, 1.5rem, 1.3): the title of a screen.
- **Title** (600, 1.25rem, 1.3): the entry being worked on, and dialog titles.
- **Reading** (400, 1.0625rem, 1.55): the text of a finished page. Its headings are set in em, so print can scale them together.
- **Writing** (400, 1rem, 1.5): everything the person types.
- **Body** (400, 0.9375rem, 1.5): the interface. Field labels are the same size at 600.
- **Label** (400 to 600, 0.8125rem): counts, status, sources and quiet buttons.

### Named Rules
**The Writer First Rule.** What the person types is at least 1rem. Labels, hints and menus around it are smaller.

**The Steady Numbers Rule.** Counts and positions use tabular figures, so they don't shift as they change.

## Layout

The shell is a 3.25rem top bar that stays in view, a 15.5rem menu, then the work. The menu numbers every step and opens only the current one.

- **Forms:** one column, up to 52rem wide. Intros and hints stop at 70 characters.
- **Guidance:** in its own column at the right when there is room, folded above the work when there isn't.
- **One entry at a time:** the map of all entries fills the space, and the question is docked at its right (21 to 25rem). Where answers are written at length (objectives), the sides swap: a list at the left (15 to 21rem) and the writing in the wide side, up to 46rem. Below 68rem the question comes first and the map follows.
- **Finished pages:** a sheet up to 50rem wide on the canvas. A drawing gets up to 84rem.
- **Spacing:** a six-step scale. Use the small steps inside a group and 1.5rem between groups.

Below 52rem the menu folds into a disclosure under the top bar. On touch screens, buttons and menu items grow to at least 2.75rem tall.

A printed drawing keeps its labels at 8 points or more. It gets a larger page instead of smaller text.

## Elevation & Depth

The app is flat. Depth comes from three close greys and hairlines: menu, canvas and white surface. Only things that float over the work cast a shadow.

### Shadow Vocabulary
- **Toast** (`box-shadow: 0 6px 20px rgb(0 0 0 / 0.18)`): the undo message.
- **Dialog** (`box-shadow: 0 16px 48px rgb(0 0 0 / 0.25)`): the replace dialog, over a dimmed page.

### Named Rules
**The Flat Rule.** If it sits in the page, it has no shadow. Give it a hairline or a different grey.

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
- **Removal:** a secondary or quiet button with red text.
- **Hover / Focus:** fills change over 150ms. Focus is a 2px blue outline, 2px away. Reduced motion turns transitions off.
- **Disabled:** 45% opacity.

The link to the next section is primary only when the current section is finished. Until then it is secondary, and an unfinished form shows no primary button. On a finished page, "Print or save as PDF" is primary only when nothing is blank or waiting for review.

### Inputs / Fields
- **Style:** surface fill, control-line border, 8px corners, text at 1rem. The label sits above, with hints between label and field.
- **Focus:** the border and outline turn blue.
- **Text areas:** grow with what is typed.
- **Outline lines:** no border at rest, so the outline reads as text. A hairline shows on hover, and the line in use gets a grey background.

### Choices
A full-width row for each answer, at least 2.75rem tall, with a control-line border. The whole row can be clicked. The checked row gets a blue border and blue wash. A row that can't be chosen loses its strong border and says why.

### Navigation
Steps are numbered and bold, with their sections nested under the current one. The current page has a blue wash and blue text. At the right of each item sits a count such as 3/8, a tick when it is done, or an amber flag with the number to review.

### Review Note
Amber border and tint, 8px corners. It opens with "Needs review.", says what the source was and what it is now, and ends in one secondary button that settles it. A smaller amber button in the menu leads to the first item to review.

### Entry Walker
This is the signature pattern. A strip of ticks shows how far along the person is: strong blue is current, pale blue is finished, amber needs review and grey is still to do. The question panel holds the entry's name, the choices or fields, and the "Next" and "Previous" buttons, which stay in view. The map beside it is the drawing or the line list, and picking anything there opens its question.

### Finished Page
A white sheet on the canvas, set for reading. A bar above it holds what is blank or needs review, then the print button. Print drops the interface and the sheet's border, and always uses the light colors.

## Do's and Don'ts

### Do:
- **Do** keep to one primary button on a screen, and make it the next piece of work.
- **Do** use the control line for anything that can be typed in or clicked, and the hairline for dividers.
- **Do** back every status color with an icon, a word or a line style.
- **Do** take sizes, spacing and colors from the tokens in `src/styles.css`.
- **Do** check new screens in light and dark, wide and narrow.

### Don't:
- **Don't** add a second accent color or a second typeface.
- **Don't** use amber for errors, tips or emphasis.
- **Don't** make the link to the next section primary while the current one is unfinished.
- **Don't** put a shadow on anything that sits in the page.
- **Don't** shrink a printed drawing's labels below 8 points.
