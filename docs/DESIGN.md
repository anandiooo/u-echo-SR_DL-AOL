# echo — design system (code rules)

Source: Figma "1. Design system" (variables `echo/primitives`, `echo/semantic`; text styles `echo/*`; effect styles `echo/shadow-*`).
Mood: fun, professional, warm, human. Light beige background.

## Colors — use semantic tokens only
| Token | Value | Use |
|---|---|---|
| `bg/page` | #F5EFE4 beige | page background |
| `bg/surface` | #FBF8F2 | light cards |
| `bg/muted` | #C9F2DE mint | tinted cards, chips, step numbers |
| `bg/highlight` / `bg/warm` | #FFE9A6 butter | tinted cards, highlighted table rows |
| `bg/inverse` | #0F2A22 deep green | voice blocks (generating, result) |
| `text/primary` | #0F2A22 | all text |
| `text/secondary` | #4C5E55 | supporting text |
| `text/accent` | #007C54 emerald | key word, small labels, numbers on light bg |
| `text/link` | #006343 emerald/700 | text links (label-sm, underlined) |
| `text/on-primary` | #FFFFFF | labels on emerald buttons |
| `text/on-dark` | #F5EFE4 | text on dark cards |
| `text/highlight-on-dark` | #FFC21A sunflower | score on dark cards |
| `action/primary` | #007C54 emerald | ONE main button per screen |
| `action/strong` | #0F2A22 | secondary emphasis buttons |
| `wave/original` | #C9F2DE mint | user's recording waveform (on dark) |
| `wave/ai` | #FFC21A sunflower | AI waveform (on dark) |
| `wave/pending` | #334A43 | bars not generated or played yet (on dark) |
| `text/secondary-on-dark` | #C9F2DE | supporting text on dark cards |
| `action/primary-pressed` | #006343 | hover/pressed main button |
| `status/success-text` / `-bg` | #007851 / #C9F2DE | success chip |
| `status/error-text` / `-bg` | #B3261E / #FBE1DC | errors |
| `status/recording` | #D23A2C | recording state only |
| `border/default` | #D5D2C8 | 1 px borders |

Rules: sunflower is never text on beige (fails contrast) — only on dark cards or as a fill with dark text. All text must pass WCAG AA (4.5:1). `text/accent` on mint is only 4.3:1: use `text/primary` there.

## Typography
Headings/quotes: **Besley SemiBold** (italic for one accent word). UI/body: **Onest** (Regular, Medium, SemiBold). Both come from the `@fontsource` packages, not Google Fonts, so they work without internet.
| Style | Size / line-height | Notes |
|---|---|---|
| display | 72 / 104% | tracking −3%, one per page (Home, About) |
| heading-1 | 48 / 112% | tracking −2%, page title |
| heading-2 | 36 / 118% | tracking −1.5%, section titles |
| heading-3 | 22 / 130% | card titles |
| quote | 22 / 140% Besley italic | sample text |
| body-lg | 18 / 155% | intros |
| body | 16 / 155% | default |
| body-sm | 14 / 150% | captions |
| label / label-sm | 16 / 13 Onest SemiBold | buttons |
| chip | 14 / 20px Onest SemiBold | chips, section numbers |
| overline | 12, tracking 8% | small caps labels |

## Spacing, radius, shadow
- Spacing scale only: 4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 80 · 96.
  Gaps show what belongs together, so each level is clearly bigger than the one inside it:
  4–8 a title and its text · 12–16 parts of one group · 24 cards in a grid · 32 between groups · 40 card header → steps · 64 hero → studio card · 96 between page sections.
- Icons: 16 px inline or inside 32 px bubbles · 20 px inside 40 px circles.
- Radius: sm 8 · md 16 · lg 24 (cards) · xl 40 (studio card) · full (pills, buttons).
- Shadows (ink-tinted, not black): `shadow-sm` on light cards, `shadow-lg` on the studio card.
- Borders: 1 px `border/default`.

## Layout
Every page section starts with a heading-2. Running text is at most `size/intro` (640 px) wide. At two columns, an odd last card takes the full row.
12-column grid, 1200 px content, 24 px gutter, 120 px side margin at 1440.
Widths: 12 col 1200 (sections) · studio card 1000, centered (Home: all steps, generating, result) · 6 col 588 (two-up) · 4 col 384 (three-up) · 3 col 282 (four-up).
Breakpoints: tablet 768 (8 col, 48 margin) · mobile 375 (4 col, 16 gutter, 24 margin, everything stacks).

## Components
- **Button**: Primary (emerald, white label) · Strong (ink) · Secondary (ink outline) · Quiet (border outline). Pill shape, label = verb.
- **Chip**: Neutral · Accent · Success · Error. Not clickable.
- **ChoiceChip**: small button with an ink outline (sample sentences, rating). Pressed = ink fill. Rule: outlined or filled pill = clickable, flat gray or tinted pill = label.
- **Disclosure**: a card that hides details until opened. The note under the title says what is inside.
- **Diagram**: shows an SVG from `docs/diagrams/`. Scrolls sideways on small screens.
- **TextLink**: `text/link`, underlined. A page link, an outside link or a button. Use it for every text link. Its tap area is taller than the text. `inline` keeps the size of the sentence around it.
- **Eyebrow**: small outlined pill with the logo mark, above a page title.
- **Stepper**: Done (check, one-line summary) · Active (number, mint panel) · Upcoming (icon, hint).
- **ProgressBar**: step progress and character count.
- **TextArea**: Default · Error · Disabled, with counter.
- **DataTable**: scrolls sideways on small screens instead of squeezing its text (`size/table`, `size/table-wide`).
- **Footer**: dark panel on every page with the logo and two links.
- **Brand**: the name "echo" inside a sentence, in the logo typeface. Use it instead of plain text.
- **Select**: pill button reading "Label: value", opens a list. Chosen option has a check, highlighted option is mint.
- **SegmentedControl**: Original / AI voice, on dark.
- **Card**: surface, lg radius, 24 padding, shadow-sm.
- **PlayButton**: Small 30 · Large 56, circular, needs aria-label.
- **RecordButton**: Idle (emerald, mic) → Recording (red, stop, timer, live waveform) → Done (ink, play, "Sounds clear"). Space/Enter toggles.
- **Reading along** (step 1, while recording): words of the passage turn `text/accent` once heard, the chip counts them, and one line in the record box shows the newest words (not settled yet: `opacity-tentative`) and the delay.
- **Nav**: logo lockup left, links + "Try it" right, full content width.
- **Logo**: dot + two arcs (voice + echo). App icon = sunflower/mint on deep green rounded square.

## Motion
- Tokens: `--motion-fast` 150 ms (press, hover), `--motion-base` 250 ms (state change), `--motion-slow` 500 ms (content arriving). `--ease-out` for movement, `--ease-spring` for presses and pops.
- Press shrinks to 95%. Buttons lift 2px on hover (`motion-lift`), round controls grow (`motion-grow`). Static cards never react to hover.
- Looping motion only while recording or generating. Numbers never count up: the real value is shown at once.
- A box that changes size uses `Morph`: the real box glides to its new shape and what's below moves with it. Swapped content never fades to blank, because that reads as a flash.
- Moving to a step or section puts it in the middle of the screen (`glideToCenter`). If it is taller than the screen, its top lines up instead.
- Reduced motion turns all of it off.

## Voice & tone
Short, warm, plain. "Your voice is ready." not "Voice synthesis completed successfully." Errors say what happened + what to do.
