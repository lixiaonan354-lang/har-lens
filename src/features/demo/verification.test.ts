import { it, expect } from 'vitest'
import { translators } from '../../i18n/locale'
import { demoArchive } from './generate'
import { parseArchive } from '../parser/parse'
import { preparePlans, projectEntry } from '../diagnostics/plans'
import { simulate, quickWins } from '../diagnostics/simulator'
import { sensitivities } from '../diagnostics/rules/profiles'
import { diagnosticsMarkdown, diagnosticsJson, aiFixContext } from '../diagnostics/exporter'
import { buildRows, compareDatasets, defaults } from '../diff/diffEngine'
import { diffMarkdown } from '../diff/report'
import { safeCurl } from '../waterfall/curl'

it('keeps identical scores and projections across small-audit and worker paths', async () => {
  const recording = await parseArchive(demoArchive('slow'), 'slow.har')
  const direct = preparePlans(recording)
  const projected = preparePlans({ ...recording, entries: recording.entries.map(projectEntry) })
  for (const mode of sensitivities) {
    const plan = direct[mode]
    const remote = projected[mode]
    const wins = new Set(quickWins(plan))
    expect(remote.report).toEqual(plan.report)
    expect(quickWins(remote)).toEqual(quickWins(plan))
    expect(simulate(remote, wins)).toEqual(simulate(plan, wins))
  }
})

it('keeps signed URLs, redirects, request bodies and raw headers out of shared output in both languages', async () => {
  const read = (time: number, value: string) =>
    parseArchive(
      JSON.stringify({
        log: {
          entries: [
            {
              startedDateTime: '2026-01-01T00:00:00Z',
              request: {
                method: 'GET',
                url:
                  'https://images.example/cover.png?X-Amz-Signature=' +
                  value +
                  '&next=%2Faccount%3Ftoken%3D' +
                  value +
                  '&album=birds',
                headers: [{ name: 'Authorization', value: 'Bearer ' + value }],
                postData: { text: value },
              },
              response: {
                status: 200,
                bodySize: 850000,
                content: { size: 850000, mimeType: 'image/png', text: value },
                headers: [
                  { name: 'Set-Cookie', value },
                  { name: 'Location', value: '/next?ticket=' + value },
                ],
              },
              time,
              timings: { wait: time - 50, receive: 50 },
            },
          ],
        },
      }),
      value + '.har',
    )
  const first = await read(150, 'example-marker-a')
  const next = await read(1250, 'example-marker-b')
  const entry = next.entries[0]!
  expect(entry.protectedCount).toBe(5)
  expect(JSON.stringify(entry.privateFields)).toContain('example-marker-b')
  expect(safeCurl(entry)).toContain('album=birds')
  expect(safeCurl(entry)).not.toContain('example-marker')
  const comparison = compareDatasets(first, next)
  const { rows, buckets } = buildRows(comparison, first, next, defaults)
  expect(buckets.regressed).toHaveLength(1)
  expect(buckets.regressed[0]?.phases?.ttfbDelta).toBe(1100)
  const plan = preparePlans(next).Standard
  const s = simulate(plan, new Set(quickWins(plan)))
  for (const tr of Object.values(translators)) {
    const outputs = [
      diagnosticsMarkdown(next, plan.report, plan, s, tr),
      diagnosticsJson(next, plan.report, plan, s),
      aiFixContext(plan, tr),
      diffMarkdown(comparison, rows, defaults, false, tr),
    ]
    for (const text of outputs)
      expect(text).not.toMatch(
        /example-marker|Authorization|Set-Cookie|Signature|album=|birds|privateFields/i,
      )
    expect(outputs[3]).toContain('cover.png')
    expect(outputs[2]).not.toContain('images.example')
  }
})
