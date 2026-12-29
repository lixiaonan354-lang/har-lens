# HAR Lens in 60 seconds

**Opening question** — The store loads in half the time. What happened to the reviews API?

Open [HAR Lens](https://lixiaonan354-lang.github.io/har-lens/) and use the built-in recordings. They are deterministic, use reserved domains and exercise the real workers. Avoid capturing personal tabs, a live HAR or clipboard contents. At 1600 × 900, leave a short strip below the app for captions. Wait for each figure to settle before pointing to a number.

| Seconds | On screen                                                                                              | Narration or caption                                                                                              |
| ------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| 0–4     | Switch the landing preview from v1 to v2.                                                              | The page got faster. What happened to reviews?                                                                    |
| 4–13    | Open **New to HAR?**. Show Network, reload, then export.                                               | Record the slow action. Export a sanitized HAR, or use a sample.                                                  |
| 13–17   | Close the guide. Open **Slow E-Commerce v1**. Point to the shield.                                     | A local worker parsed 120 requests and masked six fields.                                                         |
| 17–23   | Open **Waterfall**, then `recommendations`.                                                            | This request spent 1.62 of its 2.05 seconds waiting for the first byte.                                           |
| 23–32   | Close the inspector. Load the 10,000-request sample, open **Waterfall**, scroll and drag the overview. | The labels and bars share a single scroll position. Only the nearby rows are mounted.                             |
| 32–37   | Return to v1. Open **Diagnostics**. Switch to Relaxed, Strict, then Standard.                          | Compare the wait thresholds and see which findings change.                                                        |
| 37–42   | Toggle text compression, then **Apply All Quick Wins**.                                                | The projected score moves from 36 to 47 to 57. The estimated saving is 2.03 MB.                                   |
| 42–46   | Show the Nginx rule and **Copy Snippet**.                                                              | Review the suggested configuration in staging. Record again to measure the result.                                |
| 46–50   | Choose **Version Diff** → **Compare Demo v1 vs v2**.                                                   | The recorded span fell from 4.71 to 2.25 seconds.                                                                 |
| 50–57   | Expand the red `reviews` row. Hold on the timing deltas.                                               | Reviews slowed by 172 milliseconds. Waiting rose by 184, while queueing fell by 12. Check queries and cache hits. |
| 57–60   | Choose **Export Diff Markdown**. End on the expanded row.                                              | Attach the comparison to a pull request after reviewing the paths.                                                |

**For a live walkthrough**, [start the four-step tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1). The stress sample is optional. The diagnosis step uses the actual profile switcher, simulator and clipboard. Exit to restore the recording that was open before the tour.

## Screenshot checklist

Use 1440 × 900 for desktop and 390 × 844 at 2× for the phone. Move the cursor away from the selection and wait for fonts to load. Use reduced motion for stills.

- [x] [Waterfall](images/waterfall.png) · labels, ruler, overview and long `recommendations` wait in one frame
- [x] [Diagnostics](images/diagnostics.png) · Standard, both quick wins, 36 current and 57 projected
- [x] [Comparison](images/diff.png) · one expanded regression, overall totals and Markdown export
- [x] [Mobile navigation](images/phone-menu.png) · active tab, search, settings and a sliver of the workspace
- [x] [First import](images/phone-export.png) · highlighted export button and the practice-file action
- [x] [Inspector](images/phone-timing.png) · timing breakdown, pull handle and visible units
- [x] [Report](examples/comparison.md) · inspect the exported comparison for masked or omitted fields before publishing

For a separate touch clip, open the rail from the left edge, hold Diagnostics and drag it above Waterfall. Close the rail, swipe through the import lesson and open the language sheet. Pull down to dismiss each layer. Finish by selecting and dismissing a request on the timeline. Keep vertical scrolling visible during the recording.

## Rebuild the downloads

The [desktop walkthrough](media/har-lens-demo-en.mp4), [Chinese walkthrough](media/har-lens-demo.mp4) and [touch recording](media/HAR-Lens-mobile.mp4) use the built-in samples. The touch overlay visualizes contact points during playback. The screen recordings are documentation and stay outside the application bundle.

On Linux with Node 24 and Info-ZIP, run these commands after installing dependencies.

```sh
npm run build:offline
node scripts/package-showcase.mjs
cd .cache/showcase/files
sha256sum -c HAR-Lens-SHA256SUMS.txt
unzip -t HAR-Lens-Starter.zip
```

The starter kit contains the portable app and a controlled comparison. Both recordings have six synthetic requests. For the second file, increase the wait of `/products` by 200 ms and adjust its total duration by the same amount. The script does this automatically and includes the [reference result](examples/practice.zh-CN.md).

For a tagged version, the manual [Prepare release downloads](../.github/workflows/release.yml) workflow builds the application and sample data from the specified tag. Documentation media and the packaging script come from `main`. Run it on `main` for an existing draft, check its file digests and publish after review. This workflow never publishes a draft, replaces an existing attachment or moves a tag.
