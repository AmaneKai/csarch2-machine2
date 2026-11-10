# CLAUDE.md

Machine 2 of CSARCH2 Simulation Project 2: a web app for IEEE 754 binary32 (single-precision)
conversion, rounding and arithmetic. Bun + Vite + Svelte 5 (runes) + TypeScript (strict) + Tailwind v4 + anime.js. Biome for lint and format. Team scope is Machine 2 only.

## Read first

`docs/` is the source of truth. If this file and `docs/` disagree, `docs/` wins.

- `docs/SPECIFICATIONS.md`: what to build and the acceptance checklist
- `docs/CONTRIBUTING.md`: workflow, kanban board, code standards, testing, feature flags, structure
- `docs/INFRASTRUCTURE.md`: CI/CD and deployment
- `README.md` (root): stack, setup, commands, submission links

## Commands

Use `bun` for everything (never npm, yarn or pnpm).

| Command                | Purpose                                                                           |
| ---------------------- | --------------------------------------------------------------------------------- |
| `bun run dev`          | Dev server                                                                        |
| `bun run nuke`         | Clean rebuild: install, lint, format, type check, build, test. Run before pushing |
| `bun run lint`         | Biome lint                                                                        |
| `bun run format`       | Biome format, rewrites files                                                      |
| `bun run format:check` | Biome format check. CI fails on unformatted files                                 |
| `bun run check`        | svelte-check + tsc                                                                |
| `bun run build`        | Production build                                                                  |
| `bun run test`         | Vitest                                                                            |

## Architecture

Adapted FSD. A layer imports only from layers below it: `app` > `features` > `entities` > `shared`.

- `src/entities/ieee754`: pure floating-point logic. No UI, no DOM.
- `src/features/{conversion,rounding,arithmetic}`: `ui/`, `model/`, `testing/`, `index.ts`.
- `src/shared`: reusable UI and config (`config/features.ts`).
- Import from a slice root, not deep paths.

## Rules that matter

- No semicolons, single quotes, 100 columns, 2 spaces. Biome enforces this.
- No abbreviations, no single-letter variables, no `utils.ts` or `helpers.ts`.
- Guard clauses first. Result objects for expected failures. Never swallow an error.
- Validate all user input at the boundary before it reaches the math.
- Implement the algorithms step by step. Do not show `Float32Array` or `Math.fround` output as
  the answer. Use them only in tests as an independent check.
- Tests use `Test N` > `Given` > `When` > `Then` names, in `src/**/testing/`.
- New features go behind a flag in `src/shared/config/features.ts`, default `false`.
- Commits: `<type>(<scope>): <description> [#qa|#cleanup|#skip] [refs #id]`.
