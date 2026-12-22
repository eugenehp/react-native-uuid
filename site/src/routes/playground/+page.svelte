<script lang="ts">
	import Seo from '../../lib/Seo.svelte';
	import { onMount } from 'svelte';

	type Lib = typeof import('react-native-uuid');
	type Rust = typeof import('@react-native-uuid/rust');

	// Both libraries load in the browser only (the page is prerendered as a shell)
	let js = $state.raw<Lib>();
	let rust = $state.raw<Rust>();
	let loadError = $state('');

	onMount(async () => {
		try {
			js = await import('react-native-uuid');
			const r = await import('@react-native-uuid/rust');
			await r.init();
			rust = r;
		} catch (e) {
			loadError = String(e);
		}
	});

	const generators = ['v1', 'v4', 'v6', 'v7'] as const;
	type Generator = (typeof generators)[number];
	let results = $state<Partial<Record<Generator, { js: string; rust: string }>>>({});

	function generate(name: Generator) {
		const j = js;
		const r = rust;
		if (!j || !r) return;
		const call = {
			v1: () => ({ js: j.v1(), rust: r.v1() }),
			v4: () => ({ js: j.v4(), rust: r.v4() }),
			v6: () => ({ js: j.v6(), rust: r.v6() }),
			v7: () => ({ js: j.v7(), rust: r.v7() })
		};
		results[name] = call[name]();
	}

	let name = $state('example.com');
	let namespace = $state('6ba7b810-9dad-11d1-80b4-00c04fd430c8');
	const nameBased = $derived.by(() => {
		if (!js || !rust) return undefined;
		try {
			const out = {
				v3: { js: js.v3(name, namespace), rust: rust.v3(name, namespace) },
				v5: { js: js.v5(name, namespace), rust: rust.v5(name, namespace) }
			};
			return { ...out, same: out.v3.js === out.v3.rust && out.v5.js === out.v5.rust };
		} catch (e) {
			return { error: String(e) };
		}
	});

	let input = $state('017f22e2-79b0-7cc3-98c4-dc0c0c07398f');
	const checked = $derived.by(() => {
		if (!js) return undefined;
		const valid = js.validate(input);
		return { valid, version: valid ? js.version(input) : undefined };
	});

	type Row = { name: string; js: number; rust: number };
	let bench = $state<Row[]>([]);
	let running = $state(false);

	const opsPerSec = (fn: () => unknown, n: number) => {
		fn();
		const start = performance.now();
		for (let i = 0; i < n; i++) fn();
		return n / ((performance.now() - start) / 1000);
	};

	async function runBenchmark() {
		if (!js || !rust || running) return;
		const j = js;
		const r = rust;
		running = true;
		bench = [];
		const cases: [string, () => unknown, () => unknown, number][] = [
			['v4()', () => j.v4({}), () => r.v4(), 200_000],
			['v7()', () => j.v7(), () => r.v7(), 200_000],
			['v5(name, DNS)', () => j.v5('example.com', j.DNS), () => r.v5('example.com', r.DNS), 100_000],
			['1,000 × v7 (batch)', () => { for (let i = 0; i < 1000; i++) j.v7(); }, () => r.v7Batch(1000), 200]
		];
		for (const [label, a, b, n] of cases) {
			// Let the page repaint between cases
			await new Promise((done) => setTimeout(done, 0));
			bench = [...bench, { name: label, js: opsPerSec(a, n), rust: opsPerSec(b, n) }];
		}
		running = false;
	}

	const fmt = (n: number) =>
		n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}K` : n.toFixed(0);
</script>

<Seo title="Playground" description="Generate RFC 9562 UUIDs (v1, v3, v4, v5, v6, v7) in your browser with react-native-uuid (JavaScript) and its Rust backend (WebAssembly), compare their output and benchmark them." />

<h1>Playground</h1>
<p>
	UUIDs generated in your browser by <code>react-native-uuid</code> (JavaScript) and
	<code>@react-native-uuid/rust</code> (Rust compiled to WebAssembly).
</p>

{#if loadError}
	<p class="error">Couldn't load the libraries: {loadError}</p>
{:else if !js || !rust}
	<p class="muted">Loading…</p>
{:else}
	<section>
		<h2>Generate</h2>
		<div class="buttons">
			{#each generators as g (g)}
				<button onclick={() => generate(g)}>{g}()</button>
			{/each}
		</div>
		<table class="results">
			<thead><tr><th></th><th>JavaScript</th><th>Rust (WebAssembly)</th></tr></thead>
			<tbody>
				{#each generators as g (g)}
					<tr>
						<td><code>{g}()</code></td>
						<td data-label="JS"><code>{results[g]?.js ?? '—'}</code></td>
						<td data-label="Rust"><code>{results[g]?.rust ?? '—'}</code></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section>
		<h2>Name-based (v3, v5)</h2>
		<p class="muted">The same name and namespace always give the same UUID, in JavaScript and in Rust.</p>
		<label>Name <input bind:value={name} /></label>
		<label>Namespace <input bind:value={namespace} size="38" /></label>
		{#if nameBased && 'error' in nameBased}
			<p class="error">{nameBased.error}</p>
		{:else if nameBased}
			<table class="results">
				<thead><tr><th></th><th>JavaScript</th><th>Rust (WebAssembly)</th></tr></thead>
				<tbody>
					{#each [['v3', nameBased.v3], ['v5', nameBased.v5]] as const as [label, pair] (label)}
						<tr>
							<td><code>{label}</code></td>
							<td data-label="JS"><code>{pair.js}</code></td>
							<td data-label="Rust"><code>{pair.rust}</code></td>
						</tr>
					{/each}
				</tbody>
			</table>
			<p class={nameBased.same ? 'ok' : 'error'}>
				{nameBased.same ? '✓ JavaScript and Rust match' : '✗ JavaScript and Rust differ'}
			</p>
		{/if}
	</section>

	<section>
		<h2>Validate</h2>
		<label>UUID <input bind:value={input} size="38" /></label>
		{#if checked}
			<p class={checked.valid ? 'ok' : 'error'}>
				{checked.valid ? `✓ valid, version ${checked.version}` : '✗ not a valid UUID'}
			</p>
		{/if}
	</section>

	<section>
		<h2>Benchmark</h2>
		<p class="muted">
			Operations per second in this browser. Single calls cross the JS/WebAssembly boundary each
			time; batches amortize it.
		</p>
		<button onclick={runBenchmark} disabled={running}>{running ? 'Running…' : 'Run benchmark'}</button>
		{#if bench.length}
			<table>
				<thead>
					<tr><th></th><th class="num">JavaScript</th><th class="num">Rust (WebAssembly)</th></tr>
				</thead>
				<tbody>
					{#each bench as row (row.name)}
						<tr>
							<td><code>{row.name}</code></td>
							<td class="num">{fmt(row.js)}</td>
							<td class="num">{fmt(row.rust)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
{/if}

<style>
	.buttons {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	button {
		font: inherit;
		padding: 0.35rem 0.8rem;
		border-radius: 6px;
		border: 1px solid var(--border);
		background: var(--panel);
		color: var(--fg);
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.6;
	}
	label {
		display: block;
		margin: 0.4rem 0;
	}
	input {
		box-sizing: border-box;
		width: min(100%, 27rem);
		display: block;
		margin-top: 0.2rem;
		font: inherit;
		font-family: ui-monospace, Menlo, monospace;
		padding: 0.3rem 0.5rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--bg);
		color: var(--fg);
	}
	.muted {
		color: var(--muted);
	}
	.ok {
		color: #15803d;
	}
	.error {
		color: #b91c1c;
	}
	td code {
		white-space: nowrap;
	}

	/* Phones: each row stacks its JS and Rust values (two UUIDs don't fit side
	   by side) */
	@media (max-width: 640px) {
		.results thead {
			display: none;
		}
		.results tr {
			display: grid;
			grid-template-columns: 2.6rem 1fr;
			padding: 0.35rem 0;
			border-bottom: 1px solid var(--border);
		}
		.results td {
			border: none;
			padding: 0.1rem 0.4rem;
		}
		.results td:first-child {
			grid-row: span 2;
		}
		.results td[data-label]::before {
			content: attr(data-label);
			display: block;
			color: var(--muted);
			font-size: 0.75em;
		}
		.results td:first-child {
			min-width: 0;
		}
		input {
			font-size: 0.85em;
		}
	}
</style>
