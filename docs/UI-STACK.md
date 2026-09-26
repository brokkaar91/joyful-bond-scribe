# Web UI stack: KokonutUI, Bklit UI, Motion

## Where this applies

**Only in `website/`** (Astro + React islands). The Android app is React Native.
These three libraries render HTML, CSS and SVG in a browser DOM, so none of them
run inside a React Native view. In the app, animation stays on
`react-native-reanimated` and the UI stays on our own components in
`src/components`. Do not add `motion`, `shadcn`, Tailwind or registry components
to the root `package.json`.

## Who does what

| Need | Use | How |
|------|-----|-----|
| Charts, dashboards, KPIs, data visualisation | **Bklit UI** (`@bklit`) | `npx shadcn@latest add @bklit/<slug>` from `website/` |
| Polished interactive UI: hero elements, buttons, AI inputs, animated text | **KokonutUI** (`@kokonutui`) | `npx shadcn@latest add @kokonutui/<name>` from `website/` |
| Plain building blocks (dialog, input, tabs, …) | **shadcn/ui** (`@shadcn`) | `npx shadcn@latest add <name>` from `website/` |
| Animation: enter/exit, layout, hover/tap, dialogs, lists, micro-interactions | **Motion** | `import { motion } from "motion/react"` |

When building new web UI, in this order:

1. Check KokonutUI for a fitting component.
2. For charts and data: check Bklit UI first.
3. For animation: use Motion.
4. Otherwise use a shadcn primitive.
5. Only build a custom component when none of these fit.
6. Keep the one design system (below).
7. No other external UI library without asking Geoff.

Install components one at a time, when a page needs them. Never bulk-install.

## One design system

`website/src/styles/ui.css` maps every shadcn token (`--primary`, `--card`,
`--chart-1`, …) onto the Aurora tokens in `theme.css`, the same palette as the
app (`src/theme/colors.ts`). The site is dark, so `.dark` is the same palette.
So a registry component automatically picks up our colours, DM Sans and radii:

- Use token classes (`bg-primary`, `text-muted-foreground`, `border-border`,
  `bg-card`), never the component's hard-coded palette. For example,
  KokonutUI's `shimmer-text` ships `from-neutral-950`; pass
  `className="from-foreground via-primary to-foreground"`.
- The `rounded-*` classes resolve to the app's radii (12/16/22/28 px).
- Warnings and destructive states are **amber**, never red: `--destructive` is
  the Aurora amber.
- Tailwind utilities are loaded unlayered on purpose, so they win over the
  global `h1`/`h2`/`p` rules in `theme.css` (see the comment in `ui.css`).
- Add a new token only when no Aurora token fits, and add it in `theme.css`
  first.

## Using it in an Astro page

```astro
---
import Base from '../layouts/Base.astro';
import MyIsland from '../components/MyIsland';
import '../styles/ui.css'; // Tailwind + tokens, only on pages that need them
---
<Base title="…" description="…">
  <MyIsland client:visible />
</Base>
```

- Pages that don't import `ui.css` load no Tailwind at all. The existing pages
  build byte-for-byte as they did before this setup.
- Bklit charts measure the DOM and use a web component (NumberFlow). Render
  islands that contain them with `client:only="react"`, otherwise you get a
  hydration mismatch.
- `@visx/*` (Bklit's dependency) is bundled for the server render through
  `vite.ssr.noExternal` in `astro.config.mjs`.

## After every `shadcn add @bklit/…`

Bklit's `chart-context` item ships grey default colours, and the shadcn CLI
writes them into `ui.css` for every chart token that isn't set yet. It also
writes broken `var(----chart-…)` lines into `@theme inline`. `ui.css` therefore
sets **every** Bklit chart token in both `:root` and `.dark`. After an add:

1. Run `git diff src/styles/ui.css`. Remove anything with `oklch(` or `----`,
   and map any genuinely new token onto an Aurora colour in both blocks.
2. Run `npx astro check`. The area-chart item imports `../components/shimmering-text`
   (a path from Bklit's own repo); in this project that import must read
   `@/components/shimmering-text`.

## Animation rules (Motion)

- Only `motion/react`. `framer-motion` appears in `node_modules` only as
  Motion's own internal dependency; never import it directly.
- Animate where it helps someone understand a change: an item added or removed,
  a dialog opening, a page transition, a button press. No decorative animation
  loops.
- Keep it fast: 150–250 ms for UI feedback. Animate `transform` and `opacity`,
  not layout properties (use `layout` for layout changes).
- Always respect reduced motion. Wrap an island in
  `<MotionConfig reducedMotion="user">`, and for effects that aren't transforms
  (such as a shimmering gradient), render a static version when
  `useReducedMotion()` is true.

## Claude Code tooling (project scope)

| What | Where | Source |
|------|-------|--------|
| shadcn MCP (browse and search all three registries) | `.mcp.json` → `shadcn` | `npx shadcn@latest mcp init --client claude`, pointed at `website/` through the `mcp:shadcn` script, because `shadcn mcp` reads `components.json` from its working directory |
| Motion MCP (docs, examples; Motion+ after sign-in) | `.mcp.json` → `motion`, `motion-plus` | Motion AI Kit (`npx motion-ai`, scope Project, agent Claude Code): hosted servers, no token |
| Motion skill and `motion-reviewer` agent | `.claude/skills/motion/`, `.claude/agents/` | Motion AI Kit |
| Bklit UI skill | `.claude/skills/bklit-ui/`, `skills-lock.json` | `npx skills add bklit/bklit-ui` (only the `bklit-ui` skill; the other skills in that repo are for its own contributors) |

The Bklit skill runs `npx shadcn@latest info --json` from the repo root. That
command must run in `website/` (`npx shadcn@latest info --json -c website`).

## Test page

`npm run dev` in `website/`, then open <http://localhost:4321/dev/ui-smoke>.
It shows one KokonutUI component, one Bklit chart and one Motion list. The page
lives in `src/dev/` and is registered only for `astro dev`, so it is never
part of a build.
