import type { RoundingMode } from '../../../entities/ieee754'

export type RoundingExampleCase = {
  value: string
  digits: number
  expected: Record<RoundingMode, string>
  note?: string
}

export const roundingExampleCases: readonly RoundingExampleCase[] = [
  {
    value: '0.1',
    digits: 23,
    expected: { chop: '0x3DCCCCCC', up: '0x3DCCCCCD', down: '0x3DCCCCCC', nearest: '0x3DCCCCCD' },
  },
  {
    value: '-0.1',
    digits: 23,
    expected: { chop: '0xBDCCCCCC', up: '0xBDCCCCCC', down: '0xBDCCCCCD', nearest: '0xBDCCCCCD' },
    note: 'negative',
  },
  {
    value: '16777217',
    digits: 23,
    expected: { chop: '0x4B800000', up: '0x4B800001', down: '0x4B800000', nearest: '0x4B800000' },
    note: 'a tie, goes to even',
  },
  {
    value: '16777219',
    digits: 23,
    expected: { chop: '0x4B800001', up: '0x4B800002', down: '0x4B800001', nearest: '0x4B800002' },
    note: 'a tie, goes to even',
  },
  {
    value: '12.375',
    digits: 23,
    expected: { chop: '0x41460000', up: '0x41460000', down: '0x41460000', nearest: '0x41460000' },
    note: 'exact, all four agree',
  },
  {
    value: '16777215.5',
    digits: 23,
    expected: { chop: '0x4B7FFFFF', up: '0x4B800000', down: '0x4B7FFFFF', nearest: '0x4B800000' },
    note: 'rounding carries',
  },
  {
    value: '0.1',
    digits: 3,
    expected: { chop: '0x3DC00000', up: '0x3DD00000', down: '0x3DC00000', nearest: '0x3DD00000' },
    note: '3 digits, easy to read',
  },
]
