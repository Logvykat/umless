# Umless — Agent Guide

> Read this whole file before writing any code. It will save you and the user from
> a lot of avoidable rework.

---

## ⚠️ Critical: this is NOT the stack you know

This project uses bleeding-edge versions of everything. **APIs, conventions, and file structures may differ from your training data.** Specifically:

- **Next.js 16.2.1** — App Router, Turbopack-first. Has breaking changes from Next 14/15.
- **React 19.2.4** — new APIs around `use`, server actions, async transitions.
- **Tailwind v4** — uses `@import "tailwindcss"` (not `@tailwind` directives). Tokens live in `@theme inline` blocks. PostCSS-based, **no `tailwind.config.ts`** — config is in CSS.
- **shadcn 4** with **Base UI** primitives (`@base-ui/react`) — **not Radix**. Component APIs differ.
- **`base-nova` shadcn style** — newer style variant; classic shadcn examples may not apply.

Before writing any code that touches these, **read the relevant guide in `node_modules/<package>/dist/docs/`**. Heed deprecation notices. When in doubt, check the local docs over training-data muscle memory.

---

## What is Umless

A free, browser-based speech practice tool. The user records a speech (Toastmasters 5/6/7-minute milestones), and after they stop, the app analyzes the transcript for filler words, pauses, and pacing. No signup, no install, no payment.

It's a portfolio piece for a designer. Quality of design and code matters more than feature breadth.

**v1 hard constraints — do not violate without explicit user instruction:**
- English only (filler dictionary is English-specific)
- Toastmasters milestones hardcoded at 5/6/7 minutes
- Post-session analysis only — **not** live transcription
- Pause / resume supported
- All processing client-side. No server stores audio or transcripts.
- Transcription by Whisper (`whisper-base.en`, about 80 MB) running on the device through `@huggingface/transformers`. Not the Web Speech API: in our test Chrome wrote down 2 of 7 ums, Whisper with a filler-heavy example prompt 5 of 7

---

## Stack snapshot

| Layer            | Choice                                              |
|------------------|-----------------------------------------------------|
| Framework        | Next.js 16.2.1 (App Router, `src/app/`)             |
| Runtime          | React 19.2.4                                        |
| Language         | TypeScript 5 (strict)                               |
| Styling          | Tailwind v4 (PostCSS, `@theme inline` in CSS)       |
| Component system | shadcn 4 (`base-nova` style) on Base UI             |
| Icons            | `lucide-react`                                      |
| Animation utils  | `tw-animate-css`, CVA + `clsx` + `tailwind-merge`   |
| Package manager  | npm                                                 |
| Deploy           | Vercel                                              |
| Path alias       | `@/*` → `./src/*`                                   |

---

## File structure

```
src/
  app/
    layout.tsx         Root layout, font wiring
    page.tsx           Single home page (state machine: landing | recording | results)
    globals.css        Tailwind v4 entry + tokens (@theme inline)
  components/
    ui/                shadcn primitives (Button, etc.) — generated, edit with caution
    [feature]/         Feature-scoped components (timer/, recording/, results/, ...)
  lib/
    utils.ts           cn() helper, etc.
  hooks/               Custom React hooks
components.json        shadcn config (style: base-nova, baseColor: neutral)
CLAUDE.md              → @AGENTS.md (re-export, do not edit)
AGENTS.md              This file
```

**Shared parts:** the second copy of something is a warning, the third becomes a component. If a call site has to restyle a `ui/` component (size, shape, shadow), add a variant instead. Things that exist once (ring, voice field, hero) need no parent.

**Convention:** feature-scoped components live in `src/components/<feature>/`. Reusable primitives stay in `src/components/ui/`. Don't flatten.

---

## Design pipeline & sources of truth

**Until launch, code leads.** The design is being polished in code, and Figma catches up in one pass before launch, on a new page next to the original designs. Don't "correct" code to match Figma until then. After that it goes back to Figma-first: code follows design.

