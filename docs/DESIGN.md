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
| `bg/inverse` | #0F2A22 deep green | voice cards (hero, result, loading) |
| `text/primary` | #0F2A22 | all text |
| `text/secondary` | #4C5E55 | supporting text |
| `text/accent` | #007C54 emerald | key word, small labels, numbers on light bg |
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
Headings/quotes: **Besley SemiBold** (italic for one accent word). UI/body: **Onest** (Regular, Medium, SemiBold).
| Style | Size / line-height | Notes |
|---|---|---|
| display | 72 / 104% | tracking −3%, one per page (Home, About) |
| heading-1 | 48 / 112% | tracking −2%, page title (Loading, Result) |
| heading-2 | 36 / 118% | tracking −1.5%, section titles |
| heading-3 | 22 / 130% | card titles |
| quote | 22 / 140% Besley italic | sample text |
| body-lg | 18 / 155% | intros |
| body | 16 / 155% | default |
| body-sm | 14 / 150% | captions |
| label / label-sm | 16 / 13 Onest SemiBold | buttons, chips |
| overline | 12, tracking 8% | small caps labels |

## Spacing, radius, shadow
- Spacing scale only: 4 · 8 · 12 · 16 · 24 · 32 · 40 · 48 · 64 · 80 · 96.
  96 between page sections · 32 inside a section · 24 card padding and grid gap · 8–16 inside components.
- Radius: sm 8 · md 16 · lg 24 (cards) · xl 40 (big voice cards) · full (pills, buttons).
- Shadows (ink-tinted, not black): `shadow-sm` on light cards, `shadow-lg` on dark voice cards.
- Borders: 1 px `border/default`.

## Layout
12-column grid, 1200 px content, 24 px gutter, 120 px side margin at 1440.
Widths: 12 col 1200 (sections) · 8 col 792 (result/loading cards) · 6 col 588 (two-up) · 4 col 384 (three-up) · 3 col 282 (four-up).
Breakpoints: tablet 768 (8 col, 48 margin) · mobile 375 (4 col, 16 gutter, 24 margin, everything stacks).

## Components
- **Button**: Primary (emerald, white label) · Strong (ink) · Secondary (ink outline) · Quiet (border outline). Pill shape, label = verb.
- **Chip**: Neutral · Accent · Success · Error. Not clickable.
- **Card**: surface, lg radius, 24 padding, shadow-sm.
- **PlayButton**: Small 30 · Large 56, circular, needs aria-label.
- **RecordButton**: Idle (emerald, mic) → Recording (red, stop, timer, live waveform) → Done (ink, play, "Sounds clear"). Space/Enter toggles.
- **Nav**: logo lockup left, links + "Try it" right, full content width.
- **Logo**: dot + two arcs (voice + echo). App icon = sunflower/mint on deep green rounded square.

## Voice & tone
Short, warm, plain. "Your voice is ready." not "Voice synthesis completed successfully." Errors say what happened + what to do.
