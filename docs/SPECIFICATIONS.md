# Specifications

Source: _CSARCH2 Simulation Project 2, Term 1 AY 2026-2027_ (`specs/`). Our team is assigned to
**Machine 2 only**. This document is the source of truth for what we build. The acceptance
criteria (AC) of every issue come from it.

## 1. Case Project #2: Computing Machine

### General Directions

| Item       | Requirement                                                                                      |
| :--------- | :----------------------------------------------------------------------------------------------- |
| Platform   | Web-based application with a Graphical User Interface (GUI)                                      |
| Language   | Any language of our choice (we use TypeScript + Svelte)                                          |
| Repository | GitHub. It holds the source code and the analysis write-up. Public, or the instructor has access |

### Required Outputs

All outputs live in the GitHub repository.

| Code | Output            | Requirement                                                                                                                                                     |
| :--- | :---------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a    | Screenshots       | Program output for all possible test cases: normal, special, edge and different inputs                                                                          |
| b    | Video walkthrough | 5 to 8 minutes, on YouTube. Link it in the GitHub `README.md`. Repository and video must be accessible. It must prove the program works and show all test cases |
| c    | Source code       | Complete and well commented                                                                                                                                     |
| d    | Deployment link   | The live website link in the repository's "About" / "Website" section                                                                                           |
| e    | Project demo      | A live demo, face-to-face or on Zoom, may be required                                                                                                           |

## 2. Machine 2: Binary 32-bit Floating-Point Machine

**Process:** IEEE 754 binary single-precision operations.

### 2.1 Convert decimal to binary single-precision

- **Input:** a decimal number.
- **Output:** the IEEE 754 single-precision representation, including special cases (NaN,
  Infinity and so on), in:
  1. Binary with proper spacing (sign | exponent | mantissa).
  2. Hexadecimal.

### 2.2 Demonstrate rounding methods

- **Input:** a number in decimal or binary format.
- **Input:** the target number of digits (or bits) for rounding.
- **Output:** the rounded result with all four methods:
  1. Chopping (truncation).
  2. Round-up.
  3. Round-down.
  4. Round-to-nearest, ties-to-even.

### 2.3 Arithmetic operations using a rounding method

- **Input:** operands in decimal or IEEE hexadecimal format.
- **Input:** the operation: addition or multiplication.
- **Output:** the step-by-step solution and the final result, including special cases, in:
  1. Binary with proper spacing.
  2. Hexadecimal.
  3. Decimal.

## 3. Out of scope

Machines 1, 3, 4, 5, 6, 7, 8 and 9 belong to other teams. Do not build them here. The full list
is in the PDF in `specs/`.

## 4. Acceptance Checklist

Use this list to write issues. Each line becomes at least one test.

- [ ] Decimal to binary32 gives correct binary (spaced) and hex output.
- [ ] Special cases: `+0`, `-0`, `+Infinity`, `-Infinity`, `NaN`, denormal (subnormal) numbers.
- [ ] Out-of-range values overflow to Infinity or underflow to zero or a denormal, and the UI says so.
- [ ] Invalid input shows a clear error. It never crashes.
- [ ] Rounding accepts decimal or binary input and a target digit or bit count.
- [ ] Rounding shows chopping, round-up, round-down and ties-to-even together.
- [ ] Addition and multiplication accept decimal or IEEE hex operands.
- [ ] Arithmetic shows every step, then the result in binary (spaced), hex and decimal.
- [ ] Arithmetic handles special cases (`NaN`, `Infinity`, zero, `Infinity - Infinity` style results).
- [ ] Screenshots exist for normal, special, edge and different-input cases.
- [ ] README links the YouTube video (5 to 8 minutes).
- [ ] Deployment link is in the repository "Website" field.
- [ ] Source code is commented where the logic is not obvious.
