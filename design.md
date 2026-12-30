# Design

Purpose: the visual direction and the reason behind each choice. Antislop reads this as the design direction.

Direction was written by the agent at the owner's request ("dive in with your picks"), from the owner's brief: clean, modern, sleek, Slice-inspired, iOS feel, all custom components. The owner has not reviewed it yet.

Dial: ENERGY 2 / RHYTHM 2 / MOTION 2

Design read: a personal money app for Indian UPI-era users, in a bold-card language with an iOS feel.

## Identity

- **Paper and ink.** Warm cream background (`#F3EFE6`) with near-black ink (`#16140F`). Reason: money on paper (bills, receipts, passbooks) is the native metaphor, and warm neutrals keep a finance app from feeling clinical.
- **One accent: lime `#C8F03C`.** Used only for the primary action (add button, the save button in a sheet), the safe-to-spend figure, and Penn. Reason: one loud colour means the eye always knows what to do next.
- **Motif: the perforation.** A dotted tear line splits a headline figure from its stub, on the hero card and every bill. Reason: bills are tear-off stubs.
- **Category colour is data.** Ten tile colours identify categories in lists, the donut and the bars. They are not decoration and are not used elsewhere.
- **Semantic colour.** Green means saved or under, red means late or over. Nothing else is green or red.

## Mascot and icon

Penn is a paper receipt with a face: folded corner, two printed lines, torn bottom edge. Reason: the app is a diary of receipts, and the torn edge repeats the perforation motif. Requested by the owner (2026-12-31) as a small mascot that reacts, in the spirit of language-app mascots; the character itself is original.

- Lime body with ink features in both themes, so Penn matches the app icon everywhere.
- Five faces: calm, happy, proud, worried, sleepy. The face and the line Penn says come from the person's real data (`src/lib/mascot.ts`), most urgent fact first. Penn never invents praise or numbers.
- Motion: one hop and wobble when the mood changes or when tapped, plus a blink on tap. No idle loop.
- Appears on Today (with a speech card), in empty states, on the game result and on the loading screen.
- App icon: Penn on ink. Sources are the SVGs in `assets/source`; the PNGs in `assets` are rendered from them.

## Type

- Bricolage Grotesque 600/700 for figures and titles. Reason: its numerals have character at 52px, and amounts are the content.
- Hanken Grotesk 400/500/600 for everything else. Reason: quiet and legible at 12 to 15px.
- Tabular digits on every amount so numbers do not jitter.

## Shape and depth

- Radii have jobs: 12 controls, 20 cards, 30 hero card and sheets. Only the add button is a circle.
- One shadow in the app: the add button. Everything else is flat with a 1px line or a tone change.
- Icons are drawn for this app in `src/ui/Icon.tsx`: a soft body with solid details, 24 grid. No icon library.

## Layout

- One focal figure per screen: safe to spend (Today), still to pay (Bills), spent (Insights), put aside (Savings).
- Section compositions differ on purpose: dark hero card, horizontal bill strip, plain list, typographic note between rules, tinted game row.
- Chart titles are the question the chart answers.

## Motion (each has a purpose)

- Press sink on every control: confirms the touch.
- Sheet slide and scrim: shows the sheet is a layer over the screen.
- Count-up on headline figures: draws the eye to a number that changed.
- Donut turn-in on month change: signals new data.
- Save slip after logging an expense: repeats back what was recorded, so a wrong amount is caught at once.
- Recap pages fade up one at a time: each fact gets its own beat.
- No loops. All motion is skipped when the phone asks for reduced motion.

## Themes

Light and dark, following the phone by default with a manual switch. All text pairs are 4.5:1 or better in both; white glyphs on category tiles are 3.9:1 or better.

## What we avoid

Purple gradients, glass, glow, pill-everything, stat-card rows, decorative badges, emoji, invented numbers, stock icon sets, native widgets.

## Accessibility

Every pressable has a spoken label and a 44px target. Errors are announced. Tabs expose selected state.
