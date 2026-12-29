import { describe, it, expect } from 'vitest'
import { pageShortfall } from '@/lib/viewport'

const phone = { standalone: true, screenHeight: 852, innerWidth: 393, innerHeight: 793 }

describe('pageShortfall', () => {
  it('measures the strip iOS leaves under a home-screen app', () => {
    expect(pageShortfall(phone)).toBe(59)
  })

  it('is nothing when the page fills the screen, lies on its side, or is a browser tab', () => {
    expect(pageShortfall({ ...phone, innerHeight: 852 })).toBe(0)
    expect(pageShortfall({ ...phone, innerWidth: 852, innerHeight: 393 })).toBe(0)
    expect(pageShortfall({ ...phone, standalone: false })).toBe(0)
  })
})
