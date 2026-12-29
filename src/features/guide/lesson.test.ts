import { describe, expect, it } from 'vitest'
import { parseArchive } from '../parser/parse'
import {
  browsers,
  captureSteps,
  devices,
  lesson,
  likelyBrowser,
  likelyDevice,
  openSteps,
} from './lesson'
import { practiceArchive, practiceName } from './practice'

describe('first recording', () => {
  it('contains only synthetic origins, no credentials or bodies and one slow API call', async () => {
    const raw = practiceArchive()
    expect(raw).not.toMatch(/"text"|"postData"|token|authorization|set-cookie/i)
    const data = await parseArchive(raw, practiceName)
    expect(data.summary).toMatchObject({
      totalRequests: 6,
      protectedCount: 0,
      onLoadMs: 1178,
      skippedCount: 0,
      invalidTimes: 0,
    })
    expect(
      data.entries.every((e) => e.origin === 'https://store.example' && !e.privateFields),
    ).toBe(true)
    const longest = [...data.entries].sort((a, b) => b.durationMs - a.durationMs)[0]
    expect(longest).toMatchObject({ pathname: '/products', phases: { wait: 840 } })
  })
  it('gives both paths the same two final steps and distinct image descriptions', () => {
    expect(captureSteps.slice(-2)).toEqual(openSteps)
    for (const browser of browsers)
      for (const device of devices) {
        const all = captureSteps.map((s) => lesson(s, browser, device, (en) => en))
        const zh = captureSteps.map((s) => lesson(s, browser, device, (_, zh) => zh))
        expect(new Set(all.map((a) => a.figure)).size).toBe(5)
        expect(zh.every((a) => Object.values(a).every((v) => /[\u4e00-\u9fff]/.test(v)))).toBe(true)
      }
  })
  it('recognizes iPadOS in desktop mode and distinguishes Safari from Chromium', () => {
    expect(likelyDevice('Mac OS X', 'MacIntel', 5)).toBe('iPhone / iPad')
    expect(likelyDevice('Mac OS X', 'MacIntel', 0)).toBe('Mac')
    expect(likelyDevice('iPhone', 'iPhone', 5)).toBe('iPhone / iPad')
    expect(likelyDevice('Android', 'Linux', 5)).toBe('Android')
    expect(likelyDevice('Windows', 'Win32', 0)).toBe('Windows')
    expect(likelyBrowser('AppleWebKit Safari')).toBe('Safari (Mac)')
    expect(likelyBrowser('Chrome Safari Edg')).toBe('Chrome / Edge')
    expect(likelyBrowser('Mozilla Firefox')).toBe('Firefox')
  })
})
