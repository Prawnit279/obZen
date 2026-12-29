import { describe, it, expect } from 'vitest'
import { MUSCLE_GROUP, ALL_MUSCLES } from '@/data/muscles'

describe('fine muscle taxonomy', () => {
  it('maps every muscle to a coarse group', () => {
    ALL_MUSCLES.forEach(m => expect(MUSCLE_GROUP[m]).toBeTruthy())
  })
})
