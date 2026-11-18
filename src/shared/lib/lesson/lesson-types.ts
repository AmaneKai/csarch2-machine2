import type { RoundingMode } from '../validation'
import type { TapeRef } from './tape'

export type StripRow = {
  label: string
  sign: '+' | '−' | ''
  exponent: number | null
  bits: string
  offset: number
}

export type CarryRow = { digits: string; label: 'carry' | 'borrow' }

export type Board = {
  columns: number
  rows: StripRow[]
  result: StripRow | null
  carry: CarryRow | null
  sweep: number
  point: number
  gridPoint?: number | null
  windowStart: number
}

export type RowItem = {
  kind: 'row'
  text: string
  result?: boolean
  muted?: boolean
  tape?: TapeRef
}

export type PlaceCell = {
  weight: number
  bit: '0' | '1' | ''
  state: 'idle' | 'on' | 'off' | 'hot'
}
export type PlacesItem = { kind: 'places'; cells: PlaceCell[] }

export type MinisItem = { kind: 'minis'; digits: string; filled: number; fresh: number }

export type Nibble = {
  bits: string
  startBit: number
  equation?: string
  digit?: string
  fresh?: boolean
}
export type NibblesItem = { kind: 'nibbles'; nibbles: Nibble[] }

export type WorkItem =
  | RowItem
  | PlacesItem
  | MinisItem
  | NibblesItem
  | DigitsItem
  | TableItem
  | FieldsItem
  | RulesItem

export type ChipTone = 'sign' | 'exp' | 'frac' | 'hex'
export type ChipDefinition = { label: string; tone: ChipTone }

export const bitFieldChips: ChipDefinition[] = [
  { label: 'Sign bit', tone: 'sign' },
  { label: 'true exp', tone: 'exp' },
  { label: 'Fraction', tone: 'frac' },
  { label: 'Hex', tone: 'hex' },
]

export type DigitsItem = {
  kind: 'digits'
  sign: string
  kept: string
  dropped: string
  more: boolean
  exponent: number
}

export type TableRow = { cells: string[]; differs: boolean }
export type TableItem = { kind: 'table'; columns: string[]; rows: TableRow[] }

export type FieldRowId = 'zero' | 'subnormal' | 'normal' | 'infinity' | 'nan'
export type FieldsItem = {
  kind: 'fields'
  active: FieldRowId | null
  secondary?: FieldRowId | null
}

export type RuleRow = { operands: string; result: string }
export type RulesItem = { kind: 'rules'; rows: RuleRow[]; active: number }

export type LineState = {
  marks: 'none' | 'toward-zero' | 'both'
  midpoint: boolean
  selected: 'L' | 'R' | null
  mode: RoundingMode | null
}

export type Move = {
  caption: string
  items: WorkItem[]
  placed: number
  chips: string[]
  chipLabels?: string[]
  line?: LineState
  board?: Board
}

export type Step = {
  name: string
  tag: string
  title: string
  paragraphs: [string, string]
  why: string
  moves: Move[]
}

export type Lesson = { steps: Step[]; chips?: ChipDefinition[] }

export type LessonOptions = { reducedMotion?: () => boolean }
