# Coding Standards, Workflow, and Contributing Guidelines

This document defines how we build, test and release. All team members follow it to get a
passing CI build, clear tracking and a codebase we can maintain.

The project uses **Trunk-Based Development (TBD)**. Everyone works on `master`. Feature flags
hide unfinished work until QA verifies it.

---

## 1. Team Workflow

### The Kanban Board

The board is a GitHub Project (Board layout) with one column per status label. An issue has
exactly one status label at any time. The labels are defined in `.github/labels.json`.

| Step  | Label         | Column      | Description                                           | Set By                |
| :---- | :------------ | :---------- | :---------------------------------------------------- | :-------------------- |
| **1** | `to-do`       | To do       | The specification is ready for development            | Analyst / QA          |
| **2** | `in-progress` | In progress | The developer is working on the issue                 | Developer             |
| **3** | `qa-pending`  | QA pending  | The code is on master and waits for QA                | Dev (Automation)      |
| **4** | `qa-failed`   | QA failed   | QA found issues. The issue goes back to the developer | QA                    |
| **5** | `completed`   | Completed   | The work is complete                                  | QA / Dev (Automation) |

Setup: in the Project, set the **Status** field options to the five columns above. Turn on the
built-in workflow "Item added to project: set status To do", and add each new issue to the
Project (the Project's "Auto-add" workflow can do this). Change the label and the column
together. Automation sets steps 3 and 5.

### Chronological Execution

#### Step 1: Definition (Analyst)

Create an issue with the **Feature Request** or **Bug Report** template. The specification must
be final and must list the Acceptance Criteria (AC). Take the AC from `docs/SPECIFICATIONS.md`.
Label: `to-do`.

#### Step 2: Development (Developer)

1. Pull the latest `master`. A local branch is optional.
2. Hide every new feature behind a flag in `src/shared/config/features.ts`.
3. Push to `master` often.
4. Move the issue to `in-progress`.

#### Step 3: QA Handoff (Developer)

When the AC is met, push a final commit with the magic syntax:

```
feat(conversion): add binary32 encoder #qa refs #12
```

The automation assigns you, clears old status labels, sets `qa-pending`, comments with your
commit link, pings the QA role in Discord and moves the issue's card on the board to
`qa-pending`. When QA changes a label by hand, the card follows it too.

#### Step 4: Verification (QA)

Test the feature with its flag enabled.

- **Pass:** change the label to `completed`.
- **Fail:** change the label to `qa-failed`. Comment with the steps to reproduce, the expected
  behavior, the actual behavior and any error log. Assign the issue back to the developer.

#### Step 4.5: The Fix Cycle (Developer)

`qa-failed` issues come before new work. Move the label to `in-progress`, fix it, and push with
`#qa refs #12` to send it back to QA.

#### Step 5: Flag Cleanup (Developer)

When the feature is stable and live, a `[Flag Cleanup]` issue tracks the removal of its flag.
Strip the flag from `features.ts`, remove the conditional wrappers, update the tests, then push:

```
chore(conversion): remove conversion feature flag #cleanup refs #15
```

The automation sets `completed`, comments, closes the `[Flag Cleanup]` issue and moves its card to
`completed`.

---

## 2. Role Responsibilities

| Role          | Does                                                                                      |
| :------------ | :---------------------------------------------------------------------------------------- |
| **Analyst**   | Writes issues and AC from `docs/SPECIFICATIONS.md`. Sets `to-do`. Owns `docs/`            |
| **Developer** | Builds the feature, writes the tests, runs `bun run nuke`, pushes with `#qa`              |
| **QA**        | Verifies against the AC. Sets `completed` or `qa-failed`. Collects the screenshots        |
| **Lead**      | Makes sure a `[Flag Cleanup]` issue exists when a feature is stable. Fixes broken CI fast |

Team size is small, so one person may hold several roles. The steps stay the same.

### Pre-Flight Checklist

Before you push to `master`, run:

```bash
bun run nuke
```

It does a full clean rebuild: install, Biome lint, Biome format check, svelte-check, build and tests.

**If CI fails on master, the person who broke it fixes it immediately.**

---

## 3. Code Standards

### Style and Formatting

- No semicolons. Single quotes. 2-space indentation. Maximum 100 characters per line.
- Nesting: maximum 3 to 4 levels. Extract a function when the logic goes deeper.
- Biome formats and lints the code. Do not discuss in review what a tool can fix.
- Use Tailwind classes for styling. Use Svelte 5 runes (`$state`, `$derived`) for state.

### Control Flow and Guard Clauses

Handle edge cases and errors first. Keep the happy path at the lowest indentation.
Put `return` on a new line and omit braces for a one-line guard.

```typescript
if (!input) return null

if (isNaN) return encodeNaN()

return encodeNumber(input)
```

### Naming

- **No abbreviations:** `mantissaBits`, not `mntBts`.
- **No single-letter variables.** Variables describe their content.
- **Units:** append the full unit when the type does not carry it (`delayMilliseconds`).
- **No `I` prefix** on interfaces, and no type in the name (`operands`, not `operandArray`).
- **No `Base` or `Abstract` prefixes.**
- **No `utils` or `helpers` files.** Put a function in its domain file or a specifically named
  file (`round-to-nearest-even.ts`). Biome cannot ban file names, so reviewers check this by hand.

### Architecture and Design

- **Composition over inheritance.** Share behavior with small interfaces. No class inheritance.
- **Dependency injection.** Pass dependencies into functions. Do not create them inside.
- **Feature isolation.** Keep logic and components inside their feature. Move code to `shared`
  only when several features use it.
- **Pure logic.** Keep all floating-point math in pure, side-effect-free functions in `entities`.
  The UI only calls them and shows the result.

### Defensive Programming and Errors

- **Validate at the boundary.** Treat all user input as unreliable. Parse it into a typed value
  (or an error) before it reaches the math.
- **Use `?.` and `??`** for optional data.
- **No silent failures.** Never catch an error and ignore it.
- **Result pattern.** Return `{ ok: true, value }` or `{ ok: false, error }` for expected
  failures, such as bad input. Throw only for bugs.

### Correctness Rules for Floating-Point Code

- Do not use the host `Float32Array` or `Math.fround` to produce the answer shown to the user.
  The course asks for the step-by-step method, so implement the algorithm. You may use them in
  tests as an independent reference to check your result.
- Work on bit strings or `BigInt` for exact values. Do not rely on JavaScript `number` for
  intermediate results, because it is a 64-bit float.

---

## 4. Directory Structure (adapted FSD)

We use a small version of Feature-Sliced Design. A layer imports only from layers **below** it
(Biome `noRestrictedImports` enforces this).

| Directory      | Description                                                                             |
| :------------- | :-------------------------------------------------------------------------------------- |
| `src/app`      | Root component, global styles, page layout. Composes features                           |
| `src/features` | One slice per user-facing process: `conversion`, `rounding`, `arithmetic`               |
| `src/entities` | Pure domain logic: `ieee754` (encode, decode, round, add, multiply, special cases)      |
| `src/shared`   | Reusable UI, config (`config/features.ts`) and small libraries with no domain knowledge |

Each slice holds `ui/` (Svelte components), `model/` (state and logic for the slice), `testing/`
(tests) and an `index.ts` public API. Import from the slice root, not from deep paths.

| Directory         | Primary Owner  | Reviewer   |
| :---------------- | :------------- | :--------- |
| `docs/`           | **Analysts**   | Developers |
| `.github/`        | **Lead**       | Developers |
| `src/entities/`   | **Developers** | Lead       |
| `src/features/`   | **Developers** | Lead       |
| `src/shared/`     | **Developers** | Lead       |
| `src/**/testing/` | **Developers** | QA         |

---

## 5. Testing (Given/When/Then)

Tests live in `src/**/testing/*.test.ts`. Their names are the test plan.

```typescript
describe('Test 1 - Encode 0.1 [Positive]', () => {
  describe('Given: the decimal input "0.1"', () => {
    describe('When: it is converted to binary32', () => {
      it('Then: the hex is 3DCCCCCD', () => {
        // ...
      })
    })
  })
})
```

- `Positive` is the happy path. `Negative` is an error or edge case.
- Numbering restarts at 1 in each file.
- Write at least one test per line of the acceptance checklist in `docs/SPECIFICATIONS.md`.
- Test through injected fakes. Do not test private methods.

Commands: `bun run test` (once) and `bun run test:watch`.

QA may use Playwright (optional) to capture screenshots of the test cases for the submission.

---

## 6. Feature Flags

- Flags live in `src/shared/config/features.ts` and default to `false`.
- A flag turns on with a `VITE_FEATURE_<NAME>` variable at build time.
- Components check `featureFlags.<name>` before they render.
- **Debt rule:** no flag stays more than 2 weeks after it goes live. Create a `[Flag Cleanup]`
  issue as soon as the feature is stable.

---

## 7. Commit Message Standards

A light version of **Conventional Commits**.

**Format:** `<type>(<optional scope>): <description> [#qa|#cleanup|#skip] [refs #issue_id]`

| Type       | Use                                               |
| :--------- | :------------------------------------------------ |
| `feat`     | A new feature                                     |
| `fix`      | A bug fix                                         |
| `chore`    | Maintenance, dependencies, removing feature flags |
| `docs`     | Documentation changes                             |
| `refactor` | A change that fixes no bug and adds no feature    |
| `test`     | Adding or fixing tests                            |

| Flag       | Effect                                                     |
| :--------- | :--------------------------------------------------------- |
| `#qa`      | Triggers the QA Handoff workflow                           |
| `#cleanup` | Triggers the Cleanup workflow for a `[Flag Cleanup]` issue |
| `#skip`    | Skips deployment. Use it for docs or workflow changes      |

Examples:

```
feat(rounding): add round-to-nearest ties-to-even #qa refs #8
chore(rounding): remove rounding feature flag #cleanup refs #20
docs(workflow): update contributing guidelines #skip
```
