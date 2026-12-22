# Performance Benchmark

Generated: 2026-12-22T06:02:12.402Z
Node: v26.0.0
Platform: darwin/arm64
Iterations per run: 200000, best of 7 runs

Operations per second in Node.js, compared with `uuid@14.0.3` in the same process. Numbers depend on the machine and its load; compare ratios rather than absolute values. React Native engines (Hermes) are slower in absolute terms.

| Case | react-native-uuid | uuid@14.0.3 | Ratio |
| --- | ---: | ---: | ---: |
| v1() | 6,332,011 | 474,047 | 13.36x |
| v3(name, DNS) | 781,471 | 306,513 | 2.55x |
| v4() | 9,244,227 | 9,662,244 | 0.96x |
| v4({}) (JS path) | 3,043,179 | 692,836 | 4.39x |
| v5(name, DNS) | 463,942 | 250,150 | 1.85x |
| v6() | 1,024,093 | 338,553 | 3.02x |
| v7() | 1,961,423 | 513,131 | 3.82x |
| validate(sample) | 15,288,719 | 18,756,228 | 0.82x |
| parse(sample) | 2,492,867 | 3,033,846 | 0.82x |
| stringify(parse(sample)) | 1,974,617 | 1,444,331 | 1.37x |

Unit: operations/second (higher is better). Ratio > 1 means react-native-uuid is faster.