| For...                        | Source of truth                                    |
|-------------------------------|----------------------------------------------------|
| Design decisions, new tokens  | **Figma** (file: `fOb93S5nOD4oM5GkmlOL00`)         |
| What's running in the app     | **`src/app/globals.css`**                          |
| Custom component behavior     | **The component code itself** (commented inline)   |

When Figma and code disagree:
- For **design intent** (what something *should* be) — Figma wins again after the sync. Until then, code.
- For **what's shipped** (what's actually rendered) — code wins. Don't pretend Figma matches if it doesn't.
- Document drift in code comments where it lives, not in a separate doc.

When you (the agent) need design context, use the Figma MCP tools:
- `Figma:get_design_context` for layout / specs
- `Figma:get_screenshot` for visual reference
- `Figma:get_variable_defs` for tokens (pass `nodeId` to scope to a component)

Avoid `figma_take_screenshot` from Console MCP — payload often exceeds limits.

---

## The user journey (v1)

A single-page state machine. **No separate `/app` route, no separate idle/landing.** The landing page IS the entry to recording.

```
landing  ──(hit record)──►  recording  ──(hit stop)──►  results
   ▲                                                       │
   └────────────────(go again — same page)─────────────────┘
```

**State details:**

- **landing** — hero, value props, big "hit record" CTA. Functions as the breath moment.
- **recording** — timer ring, voice modulation visual, pause/stop/restart controls.
- **results** — the ring and its three buttons stay as they are and move up; the results follow below. A heading that says what the ring shows ("Under 5 minutes", "Right on time", "Over 7 minutes") with one line of context, the landing page's feature cards (pace, filler words, pauses), filler pills with counts in descending order, the transcript with fillers highlighted in an outlined full-width block, "New take" and "Back to home", and the footer. If there is nothing to analyse, the heading says why instead. The logo works everywhere: it scrolls up on the landing page and asks before discarding a running take.
- **between recording and results** — on stop, the three buttons turn into new ones in place: start over stays (and asks first if the take isn't saved), stop → play / pause, discard → save (a WAV, since QuickTime can't open Chrome's WebM). They work right away. Meanwhile the ring and the final time stay still, the voice dots rest, and a labelled line fills up below (`analysis-progress.tsx`); loading the model and listening share that one line. After 10 seconds a small note explains the wait. Don't rewind the ring or the clock here: people took it for a new recording. When the line is full, the ring moves up (FLIP in `recording-stage.tsx`).

An earlier version with a dark waveform bar instead of the ring lives on the `option-player-bar` branch.

**Mic permission:** browser prompts on first hit-record. If denied, the landing page surfaces a denied state inline (no separate route, no separate screen). The user can retry from there.

**Visual continuity:** the timer is the spine — it's present in landing (idle), recording (active), and results (settled). Surrounding content fades around it. This is intentional; don't break it.

---

## Bespoke components

Two non-shadcn components carry the product's identity. Logic lives in the component code itself, not in a separate doc — see comments inline. Figma is the source of truth for the visuals.

### Timer (the spine)

The circular timer is present across all three states (landing, recording, results). It carries the Toastmasters milestones and never disappears — surrounding content reconfigures around it.

- **Behavior:** counts up from `00:00`, visible from the start. Milestone marks at **5:00 / 6:00 / 7:00** are visible from frame one (not progressively revealed). Format `MM:SS` for v1; sub-second precision is a polish-pass decision.
- **Milestone semantics:** 5min = minimum acceptable, 6min = ideal, 7min = hard ceiling. **Monochrome only**, no green / yellow / red. All milestone dots, large and small, are grey until reached and dark after. Reaching a milestone makes its marker spring up and stay slightly larger; nothing else moves.
- **States:** idle (paused, no animation), recording (active), results (plays the take back).
- **Playback** (`src/components/results/ring-playback.tsx`): the recorded dots stay untouched; a small circle travels inside the ring, clear of the band, swelling slightly with the voice. It only shows while listening (paused midway included). Click the band or drag the circle to jump. Same scale and marks as while recording: never rescale to the take, so a short take is honestly short.
- **Implementation note:** `src/components/recording/`. Track, markers and labels are SVG; the dithered progress is a canvas whose dot grid stays still while dots grow in behind the edge. Segment lengths are proportional to time, so the edge moves at constant speed (Figma still draws the last two longer).
- **Restyled** from the earlier prototype — see Figma file (user provides the node when building).

### Dotted hero pattern (modulation surface)

The dotted background pattern serves a dual role:
- **Idle / landing:** decorative, static, low opacity.
- **Recording:** the dots are **driven by the live voice**, by opacity only; they never move or resize. Loudness surfaces in soft, uneven patches of a drifting noise field, never in visible circles. In silence the dots are nearly invisible. The clearing around the ring has an uneven edge where dots thin out one by one, never a clean circle. This is the entire voice modulation visualization for v1. There are **no bars**.

- **Input:** RMS level from a Web Audio analyser (`useMicLevel`), mapped from dBFS to 0-1.
- **Output:** `src/components/recording/voice-field.tsx`. Tuning values (rest and voice opacity, patch size, drift, delay, attack / release) are the constants at the top of the file.
- **Performance:** one canvas, repainted per frame and skipped entirely at rest. Don't animate dots as individual DOM or SVG elements. With reduced motion on, the field stays still.

### Results reveal

Results use the landing page's reveal (`useScrollReveal`, `reveal-up`): the heading comes in as the ring settles, the rest as it scrolls into view. The three card numbers count up once, when they scroll into view (`count-up.tsx`). That is the only extra motion here; don't animate the pills' counts or the transcript highlights.

### Share and privacy

- **Share** (`share-button.tsx`): on touch devices it opens the device's own share menu, elsewhere a dialog with the preview card and the link. The card is `src/app/opengraph-image.png`: the tagline, voice dots, and a pill in the banner's gradient.
- **Privacy** (`privacy-dialog.tsx`): a dialog, not a page, because the footer also sits under the results and leaving would lose the take. Its text describes what the code does. Adding analytics, storage or another outside request means changing the text too.

- **Feedback** (`footer.tsx`): an email link, not a form, because a form needs a server. The address comes from `NEXT_PUBLIC_FEEDBACK_EMAIL` (`.env.local` locally, project settings on Vercel) and stays out of this public repo. Without it the link is hidden.

### Speech analysis (results)

`useSpeechAnalysis` drives a worker (`src/lib/analysis/transcriber.worker.ts`) and turns its transcript into numbers (`src/lib/analysis/`).

- **Loading:** the model starts loading quietly when recording starts (not with data saver on), so it's usually ready by the end. The browser caches it.
- **The example prompt matters.** Without it Whisper drops hesitations entirely. Don't remove or tidy `EXAMPLE`.
- **"um / uh" is one filler.** Neither people nor the model tell them apart reliably.
- **Ambiguous words are matched narrowly** ("like", "so", "you know"). Missing one is better than flagging "I like cooking".
- **Not English, or silent:** the model returns next to nothing for other languages. Fewer than 45 words per spoken minute shows "Was that English?" instead of numbers; no speech at all shows "We didn't hear you".
- **Repetition loops are dropped** (`loops.ts`): on speech it can't follow, Whisper may repeat itself endlessly, which once counted as 51 fillers.
- **Pauses come from the audio, not the transcript:** silences of 1 second or more between the first and last word.
- **Copy:** never say "download"; nothing is installed. The Whisper explanation lives in the landing page's pill only, not on the waiting or results screens. Results say "we heard", since some fillers are missed.

### Auto-hide controls (recording state)

Start over / stop / discard controls fade out after 4 seconds of inactivity during recording and return on any pointer or key activity (`useIdle`). They use the landing page's reveal motion (12px, 450ms), but symmetrically: the middle button returns first, both sides 80ms later, and all three leave together. The top bar hides and returns with them (`body:has(…)` in `globals.css`); the ring sits in the exact centre of the window either way, so it never moves. Start over and discard pause first, then ask for confirmation.

---

## Tokens & styling conventions

Tokens live in `src/app/globals.css` in a 4-layer architecture derived from Figma JSON exports in `src/styles/tokens/`.

**Layer structure (all in `:root`):**

1. **Layer 1A — color primitives:** raw hex literals (`--neutral-50` … `--neutral-950`, `--red-*`, `--amber-*`, `--green-*`, `--white`, `--black`). Never referenced in components directly.
2. **Layer 1B — alpha primitives:** `--alpha-white-0` … `--alpha-white-100` and `--alpha-black-0` … `--alpha-black-100` as `rgba()` values. Note: alpha-black base is `#0A0A0A` (neutral-950), not `#000000`.
3. **Layer 1C — spacing + radius primitives:** `--space-raw-*` (px values) and `--radius-raw-*`. Used only as the target of Layer 3/4 aliases; never used in components.
4. **Layer 2 — brand aliases:** `--brand-neutrals-50` … `--brand-neutrals-950` → `var(--neutral-*)`. Use these in Layer 3 definitions, not in components.
5. **Layer 3 — semantic tokens:** shadcn tokens (`--background`, `--primary`, `--muted`, etc.), sidebar tokens, typography CSS vars (`--font-size-heading-1`, `--line-height-heading-1`, etc.), and unofficial state tokens. These are what components should reference.
6. **Layer 4 — product tokens:** `--page-surface`, `--nav-bg`, `--nav-border`, `--dot-pattern`, `--timer-track`, `--card-surface`, etc. These are the app-specific surface tokens.

**Dark theme:** the `.dark` block in `globals.css` overrides Layers 3 and 4 with the values from `semantic.dark.tokens.json`, apart from the lines marked "tuned". `src/lib/theme.ts` sets the class before the first paint: the system's theme, until someone picks one (kept in localStorage). The banner looks the same in both themes: the one spot of colour in Umless (`--acid-*`), a soft gradient under fine grain. No dots there: the dot patterns belong to the ring and the voice. Outside the banner it only appears on the share card's pill; keep it out of the rest of the app. The footer is dark in light mode and mid-grey in dark mode; its links and wordmark are light in both (`footer-bg`, `wordmark-dot`, `on-dark`). Canvases read their colour when they paint, so they must repaint on a theme change (`onThemeChange`). Body text under a heading uses `text-copy`, icon circles `bg-icon-bubble`. Never use `bg-white` or a raw black in components.

**`@theme inline` exposure:**
- Only Layer 3 + Layer 4 tokens are exposed as Tailwind utilities — primitives are intentionally excluded.
- `--color-*` → `bg-primary`, `text-muted-foreground`, `bg-page-surface`, etc.
- `--spacing-*` → `p-xs`, `gap-md`, `mt-xl`, etc. (named scale, not numeric)
- `--radius-*` → `rounded-sm`, `rounded-md`, `rounded-full`, etc.
- `--shadow-*` → overrides Tailwind's shadow defaults with design-system values
- `--text-*` + `--text-*--line-height` → typography composite utilities
- **Important:** `@theme inline` variables are baked into generated CSS at build time. They are NOT retained as runtime CSS custom properties — `getComputedStyle(document.documentElement).getPropertyValue('--spacing-xs')` returns empty string. This is expected Tailwind v4 behavior, not a bug.

**Rules of engagement:**
- Use Layer 3 semantic tokens (`bg-primary`, `text-muted-foreground`) by default.
- Use Layer 4 product tokens for surfaces (`bg-page-surface`, `bg-nav-bg`).
- **Page background uses `bg-page-surface`, not `bg-background`** — intentional, do not "fix" it.
- Avoid hardcoded hex in components. If a value isn't in the token system, add it to `globals.css` first.
- Primary buttons rise on hover (`hover-lift`, built into the default variant): lighter surface, 1px up, deeper shadow. No outlines on hover; an outline means keyboard focus.
- For component variants, use CVA — there are existing patterns in `src/components/ui/` to mirror.
- `--color-brand-800`, `--color-brand-100`, `--color-grey-300`, `--color-border-3`, `--shadow-lg-default` are **removed** — they no longer exist. Use `bg-primary`, `bg-muted`, `text-ring`, `border-ring`, `shadow-lg` respectively.

**Known gaps (documented, not bugs):**
- Footer (`src/components/landing/footer.tsx`) uses `text-[#f5f5f5]` and `text-[#f5f5f5]/60` — these are on a permanently-dark `bg-primary` section where light-mode semantic tokens don't map cleanly. Pre-existing design gap; not a migration error.
- Geist font import is pending removal from `layout.tsx`.

---

## Fonts

| Role                  | Font          | Wired in code?              |
|-----------------------|---------------|-----------------------------|
| Body / paragraph      | Inter         | ✅ as `--font-sans`                        |
| Headings + buttons    | Space Grotesk | ✅ as `--font-display` (surfaced in @theme) |
| ~~Numerical accents~~ | ~~Geist~~     | ❌ pending removal from `layout.tsx`        |

Loaded via `next/font/google` in `src/app/layout.tsx`.

---

## Run commands

```bash
npm run dev      # Turbopack dev server
npm run build    # Production build
npm start        # Run production build
npm run lint     # ESLint
```

---

## Current state (as of last update)

- Next.js scaffold complete on Next 16 / React 19 / Tailwind v4 / shadcn 4 + Base UI
- Token system fully migrated to 4-layer architecture in `globals.css` (derived from Figma JSON exports in `src/styles/tokens/`)
- Inter wired as `--font-sans`; Space Grotesk now surfaced as `--font-display`; Geist pending removal from `layout.tsx`
- Basic timer component generated by Claude Code (not yet final — will be regenerated against the restyled Figma spec)
- Landing page: not yet built (designs done in Figma)

## Immediate next milestone

1. Surface Space Grotesk in `@theme` and apply to headings + buttons
2. Remove Geist imports from `layout.tsx`
3. Build the landing page from Figma
4. Regenerate the timer component against the restyled Figma spec
5. Wire the dotted hero pattern + audio-level → opacity modulation

---

## Working with this user

- **Push back, don't pile on.** The user prefers honest disagreement over reflexive agreement. If a request looks like scope creep, a wrong abstraction, or a regression, say so clearly with reasoning.
- **No emoji or excessive enthusiasm.** Match the tone of this doc.
- **Iteration is the process.** Earlier approaches that get superseded aren't failures — pivots are expected. Don't be self-critical about superseded work.
- **One artifact-producing chat at a time.** Side conversations are for discussion only. Avoid creating files in parallel sessions.
- **The Kitchen** is the user's Substack blog. The journey log captures raw material for it; build sessions occasionally surface "Kitchen-worthy" moments worth flagging.

---

## Don't do these things

- Don't use `tailwind.config.ts` — Tailwind v4 doesn't use it. Tokens go in CSS.
- Don't add new top-level routes for v1. Everything is one page with state.
- Don't bring in Radix — this project uses Base UI through shadcn 4.
- Don't write live-transcription code — v1 is post-session analysis only.
- Don't add features outside v1 scope (multi-language, custom milestones, AI feedback) without explicit user direction.
- Don't claim Figma matches code without verifying. Don't claim code matches Figma without verifying.
- Don't add hardcoded hex values in component files. Push through tokens.
- Don't "fix" `bg-page-surface` to `bg-background` on the body — the divergence is intentional.
