import { describe, expect, it } from 'vitest'
import {
  assertBitString,
  drawOrder,
  faceFill,
  fieldOf,
  fieldOutlines,
  formatHex,
  groupBitsByField,
  hexToBits,
  project,
  registerGroups,
  slabCorners,
  slabOutlineGrid,
  slotCoord,
} from '../index'

describe('Test 1 - slotCoord places every bit on the grid [Positive]', () => {
  const cases: [number, { i: number; j: number }][] = [
    [0, { i: 0, j: 0 }],
    [1, { i: 0, j: 1.7 }],
    [8, { i: 7, j: 1.7 }],
    [9, { i: 0, j: 3.4 }],
    [16, { i: 7, j: 3.4 }],
    [17, { i: 0, j: 4.4 }],
    [31, { i: 6, j: 5.4 }],
  ]
  describe.each(cases)('Given: bit %i', (bit, expected) => {
    describe('When: slotCoord is called', () => {
      it('Then: it returns the grid coordinate', () => {
        expect(slotCoord(bit)).toEqual(expected)
      })
    })
  })
  describe('Given: a bit outside 0 to 31', () => {
    describe('When: slotCoord is called', () => {
      it('Then: it throws', () => {
        expect(() => slotCoord(32)).toThrow(RangeError)
        expect(() => slotCoord(-1)).toThrow(RangeError)
        expect(() => slotCoord(1.5)).toThrow(RangeError)
      })
    })
  })
})

describe('Test 2 - fieldOf names the field [Positive]', () => {
  const cases: [number, string][] = [
    [0, 'sign'],
    [1, 'exp'],
    [8, 'exp'],
    [9, 'frac'],
    [31, 'frac'],
  ]
  describe.each(cases)('Given: bit %i', (bit, expected) => {
    describe('When: fieldOf is called', () => {
      it('Then: it returns the field name', () => {
        expect(fieldOf(bit)).toBe(expected)
      })
    })
  })
})

describe('Test 3 - face fills use the field token and a darker mix [Positive]', () => {
  describe('Given: the exponent field', () => {
    describe('When: the left and right faces are built', () => {
      it('Then: they mix the token with black, never a raw color', () => {
        expect(faceFill('exp', 12)).toBe('color-mix(in srgb, var(--color-exp-fill), black 12%)')
        expect(faceFill('exp', 28)).toBe('color-mix(in srgb, var(--color-exp-fill), black 28%)')
      })
    })
  })
  describe('Given: a bad percent', () => {
    describe('When: faceFill is called', () => {
      it('Then: it throws', () => {
        expect(() => faceFill('sign', -1)).toThrow(RangeError)
        expect(() => faceFill('sign', 101)).toThrow(RangeError)
      })
    })
  })
})

describe('Test 4 - the three fields differ by outline as well as color [Positive]', () => {
  describe('Given: the field outlines', () => {
    describe('When: they are compared', () => {
      it('Then: all three are different', () => {
        const outlines = [fieldOutlines.sign, fieldOutlines.exp, fieldOutlines.frac]
        expect(new Set(outlines).size).toBe(3)
      })
    })
  })
})

const isBehind = (back: number, front: number): boolean => {
  const backCoord = slotCoord(back)
  const frontCoord = slotCoord(front)
  const notInFront = backCoord.i <= frontCoord.i && backCoord.j <= frontCoord.j
  return notInFront && (backCoord.i < frontCoord.i || backCoord.j < frontCoord.j)
}

describe('Test 5 - drawOrder draws back to front [Positive]', () => {
  describe('Given: the 32 bits', () => {
    const order = drawOrder()
    describe('When: the order is built', () => {
      it('Then: it holds 32 unique indexes', () => {
        expect(new Set(order).size).toBe(32)
        expect([...order].sort((a, b) => a - b)).toEqual(
          Array.from({ length: 32 }, (_, bit) => bit),
        )
      })
      it('Then: no block is drawn before one that is behind it', () => {
        const violations = order.flatMap((front) =>
          order.filter(
            (back) => isBehind(back, front) && order.indexOf(back) > order.indexOf(front),
          ),
        )
        expect(violations).toEqual([])
      })
    })
  })
})

