import { describe, it, expect } from 'vitest'
import { median, mad } from './stats'

describe('stats', () => {
  it('median handles odd and even lengths without mutating input', () => {
    const xs = [3, 1, 2]
    expect(median(xs)).toBe(2)
    expect(xs).toEqual([3, 1, 2])
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })

  it('mad is the median absolute deviation about the median', () => {
    expect(mad([1, 2, 3, 4, 100])).toBe(1)
    expect(mad([7, 7, 7, 7])).toBe(0)
  })
})
