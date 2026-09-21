# PauseLoop8 — design reference (Dawn theme)

This folder is the visual source of truth for the app and website. It is an export of the PauseLoop8 design canvas.

- `screens/` — rendered images (JPG, 2x) of every screen. Use these to see what a screen must look like.
- `source/` — the original design files (`.dc.html`). They are HTML with inline CSS: read them for exact values
  (colors, font sizes, radii, spacing, copy). `{{...}}`, `<sc-for>` and `<sc-if>` are template syntax of the design tool,
  not code to copy. Rebuild the screens as React Native components; do not embed these HTML files in the app.
- Fonts: Lexend (Google Fonts / @fontsource/lexend).
- `fig8.py` — the exact geometry of the figure 8 (parametric points, SVG path, logo mark). Port `points()` to TypeScript for react-native-svg.
- The pause animation is CSS in the design files (see the `f8-*` keyframes in `source/Dawn-P1-Pauze.dc.html`): stroke draw 8 s linear, dot along the same path 8 s linear, lobe glows, In/Out pills. Recreate it with Reanimated, one shared clock.

## Screen map (ID → file → SPEC.md section)
| ID | Screen | File |
|---|---|---|
| DS | Design system (tokens, components) | Dawn-DS-Designsystem |
| O0 | Welcome | Dawn-O0-Welkom |
| O1 | What do you want back? | Dawn-O1-Doel |
| O2 | More time for | Dawn-O2-Tijd |
| O2b | Your own mind (AI) | Dawn-O2b-AI |
| O3a | Accessibility disclosure | Dawn-O3a-Toegankelijkheid |
| O3b | Permissions | Dawn-O3b-Toestemmingen |
| O4 | Apps & budget | Dawn-O4-Apps |
| O4b | If nothing changes (years) | Dawn-O4b-Years |
| O5 | Done | Dawn-O5-Klaar |
| P1 | The Pause (the animated figure 8) | Dawn-P1-Pauze |
| P1n | The Pause · night variant | Dawn-P1n-Night |
| P2 | Budget used | Dawn-P2-Budget-op |
| P3 | What are you looking for? | Dawn-P3-Behoefte |
| P4 | Alternative | Dawn-P4-Alternatief |
| P5 | Intention | Dawn-P5-Intentie |
| P6 | Hard block screen | Dawn-P6-Hard-block |
| T1 | Think first | Dawn-T1-Think-first |
| T2 | Think timer | Dawn-T2-Think-timer |
| A1 | Today | Dawn-A1-Vandaag |
| A2 | Week | Dawn-A2-Week |
| A3 | Your path | Dawn-A3-Pad |
| A4 | Settings | Dawn-A4-Instellingen |
| A5 | Modules | Dawn-A5-Modules |
| A6 | Time back | Dawn-A6-Time-back |
| A7 | Weekly report | Dawn-A7-Weekly-report |
| A8 | Your circle | Dawn-A8-Circle |
| N1 | Nudges (notifications) | Dawn-N1-Nudges |
| N2 | Nudge settings | Dawn-N2-Nudge-settings |
| F1 | Feed filter | Dawn-F1-Feed-filter |
| F2 | Pause together | Dawn-F2-Together |
| F3 | Deep Pause | Dawn-F3-Deep-tide (file name is historical) |
| H1 | Hard block rules | Dawn-H1-Hard-block-rules |
| L1 | Awareness library | Dawn-L1-Awareness |
| LP | THE 8: animation spec, 5 key frames, logo mark | Dawn-LP-Loop |
| WEB | Website desktop / mobile | Web-Home, Web-Home-Mobile |

## Not yet designed (build from SPEC.md in the same style)
- Night variant of P2/T1 (P1n exists — use it as the model).
- O4c Firmness and O4d Circle invite in onboarding — reuse the segmented/tile components.
- OEM battery guidance screen, paywall, subscription disclosure.

## Notes
- Website pricing in Web-Home (Free/Pro/Student) is a placeholder; the final model is decided before phase 6 (SPEC.md §11).
- Some onboarding copy says "Step x of 5"; adjust the count when O4c/O4d are added.
