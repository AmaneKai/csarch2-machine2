# Machine 2: Binary 32-bit Floating-Point Machine

CSARCH2 Simulation Project 2 (Term 1, AY 2026-2027). A web app for IEEE 754 binary
single-precision conversion, rounding and arithmetic.

## Tech Stack

| Layer               | Technology                                            |
| :------------------ | :---------------------------------------------------- |
| **Package Manager** | Bun 1.1+ (never npm/yarn). Node.js 22+ for tooling    |
| **Build**           | Vite                                                  |
| **UI**              | Svelte 5 (runes for state)                            |
| **Language**        | TypeScript, `strict` on                               |
| **Styling**         | Tailwind CSS v4 (`@tailwindcss/vite`)                 |
| **Animation**       | anime.js v4                                           |
| **Tests**           | Vitest (core logic). Playwright optional, screenshots |
| **Type check**      | svelte-check + tsc                                    |
| **Lint / Format**   | Biome                                                 |
| **Hosting**         | GitHub (source) + Cloudflare Pages (deploy `dist/`)   |

Not used: Zod, Zustand, TanStack, SvelteKit. A static one-page app with no server does not need them.

## Documentation Index

- [Specifications](./docs/SPECIFICATIONS.md): what we must build (from the course PDF)
- [Contributing](./docs/CONTRIBUTING.md): workflow, kanban board, code standards, tests
- [Infrastructure](./docs/INFRASTRUCTURE.md): CI/CD and deployment

## Quick Setup

```bash
bun install
bun run dev
```

## Commands

| Command                | Purpose                                                             |
| :--------------------- | :------------------------------------------------------------------ |
| `bun run dev`          | Dev server                                                          |
| `bun run nuke`         | Clean rebuild: install, lint, format check, type check, build, test |
| `bun run lint`         | Biome lint                                                          |
| `bun run format`       | Biome format, rewrites files                                        |
| `bun run format:check` | Biome format check only. CI fails on unformatted files              |
| `bun run check`        | Svelte and TypeScript type check                                    |
| `bun run build`        | Production build to `dist/`                                         |
| `bun run test`         | Vitest, one run                                                     |

## Submission Links

- **Live site:** _TBD_ (also set in the repository "Website" field)
- **Video walkthrough (5 to 8 min):** _TBD_ (YouTube)
- **Screenshots:** _TBD_
