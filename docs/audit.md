# Machine 2 audit

Checks every Machine 2 requirement in `docs/SPECIFICATIONS.md` (sections 1, 2 and 4) against the
repository. Status is **met**, **partial** or **missing**. Test names refer to the files under
`src/**/testing/`. The shared case catalog is `src/entities/ieee754/testing/testcases.ts`, rendered
in `docs/testcases.md` by `bun run testcases:md`.

## 1. General directions and required outputs

| Requirement                          | How it is met                                                                | Tests               | Status  |
| :----------------------------------- | :--------------------------------------------------------------------------- | :------------------ | :------ |
| Web-based app with a GUI             | Svelte 5 single-page app, hash routes for each function, `#/qa` for raw runs | Shell routing tests | met     |
| Source code in GitHub                | Repository `AmaneKai/csarch2-machine2`                                       | none needed         | met     |
| (a) Screenshots of all test cases    | Not in the repository. `#/cases` and `#/qa` can reproduce every catalog case | none                | missing |
| (b) Video, 5 to 8 minutes, in README | README says `TBD`                                                            | none                | missing |
| (c) Source code "well commented"     | The code has no comments by team decision and relies on descriptive names    | none                | partial |
| (d) Deployment link in "Website"     | Repository Website field and README both show the Vercel URL                 | none                | met     |
| (e) Live demo                        | Not applicable until scheduled                                               | none                | missing |
| Analysis write-up                    | The specification defines it only for the cache machines, not Machine 2      | none                | met     |

## 2. Function 2.1: decimal to binary32

| Requirement                                         | How it is met                                                                     | Tests                                                                      | Status |
| :-------------------------------------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------- | :----- |
| Decimal input of any length                         | Exact big integer parse of the text, no `Number` in the math                      | `parse.test.ts`, `convert.test.ts`                                         | met    |
| Binary with sign, exponent and fraction spacing     | `spacedBinary` (`0 10000010 1000110...`)                                          | `format.test.ts`, catalog convert cases                                    | met    |
| Hexadecimal output                                  | `hex` (`0x41460000`)                                                              | `encode.test.ts`, catalog convert cases                                    | met    |
| Special values `+0`, `-0`, `Infinity`, `NaN`        | Parsed by name, encoded directly                                                  | `convert.test.ts`, catalog `convert-*` special cases                       | met    |
| Subnormal numbers                                   | Encoded with exponent field 0 and no hidden bit                                   | `convert.test.ts`, `special-lesson.test.ts`                                | met    |
| Overflow and underflow reported                     | `flags.overflow`, `flags.underflow`, `flags.inexact` and lesson pages that say so | `convert.test.ts`, `convert-lesson.test.ts`                                | met    |
| Rounding mode of the conversion                     | Four modes, default nearest                                                       | catalog `convert-*` mode cases for 0.1                                     | met    |
| Invalid input gives a clear error and never crashes | Result object with a message, shown in the form                                   | `Test 12 - invalid input [Negative]` in `convert.test.ts`, `parse.test.ts` | met    |

## 3. Function 2.2: rounding methods

| Requirement                                     | How it is met                                                                  | Tests                                           | Status  |
| :---------------------------------------------- | :----------------------------------------------------------------------------- | :---------------------------------------------- | :------ |
| Decimal or binary input                         | Format select, digit-based engine in `round-demo.ts`                           | `round-demo.test.ts`, `rounding-lesson.test.ts` | met     |
| Target number of digits or bits                 | Digits after the point, or significant digits                                  | `round-demo.test.ts` Tests 1, 5, 6              | met     |
| Chopping, round-up, round-down and ties-to-even | `results.chop`, `up`, `down`, `nearest`, shown together with a reason for each | `round-demo.test.ts` Tests 1, 2, 3              | met     |
| Meaning of "target digits"                      | Implemented both as digits after the point and as significant digits           | `round-demo.test.ts` Test 5                     | partial |
| Invalid input gives a clear error               | Result object with a message                                                   | `round-demo.test.ts` negative tests             | met     |

## 4. Function 2.3: arithmetic

