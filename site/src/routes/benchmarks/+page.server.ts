import { readRepoJson } from '../../lib/server/repo';
import type { PageServerLoad } from './$types';

type Performance = {
	generatedAt: string;
	node: string;
	machine: { platform: string; arch: string };
	iterations: number;
	runs: number;
	uuidVersion: string;
	results: { case: string; opsPerSec: number; uuidOpsPerSec: number; ratio: number }[];
};

type Security = {
	generatedAt: string;
	config: { uuidSamples: number; rngSamples: number };
	checks: { name: string; value: number; threshold: number; pass: boolean }[];
	pass: boolean;
};

// The stored results in benchmarks/results/ (npm run bench:perf, bench:security)
export const load: PageServerLoad = () => ({
	performance: readRepoJson<Performance>('benchmarks/results/performance-benchmark.json'),
	security: readRepoJson<Security>('benchmarks/results/security-benchmark.json')
});
