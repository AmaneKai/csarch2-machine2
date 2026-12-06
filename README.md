<div align="center">
  <h1>Machine 2: Binary 32-bit Floating-Point Machine</h1>
  <p>A web app that teaches IEEE 754 single-precision conversion, rounding and arithmetic, one step at a time. Every result is computed by hand-written algorithms and explained, never read from <code>Math.fround</code>.</p>

<a href="https://svelte.dev/"><img src="https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white" alt="Svelte" /></a>
<a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" /></a>
<a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" /></a>
<a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-8.x-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" /></a>
<a href="https://bun.sh/"><img src="https://img.shields.io/badge/Bun-1.1+-FBF0DF?style=flat-square&logo=bun&logoColor=black" alt="Bun" /></a>
<a href="https://zod.dev/"><img src="https://img.shields.io/badge/Zod-4.x-3E67B1?style=flat-square&logo=zod&logoColor=white" alt="Zod" /></a>
<a href="https://vitest.dev/"><img src="https://img.shields.io/badge/Vitest-tested-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" /></a>
<a href="https://biomejs.dev/"><img src="https://img.shields.io/badge/Biome-lint%20%2B%20format-60A5FA?style=flat-square&logo=biome&logoColor=white" alt="Biome" /></a>

<p>
  <a href="https://csarch2-machine2.vercel.app"><b>Live site</b></a> ·
  <a href="https://youtu.be/ZAAkgmZHGXY"><b>Video walkthrough</b></a>
</p>
</div>

---

CSARCH2 Simulation Project 2 (Term 1, AY 2026-2027), Machine 2.

## Features

- **Convert:** decimal to IEEE 754 binary32, shown as spaced binary and hexadecimal, including NaN, Infinity, zero and subnormals
- **Round:** chopping, round-up, round-down and round-to-nearest ties-to-even, from a decimal or binary input and a target digit or bit count
- **Arithmetic:** addition and multiplication of decimal or IEEE hexadecimal operands, with the step-by-step solution and the result in binary, hexadecimal and decimal
- Special cases handled: NaN, ±Infinity, ±0, overflow, underflow, cancellation
- Interactive lessons with a 32-bit register view, number line and bit-strip boards
- Every test case in one place (`#/cases`) with a deep link to its lesson
- Input validated at the boundary; bad input returns a clear message instead of an error

## Requirements

- [Bun](https://bun.sh) 1.1+
- Node.js 22+ for tooling
- Any modern browser

## Usage

1. Open the [live site](https://csarch2-machine2.vercel.app)
2. Pick **Convert**, **Rounding** or **Arithmetic**
3. Enter a value (for example `-12.375`, `0.1`, `1e-45`, `NaN`) and follow the lesson steps
4. Open **Test cases** to see every example with its expected result

## Development

```bash
bun install        # install dependencies
bun run dev        # start the dev server
bun run test       # run tests
```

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

## The Website

| View       | Route                          | What it does                                                              |
| :--------- | :----------------------------- | :------------------------------------------------------------------------ |
| Convert    | `#/convert/{lesson}/{step}`    | Decimal to binary32, special values, subnormals & limits                  |
| Rounding   | `#/rounding/{lesson}/{step}`   | Four rounding methods and ties-to-even with interactive number line       |
| Arithmetic | `#/arithmetic/{lesson}/{step}` | Addition (lecture or exact method) & multiplication with bit-strip boards |
| Reference  | `#/reference/player/{step}`    | Guided tour of the 32-bit register and controls                           |
| Test cases | `#/cases`                      | Every example with its expected result and deep-link to its lesson        |

## How It Works

All floating-point logic lives in `src/entities/ieee754` and has no UI or DOM code. Input is parsed into an **exact fraction** (BigInt numerator and denominator), so nothing is rounded before the algorithm says so. A single routine then:

1. finds the exponent `e` with `2^e <= value < 2^(e+1)`
2. fixes the weight of the last kept bit (`2^(e-23)`, or `2^-149` for subnormals)
3. divides, and rounds the quotient once with the chosen mode
4. handles carry-out, underflow, subnormals and overflow
5. packs the sign, 8-bit biased exponent and 23-bit fraction

Addition aligns exponents, adds or subtracts the significands, normalizes and rounds. Multiplication XORs the signs, adds the exponents, multiplies the 24-bit significands by shift-and-add, normalizes and rounds. Each stage records an explanation that the lessons display.

`Float32Array` and `Math.fround` are used only inside tests, as an independent check.

## Project Structure

Adapted Feature-Sliced Design. A layer imports only from layers below it: `app` > `features` > `entities` > `shared`.

```text
src/
  app/        shell, routing, test case catalog
  features/   conversion, rounding, arithmetic (ui, model, testing)
  entities/   ieee754 (pure floating-point logic), lesson
  shared/     reusable UI, config, feature flags
```

## Documentation

- [Specifications](./docs/SPECIFICATIONS.md): what we must build (from the course PDF)
- [Contributing](./docs/CONTRIBUTING.md): workflow, kanban board, code standards, tests
- [Infrastructure](./docs/INFRASTRUCTURE.md): CI/CD and deployment
- [Test cases](./docs/testcases.md): every catalog case with its expected result (`bun run testcases:md`)
- [Audit](./docs/audit.md): requirements checked one by one, gaps and open questions

## Tech Stack

- **Svelte 5** (runes) + **TypeScript** (strict)
- **Tailwind CSS v4** + **anime.js v4**
- **Vite** (build), **Bun** (package manager)
- **Zod** (URL query and storage validation)
- **Vitest** (tests), **Biome** (lint and format)
- **GitHub** (source) + **Vercel** (deploys `dist/`)

## Submission Links

- **Live site:** https://csarch2-machine2.vercel.app (also set in the repository "Website" field)
- **Video walkthrough (5 to 8 min):** https://youtu.be/ZAAkgmZHGXY
- **Screenshots:** [docs/screenshots](docs/screenshots)

## Screenshots

Normal cases, special cases, edge cases and different inputs, one folder per process:

| Process    | Folder                                                     | Status      |
| :--------- | :--------------------------------------------------------- | :---------- |
| Rounding   | [docs/screenshots/rounding](docs/screenshots/rounding)     | 13 captured |
| Convert    | [docs/screenshots/convert](docs/screenshots/convert)       | 11 captured |
| Arithmetic | [docs/screenshots/arithmetic](docs/screenshots/arithmetic) | 21 captured |

## Inspiration

Design inspiration: [Learn Arduino](https://learn-arduino-red.vercel.app/) by DilumSanjaya.