| Requirement                                     | How it is met                                                                       | Tests                                                         | Status  |
| :---------------------------------------------- | :---------------------------------------------------------------------------------- | :------------------------------------------------------------ | :------ |
| Decimal or IEEE hex operands                    | Each operand has its own format select, hex needs no `0x`                           | `operand-format.test.ts`, `arithmetic.test.ts` Test 4         | met     |
| Addition and multiplication                     | `arithmetic(a, b, operation, mode, method)`                                         | `arithmetic.test.ts` Tests 1, 2, 12, 13                       | met     |
| Step-by-step solution                           | Ordered steps with bit-strip boards for each operation                              | `arithmetic.test.ts` Tests 5, 7, 8, 9, 10, 15                 | met     |
| Result in binary (spaced), hex and decimal      | `spacedBinary`, `hex`, `exactDecimal`, `shortestDecimal`, plus grouped binary       | `arithmetic.test.ts` Tests 3, 18                              | met     |
| Special cases NaN, Infinity, zero, cancellation | Handled before the finite path, flags `invalid`, `overflow`, `underflow`, `inexact` | `arithmetic.test.ts` Tests 6, 17, catalog `add-*` and `mul-*` | met     |
| Signalling NaN raises invalid                   | Quiet bit tested on the payload                                                     | `arithmetic.test.ts` Test 17                                  | met     |
| Rounding mode of the arithmetic                 | User chosen: all four modes                                                         | catalog all-mode cases on 16777216 + 1 and 0.1 + 0.2          | partial |
| Addition without guard bits (lecture method)    | Default `no-grs`: the shifted operand is rounded to 24 bits first                   | `arithmetic.test.ts` Test 16, `addition-method.test.ts`       | met     |
| Addition with every shifted bit kept            | `exact` method, selectable in the Add lesson and in the catalog                     | `arithmetic.test.ts` Test 16, catalog `*-exact-method` cases  | met     |
| Invalid input gives a clear error               | Result object with a message                                                        | `arithmetic.test.ts` Test 11 [Negative]                       | met     |
| Core agrees with an independent check           | Random sums and products against `Float32Array` in tests only                       | `arithmetic.test.ts` Tests 12, 13, 14                         | met     |

## 5. Acceptance checklist (specification section 4)

| Item                                            | How it is met                                   | Status  |
| :---------------------------------------------- | :---------------------------------------------- | :------ |
| Spaced binary and hex output                    | See section 2                                   | met     |
| Special cases and subnormals                    | See section 2                                   | met     |
| Overflow and underflow stated in the UI         | Conversion and arithmetic lessons name the flag | met     |
| Invalid input shows an error                    | See sections 2, 3 and 4                         | met     |
| Rounding accepts decimal or binary, digits      | See section 3                                   | met     |
| Four rounding methods shown together            | See section 3                                   | met     |
| Arithmetic accepts decimal or hex               | See section 4                                   | met     |
| Every step, then binary, hex and decimal        | See section 4                                   | met     |
| Arithmetic special cases                        | See section 4                                   | met     |
| Screenshots                                     | None committed                                  | missing |
| README links the video                          | `TBD`                                           | missing |
| Deployment link in the Website field            | Set on GitHub and in the README                 | met     |
| Source commented where the logic is not obvious | No comments by team decision                    | partial |

## 6. Gaps

1. Screenshots are not in the repository.
2. The README video link and screenshots link are `TBD`.
3. The source has no comments, which does not match the specification wording "well commented".
4. The meaning of "target digits" is implemented two ways (after the point and significant), so the
   instructor's intended meaning is unconfirmed.
5. The shifted operand in no-guard-bit addition is always rounded to nearest. Whether it should
   follow the chosen mode is unconfirmed.
6. No core bug was found while writing the catalog, and the catalog expectations are literals.

## 7. Open questions for the instructor

1. Does "target number of digits (or bits)" mean digits after the point, significant digits, or
   both?
2. In function 3, is the rounding mode user chosen, or fixed to one method?
3. For addition without guard, round and sticky bits, should the shifted operand be rounded to
   nearest, or with the rounding mode the user picked?
4. Should the lecture method (rounding the shifted operand first) or the exactly rounded sum be
   the default for addition?
5. Does "well commented" mean line comments in the source, or are descriptive names and tests
   enough?
6. Is a sNaN operand expected to raise the invalid flag, and should its result be a quiet NaN?
