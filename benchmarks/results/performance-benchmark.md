# Performance Benchmark

Generated: 2026-12-22T11:17:51.890Z
Node: v26.0.0
Platform: darwin/arm64
Iterations per run: 50000, best of 40 runs

Operations per second in Node.js, compared with `uuid@14.0.3` in the same process. Numbers depend on the machine and its load; compare ratios rather than absolute values. React Native engines (Hermes) are slower in absolute terms.

| Case | react-native-uuid | uuid@14.0.3 | Ratio |
| --- | ---: | ---: | ---: |
| v1() | 4,046,931 | 369,605 | 10.95x |
| v3(name, DNS) | 1,470,289 | 169,661 | 8.67x |
| v4() | 11,280,848 | 10,414,046 | 1.08x |
| v4({}) (JS path) | 5,192,445 | 1,199,753 | 4.33x |
| v5(name, DNS) | 396,399 | 213,551 | 1.86x |
| v6() | 3,145,957 | 263,294 | 11.95x |
| v7() | 4,173,071 | 1,116,536 | 3.74x |
| validate(sample) | 21,267,546 | 18,061,137 | 1.18x |
| parse(sample) | 4,541,171 | 3,897,888 | 1.17x |
| stringify(parse(sample)) | 2,912,678 | 2,098,592 | 1.39x |

Unit: operations/second (higher is better). Ratio > 1 means react-native-uuid is faster.
