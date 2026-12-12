# VirtualLanes

A phone-first bowling companion (PWA). Five modes; the recorded ones share one history:

- **Bowl-off** — bowl your real frames and compete against a chosen, simulated rival, frame by frame.
- **Journal** — record your real shots (what you saw → decided → happened) to sharpen your lane read.
- **Trace** *(coming soon)* — film a shot; auto-track the ball for laydown, breakpoint, pocket and speed.
- **Roll sim** *(beta)* — simulate one shot down an oil pattern: compare balls, surfaces and drillings side by side, with theory demos (pearl vs solid, pin up vs down…). A rough estimate, clearly labelled.
- **Form** *(coming soon)* — film your approach; on-device pose tracking reads swing plane, posture and footwork, step by step.

See **[docs/product-direction.md](docs/product-direction.md)** for the full vision, architecture, and the
simulation model (rev rate + ball speed are the causal levers; conditions, oil breakdown, ball changes).

## Stack

SvelteKit + TypeScript, `adapter-static` (offline-first SPA), deployable to any static host
(Cloudflare Pages / Netlify / a VPS). No backend in v1 — everything is local (localStorage).

## Develop

```bash
pnpm install
pnpm dev            # http://localhost:5173  (add --host to test on your phone)
pnpm build          # static build → ./build
pnpm preview        # serve the production build
pnpm check          # type-check
```

## Layout

- `src/lib/engine/` — the simulation + scoring engine (typed; ported from the original Python lib)
- `src/routes/` — `+page` launch mode-picker, and `bowloff` / `journal` / `trace` / `form` / `history` / `settings` tabs
- `landing/` — static landing page, deployed to GitHub Pages by `.github/workflows/pages.yml`
- `prototype/` — throwaway HTML prototypes (bowl-off UX + engine, `trace.html` ball-track, `form.html` pose-track)
- `reference/` — the original Python `virtual_lanes` library + tests, kept as the canonical scoring reference

## How it is made

VirtualLanes is Michael Borck's idea, made with the help of generative AI models. He isn't an expert programmer and doesn't claim to be: he comes up with the ideas, brainstorms and talks each feature through, directs the work, tests it at the lanes, and reviews and approves what goes in. The AI writes most of the code, tests and text under his direction. Type checks, tests and a build run on every push. [AI-USE.md](AI-USE.md) says who does what and how the work is checked.

## License

MIT — see [LICENSE](LICENSE).