describe('Test 6 - project is linear [Positive]', () => {
  describe('Given: a grid point', () => {
    describe('When: i grows by one', () => {
      it('Then: the point moves by (+18, +9)', () => {
        const start = project(2, 3)
        const next = project(3, 3)
        expect({ x: next.x - start.x, y: next.y - start.y }).toEqual({ x: 18, y: 9 })
      })
    })
    describe('When: j grows by one', () => {
      it('Then: the point moves by (-18, +9)', () => {
        const start = project(2, 3)
        const next = project(2, 4)
        expect({ x: next.x - start.x, y: next.y - start.y }).toEqual({ x: -18, y: 9 })
      })
    })
  })
  describe('Given: the origin', () => {
    describe('When: project(0, 0) is called', () => {
      it('Then: it returns the register origin', () => {
        expect(project(0, 0)).toEqual({ x: 130, y: 44 })
      })
    })
  })
})

describe('Test 7 - slabCorners pad the slots [Positive]', () => {
  describe('Given: a single slot at the origin', () => {
    describe('When: slabCorners is called', () => {
      it('Then: the corners sit 0.6 slot out on every side', () => {
        expect(slabCorners(0, 0, 0, 0)).toEqual([
          project(-0.6, -0.6),
          project(0.6, -0.6),
          project(0.6, 0.6),
          project(-0.6, 0.6),
        ])
      })
    })
  })
  describe('Given: the register groups', () => {
    describe('When: they are listed', () => {
      it('Then: they cover all 32 bits and stay inside the viewBox', () => {
        expect(registerGroups.flatMap((group) => group.bits)).toHaveLength(32)
        for (const corner of registerGroups.flatMap((group) => group.corners)) {
          expect(corner.x).toBeGreaterThan(0)
          expect(corner.x).toBeLessThan(380)
          expect(corner.y + 7).toBeLessThan(186)
        }
      })
    })
  })
})

describe('Test 8 - hexToBits builds bit strings [Positive]', () => {
  describe('Given: 0x41460000', () => {
    describe('When: it is converted and grouped', () => {
      it('Then: it reads sign, exponent, fraction', () => {
        expect(groupBitsByField(hexToBits(0x41460000))).toBe('0 10000010 10001100000000000000000')
        expect(formatHex(0x41460000)).toBe('0x41460000')
      })
    })
  })
  describe('Given: 0x80000000 and 0x00000001', () => {
    describe('When: converted', () => {
      it('Then: the bits are padded to 32', () => {
        expect(hexToBits(0x80000000)).toBe(`1${'0'.repeat(31)}`)
        expect(hexToBits(1)).toBe(`${'0'.repeat(31)}1`)
      })
    })
  })
  describe('Given: values outside 32 bits', () => {
    describe('When: converted', () => {
      it('Then: it throws', () => {
        expect(() => hexToBits(-1)).toThrow(RangeError)
        expect(() => hexToBits(2 ** 32)).toThrow(RangeError)
        expect(() => hexToBits(1.5)).toThrow(RangeError)
        expect(() => assertBitString('101')).toThrow()
      })
    })
  })
})

describe('Test 9 - slabs follow the real slot layout [Positive]', () => {
  describe('Given: the fraction group with rows of 8, 8 and 7 slots', () => {
    describe('When: its outline is read', () => {
      it('Then: it has a notch, so it has 6 corners and 3 visible side faces', () => {
        const fraction = registerGroups[2]
        expect(fraction.outline).toHaveLength(6)
        expect(fraction.sideEdges.map((edge) => edge.side)).toEqual([
          'right',
          'left',
          'right',
          'left',
        ])
      })
    })
  })
  describe('Given: the sign and exponent groups', () => {
    describe('When: their outlines are read', () => {
      it('Then: each is a plain rectangle', () => {
        expect(registerGroups[0].outline).toHaveLength(4)
        expect(registerGroups[1].outline).toHaveLength(4)
      })
    })
  })
  describe('Given: no rows', () => {
    describe('When: an outline is requested', () => {
      it('Then: it throws', () => {
        expect(() => slabOutlineGrid([])).toThrow()
      })
    })
  })
})
