<script lang="ts">
	import Seo from '../lib/Seo.svelte';
	import { resolve } from '$app/paths';
	import { compact, reactNative } from '../lib/benchmarks';
	import { SITE_DESCRIPTION, SITE_URL } from '../lib/site';

	const root = resolve('/');

	const installs = [
		{
			label: 'JavaScript',
			note: 'React Native, browsers and Node.js. Pure JS, no dependencies.',
			code: 'npm install react-native-uuid'
		},
		{
			label: 'Rust backend',
			note: 'Same API, generated in Rust: JSI on React Native (New Architecture), WebAssembly elsewhere.',
			code: 'npm install react-native-uuid @react-native-uuid/rust'
		},
		{
			label: 'Rust crate',
			note: 'no_std, no allocation. Add the std feature for the system clock.',
			code: 'cargo add react-native-uuid --features std'
		}
	];
	let tab = $state(0);

	const perf = reactNative;

	// Structured data for search engines
	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'SoftwareSourceCode',
		name: 'react-native-uuid',
		description: SITE_DESCRIPTION,
		url: SITE_URL,
		codeRepository: 'https://github.com/eugenehp/react-native-uuid',
		license: 'https://opensource.org/licenses/MIT',
		programmingLanguage: ['TypeScript', 'JavaScript', 'Rust'],
		author: { '@type': 'Person', name: 'Eugene Hauptmann' }
	};
</script>

<Seo />
<svelte:head>
	{@html `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`}
</svelte:head>

<section class="hero">
	<h1>react-native-uuid</h1>
	<p class="lead">
		RFC 9562 UUIDs (v1, v3, v4, v5, v6, v7) for React Native, browsers, Node.js and Rust. Same API
		as the <a href="https://www.npmjs.com/package/uuid"><code>uuid</code></a> package, and the
		same output for the same inputs in every language.
	</p>
	<p class="cta">
		<a class="button" href={resolve('/playground')}>Try it in the browser</a>
		<a href="{root}api/js/">JS API</a> · <a href="{root}api/rust/react_native_uuid/">Rust API</a>
	</p>
</section>

<section>
	<div class="tabs" role="tablist">
		{#each installs as install, i (install.label)}
			<button role="tab" aria-selected={tab === i} onclick={() => (tab = i)}>{install.label}</button>
		{/each}
	</div>
	<pre><code>{installs[tab].code}</code></pre>
	<p class="muted">{installs[tab].note}</p>
</section>

<section>
	<h2>Usage</h2>
	<pre><code
			>{`import uuid from 'react-native-uuid';

uuid.v4();                         // random
uuid.v7();                         // time-ordered, strictly increasing
uuid.v5('example.com', uuid.DNS);  // name-based, deterministic
uuid.validate('cfbff0d1-9375-5685-968c-48ce8b15ae17'); // true`}</code
		></pre>
	<p>
		With the Rust backend, import from <code>@react-native-uuid/rust</code> instead; everything
		else stays the same.
	</p>
</section>

<section class="cards">
	<div>
		<h3>One output everywhere</h3>
		<p>
			The JS package, the Rust crate and the <code>uuid</code> package produce identical UUIDs for the
			same inputs, checked in CI against hundreds of shared test vectors.
		</p>
	</div>
	<div>
		<h3>Fast on React Native</h3>
		<p>
			Hermes interprets JavaScript; the Rust backend runs native code through JSI, 15-45x faster
			than the JS path.
		</p>
	</div>
	<div>
		<h3>Small</h3>
		<p>
			The Rust code is built without the standard library and adds about 20-35 KB to an app. The
			crate is <code>no_std</code> and never allocates.
		</p>
	</div>
</section>

<section>
	<h2>Performance on React Native</h2>
	<p class="muted">
		Operations per second in React Native 0.89 Release builds (iOS simulator and Android emulator on
		an Apple Silicon Mac). JS uses its native random source.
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
			{#each perf as row (row.fn)}
				<tr>
					<td><code>{row.fn}</code></td>
					<td class="num">{compact(row.ios.js)}</td>
					<td class="num">{compact(row.ios.rust)}</td>
					<td class="num">{compact(row.android.js)}</td>
					<td class="num">{compact(row.android.rust)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
	<p class="muted">
		More numbers (sizes, Node.js, randomness checks) on the
		<a href={resolve('/benchmarks')}>benchmarks</a> page; compare in your browser in the
		<a href={resolve('/playground')}>playground</a>.
	</p>
</section>

<style>
	.hero {
		padding: 2rem 0 1rem;
	}
	h1 {
		font-size: 2.4rem;
		margin: 0 0 0.5rem;
	}
	.lead {
		font-size: 1.15rem;
		max-width: 44rem;
	}
	.cta {
		display: flex;
		gap: 1rem;
		align-items: center;
		flex-wrap: wrap;
	}
	.button {
		background: var(--accent);
		color: white;
		padding: 0.55rem 1rem;
		border-radius: 8px;
		text-decoration: none;
		font-weight: 600;
	}
	.muted {
		color: var(--muted);
	}
	.tabs {
		display: flex;
		gap: 0.25rem;
		margin-top: 1rem;
	}
	.tabs button {
		font: inherit;
		background: none;
		border: 1px solid var(--border);
		border-bottom: none;
		border-radius: 8px 8px 0 0;
		padding: 0.35rem 0.9rem;
		color: var(--muted);
		cursor: pointer;
	}
	.tabs button[aria-selected='true'] {
		color: var(--fg);
		background: var(--panel);
	}
	.tabs + pre {
		margin-top: 0;
		border-top-left-radius: 0;
	}
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 1rem;
		margin: 2rem 0;
	}
	.cards div {
		border: 1px solid var(--border);
		border-radius: 10px;
		padding: 0 1rem;
	}
</style>
