import { expect, it } from 'vitest'
import { regressionHint } from './regression'
const baseline = {
  dnsDelta: 0,
  tcpDelta: 0,
  tlsDelta: 0,
  ttfbDelta: -400,
  downloadDelta: 9,
  blockedDelta: 0,
  sendDelta: 0,
  otherDelta: 0,
}

it.each([
  ['dnsDelta', 'DNS'],
  ['tcpDelta', 'TCP'],
  ['tlsDelta', 'TLS'],
  ['ttfbDelta', 'TTFB'],
  ['downloadDelta', 'Download'],
  ['blockedDelta', 'Queueing'],
  ['sendDelta', 'Upload'],
  ['otherDelta', 'Unattributed time'],
] as const)('selects the largest positive %s and ignores larger negative changes', (key, label) => {
  const text = regressionHint({ ...baseline, [key]: 330 }, true, 0, true)
  expect(text).toContain(label + ' +330 ms')
  expect(text).not.toContain('\n')
})
it('breaks ties consistently and avoids a backend claim with incomplete wait data', () => {
  const tied = { ...baseline, ttfbDelta: 24, tcpDelta: 24 }
  expect(regressionHint(tied, true, 0, true)).toContain('TTFB +24 ms')
  expect(regressionHint(tied, true, 0, false)).toContain('incomplete')
  expect(regressionHint({ ...baseline, downloadDelta: 0 }, true, 0, true)).toContain('coverage')
})
