## HAR Lens · Release comparison

| Metric        | Baseline |  Target |   Change |
| ------------- | -------: | ------: | -------: |
| Load span     |   4.71 s |  2.25 s |  −2.47 s |
| Transfer size |  7.48 MB | 1.78 MB | −5.70 MB |
| Requests      |      120 |      95 |      −25 |
| P95 TTFB      |   437 ms |  156 ms |  −281 ms |
| Health score  |       36 |     100 |      +64 |

**1 regressed** · 121 changes · 121 pairs including unmatched requests

Thresholds: 15% and at least 25 ms or 10 KB in the same metric. Origin matching enabled.

| Request                                                | Result    | Match      | Duration Δ | Transfer Δ |  TTFB Δ | Regression hint                                        |
| ------------------------------------------------------ | --------- | ---------- | ---------: | ---------: | ------: | ------------------------------------------------------ |
| `https://api.orbit.example/v1/products/204/reviews`    | regressed | exact      |    +172 ms |   −10.6 KB | +184 ms | TTFB +184 ms — check backend queries and cache misses. |
| `https://img.orbit.example/images/hero.webp`           | improved  | heuristic  |    −3.42 s |   −2.32 MB | −305 ms | —                                                      |
| `https://api.orbit.example/v1/recommendations`         | improved  | exact      |    −1.79 s |   −46.6 KB | −1.49 s | —                                                      |
| `https://cdn.orbit.example/assets/main.9f8e7d.js`      | improved  | normalized |    −1.64 s |  −705.1 KB | −357 ms | —                                                      |
| `https://cdn.orbit.example/assets/checkout.9f8e7d.js`  | improved  | normalized |    −1.43 s |  −292.6 KB | −676 ms | —                                                      |
| `https://api.orbit.example/v1/catalog`                 | improved  | normalized |    −1.29 s |        0 B | −1.13 s | —                                                      |
| `https://api.orbit.example/v1/cart`                    | improved  | exact      |    −947 ms |    −1.6 KB | −919 ms | —                                                      |
| `https://cdn.orbit.example/assets/vendor-9f8e7d.js`    | improved  | normalized |    −916 ms |  −389.1 KB | −135 ms | —                                                      |
| `https://cdn.orbit.example/assets/app.9f8e7d.css`      | improved  | normalized |    −797 ms |  −249.1 KB | −117 ms | —                                                      |
| `https://shop.orbit.example/`                          | improved  | exact      |    −576 ms |   −41.5 KB | −297 ms | —                                                      |
| `https://fonts.orbit.example/inter-latin.woff2`        | improved  | exact      |    −377 ms |        0 B | −134 ms | —                                                      |
| `https://img.orbit.example/icons/feature-48.svg`       | improved  | exact      |    −215 ms |    −1.2 KB |  −93 ms | —                                                      |
| `https://api.orbit.example/v1/products`                | improved  | normalized |    −202 ms |    −2.7 KB |  −82 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-54.83ea2f.js` | improved  | normalized |    −201 ms |        0 B |  −82 ms | —                                                      |
| `https://img.orbit.example/catalog/product-41.webp`    | improved  | heuristic  |    −198 ms |   −26.1 KB |  −93 ms | —                                                      |
| `https://img.orbit.example/catalog/product-90.webp`    | improved  | heuristic  |    −193 ms |    −6.5 KB |  −98 ms | —                                                      |
| `https://img.orbit.example/catalog/product-83.webp`    | improved  | heuristic  |    −192 ms |   −21.8 KB |  −97 ms | —                                                      |
| `https://img.orbit.example/catalog/product-53.webp`    | improved  | heuristic  |    −188 ms |   −20.7 KB |  −71 ms | —                                                      |
| `https://cdn.orbit.example/css/section-46.83ea2f.css`  | improved  | normalized |    −187 ms |    −9.4 KB |  −70 ms | —                                                      |
| `https://img.orbit.example/catalog/product-40.webp`    | improved  | heuristic  |    −184 ms |   −24.1 KB |  −81 ms | —                                                      |
| `https://img.orbit.example/catalog/product-33.webp`    | improved  | heuristic  |    −183 ms |   −10.1 KB |  −80 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-34.83ea2f.js` | improved  | normalized |    −181 ms |        0 B |  −92 ms | —                                                      |
| `https://api.orbit.example/v1/products`                | improved  | normalized |    −180 ms |    −2.7 KB |  −91 ms | —                                                      |
| `https://img.orbit.example/catalog/product-82.webp`    | improved  | heuristic  |    −178 ms |   −19.8 KB |  −85 ms | —                                                      |
| `https://cdn.orbit.example/css/section-76.83ea2f.css`  | improved  | normalized |    −176 ms |   −11.4 KB |  −97 ms | —                                                      |
| `https://img.orbit.example/catalog/product-52.webp`    | improved  | heuristic  |    −174 ms |   −18.7 KB |  −59 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-45.83ea2f.js` | improved  | normalized |    −173 ms |    −8.4 KB |  −58 ms | —                                                      |
| `https://stats.orbit.example/events`                   | improved  | exact      |    −170 ms |        0 B |  −69 ms | —                                                      |
| `https://img.orbit.example/catalog/product-32.webp`    | improved  | heuristic  |    −169 ms |    −8.1 KB |  −68 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-94.83ea2f.js` | improved  | normalized |    −168 ms |        0 B |  −63 ms | —                                                      |
| `https://cdn.orbit.example/css/section-26.83ea2f.css`  | improved  | normalized |    −166 ms |      −8 KB |  −79 ms | —                                                      |
| `https://img.orbit.example/catalog/product-81.webp`    | improved  | heuristic  |    −165 ms |   −17.8 KB |  −74 ms | —                                                      |
| `https://img.orbit.example/icons/feature-88.svg`       | improved  | exact      |    −164 ms |    −1.5 KB |  −74 ms | —                                                      |
| `https://img.orbit.example/catalog/product-13.webp`    | improved  | heuristic  |    −163 ms |   −28.9 KB |  −90 ms | —                                                      |
| `https://img.orbit.example/catalog/product-50.webp`    | improved  | heuristic  |    −162 ms |   −14.7 KB |  −35 ms | —                                                      |
| `https://img.orbit.example/catalog/product-20.webp`    | improved  | heuristic  |    −162 ms |   −13.5 KB |  −90 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-75.83ea2f.js` | improved  | normalized |    −161 ms |   −10.5 KB |  −85 ms | —                                                      |
| `https://img.orbit.example/catalog/product-51.webp`    | improved  | heuristic  |    −159 ms |   −16.7 KB |  −47 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-44.83ea2f.js` | improved  | normalized |    −159 ms |        0 B |  −46 ms | —                                                      |
| `https://stats.orbit.example/events`                   | improved  | exact      |    −158 ms |        0 B |  −96 ms | —                                                      |
| `https://img.orbit.example/catalog/product-62.webp`    | improved  | heuristic  |    −157 ms |    −9.3 KB |  −95 ms | —                                                      |
| `https://img.orbit.example/catalog/product-31.webp`    | improved  | heuristic  |    −156 ms |    −6.1 KB |  −57 ms | —                                                      |
| `https://img.orbit.example/icons/feature-38.svg`       | improved  | exact      |    −155 ms |    −1.1 KB |  −57 ms | —                                                      |
| `https://img.orbit.example/catalog/product-93.webp`    | improved  | heuristic  |    −154 ms |   −12.4 KB |  −52 ms | —                                                      |
| `https://cdn.orbit.example/assets/widget-25.83ea2f.js` | improved  | normalized |    −152 ms |     −42 KB |  −68 ms | —                                                      |
| `https://api.orbit.example/v1/products`                | improved  | normalized |    −151 ms |    −2.7 KB |  −63 ms | —                                                      |
| `https://img.orbit.example/catalog/product-80.webp`    | improved  | heuristic  |    −150 ms |   −15.8 KB |  −62 ms | —                                                      |
| `https://stats.orbit.example/events`                   | improved  | exact      |    −149 ms |        0 B |  −79 ms | —                                                      |
| `https://img.orbit.example/catalog/product-12.webp`    | improved  | heuristic  |    −148 ms |  −120.6 KB |  −78 ms | —                                                      |
| `https://stats.orbit.example/events`                   | improved  | exact      |    −148 ms |        0 B |  −24 ms | —                                                      |

Shows up to 50 changes, regressions first. Headers, request bodies and query values are excluded. Review paths before sharing.
