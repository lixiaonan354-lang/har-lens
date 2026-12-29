import { expect, test } from 'vitest'
import { languageFor, preference, translators } from './locale'
import { chinese } from './zh-CN'
import { demoArchive } from '../features/demo/generate'
import { parseArchive } from '../features/parser/parse'
import { preparePlans } from '../features/diagnostics/plans'
import { aiFixContext, diagnosticsMarkdown } from '../features/diagnostics/exporter'
import { profiles, sensitivities } from '../features/diagnostics/rules/profiles'
import { findingText, adviceText } from '../features/diagnostics/localize'
import { regressionHint } from '../features/diff/regression'

const tr = translators['zh-CN']

test('limits persisted preferences and follows the system only on demand', () => {
  expect(preference('__proto__')).toBe('system')
  expect(languageFor('system', 'zh-Hans-CN')).toBe('zh-CN')
  expect(languageFor('system', 'de-DE')).toBe('en')
  expect(languageFor('en', 'zh-CN')).toBe('en')
  expect(tr.label('constructor')).toBe('constructor')
  expect(tr.recording('Network recordings.har')).toBe('Network recordings.har')
  expect(tr('Inspect {0}', '{1} $& / {0}')).toBe('查看 {1} $& / {0}')
})

test('keeps all substitutions intact when translating a message', () => {
  const fields = (s: string) => s.match(/\{\d+\}/g)?.sort() ?? []
  for (const [key, translated] of Object.entries(chinese)) {
    expect(fields(translated), key).toEqual(fields(key))
    expect(translated.trim().length).toBeGreaterThan(0)
  }
})

test('uses the active thresholds and the same snippet and scores in every profile', async () => {
  const data = await parseArchive(demoArchive('slow'), 'example.har')
  const plans = preparePlans(data)
  for (const profile of sensitivities) {
    const plan = plans[profile]
    const md = diagnosticsMarkdown(data, plan.report, plan, undefined, tr)
    expect(md).toContain('健康分 ' + plan.report.score)
    expect(md).toContain(profiles[profile].waitMs + ' ms')
    expect(md).not.toMatch(/demo-session|demo-only|privateFields/)
    expect(aiFixContext(plan, tr)).not.toMatch(/https?:|\.example|demo-session|demo-only/)
    for (const { finding, advice } of plan.actions) {
      const formatted = findingText(finding, profile, tr)
      expect(formatted.explanation).toMatch(/[\u4e00-\u9fff]/)
      expect(formatted.title).not.toBe(finding.title)
      expect(formatted.impact.value).toBe(finding.impact.value)
      const localized = adviceText(advice, tr)
      expect(localized.context).toMatch(/[\u4e00-\u9fff]/)
      expect(localized.snippet).toBe(advice.snippet)
      expect(md).toContain(localized.snippet)
    }
  }
})

test('keeps size-only regressions distinct from incomplete wait timing in Chinese', () => {
  const metrics = {
    dnsDelta: 0,
    tcpDelta: 0,
    tlsDelta: 0,
    ttfbDelta: 184,
    downloadDelta: 0,
    blockedDelta: 0,
    sendDelta: 0,
    otherDelta: 0,
  }
  expect(regressionHint(metrics, false, 1024, true, true)).toContain('传输量增加 1 KB')
  expect(regressionHint(metrics, true, 1024, false, true)).toContain('不完整')
  expect(regressionHint(metrics, true, 1024, true, true)).toContain('TTFB +184 ms')
})
