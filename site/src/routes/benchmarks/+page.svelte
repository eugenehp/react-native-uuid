<script lang="ts">
	import { resolve } from '$app/paths';
	import { reactNative, sizes } from '../../lib/benchmarks';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const perf = $derived(data.performance);
	const security = $derived(data.security);

	const fmt = (n: number) =>
		n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K` : String(n);
	const date = (iso: string) => iso.slice(0, 10);
	const round = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
</script>

<svelte:head>
	<title>Benchmarks · react-native-uuid</title>
</svelte:head>

<h1>Benchmarks</h1>
<p>
	Speed on React Native and Node.js, what the Rust backend adds to an app, and randomness checks.
	To measure in your own browser, use the <a href={resolve('/playground')}>playground</a>.
</p>

<section>
	<h2>React Native: JavaScript vs Rust</h2>
	<p class="muted">
		Operations per second in React Native 0.89 Release builds (4.0.0) on an Apple Silicon Mac: iOS
		simulator and Android emulator. Rust runs through JSI; JS uses its native random source.
	</p>
	<table>
		<thead>
			<tr>
				<th></th>
				<th class="num">iOS · JS</th>
				<th class="num">iOS · Rust</th>
				<th class="num">Android · JS</th>
				<th class="num">Android · Rust</th>
			</tr>
		</thead>
		<tbody>
			{#each reactNative as row (row.fn)}
				<tr>
					<td><code>{row.fn}</code></td>
					<td class="num">{row.iosJs}</td>
					<td class="num">{row.iosRust}</td>
					<td class="num">{row.androidJs}</td>
					<td class="num">{row.androidRust}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<section>
	<h2>Size of the Rust backend</h2>
	<p class="muted">
		Since 4.0.0 the native code is built without the Rust standard library and pre-linked to only
		what the C API uses. The WebAssembly module is about 16 KB gzipped.
	</p>
	<table>
		<thead>
			<tr><th></th><th class="num">3.1.x</th><th class="num">4.0.0</th></tr>
		</thead>
		<tbody>
			{#each sizes as row (row.what)}
				<tr>
					<td>{row.what}</td>
					<td class="num">{row.before}</td>
					<td class="num">{row.after}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<section>
	<h2>Node.js: react-native-uuid vs uuid@{perf.uuidVersion}</h2>
	<p class="muted">
		Operations per second, both in the same process, best of {perf.runs} runs of
		{perf.iterations.toLocaleString('en-US')} ({perf.node}, {perf.machine.platform}/{perf.machine.arch},
		{date(perf.generatedAt)}). Numbers depend on the machine and its load; compare the ratios.
	</p>
	<table>
		<thead>
			<tr>
				<th></th>
				<th class="num">react-native-uuid</th>
				<th class="num">uuid@{perf.uuidVersion}</th>
				<th class="num">ratio</th>
			</tr>
		</thead>
		<tbody>
			{#each perf.results as row (row.case)}
				<tr>
					<td><code>{row.case}</code></td>
					<td class="num">{fmt(row.opsPerSec)}</td>
					<td class="num">{fmt(row.uuidOpsPerSec)}</td>
					<td class="num">{row.ratio.toFixed(2)}×</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="muted">Regenerate with <code>npm run build && npm run bench:perf</code>.</p>
</section>

<section>
	<h2>Randomness and safety checks</h2>
	<p class="muted">
		{security.config.uuidSamples.toLocaleString('en-US')} v4 UUIDs and
		{security.config.rngSamples.toLocaleString('en-US')} random bytes ({date(security.generatedAt)}).
		Overall: <strong class={security.pass ? 'ok' : 'fail'}>{security.pass ? 'pass' : 'fail'}</strong>
	</p>
	<table>
		<thead>
			<tr><th>Check</th><th class="num">Value</th><th class="num">Limit</th><th></th></tr>
		</thead>
		<tbody>
			{#each security.checks as check (check.name)}
				<tr>
					<td>{check.name}</td>
					<td class="num">{round(check.value)}</td>
					<td class="num">{round(check.threshold)}</td>
					<td class={check.pass ? 'ok' : 'fail'}>{check.pass ? '✓' : '✗'}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="muted">Regenerate with <code>npm run build && npm run bench:security</code>.</p>
</section>

<style>
	.muted {
		color: var(--muted);
	}
	.ok {
		color: #15803d;
	}
	.fail {
		color: #b91c1c;
	}
</style>
