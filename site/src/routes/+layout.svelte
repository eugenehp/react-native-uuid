<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// The API reference isn't a SvelteKit route: it's static HTML copied into
	// build/api/ by scripts/build-api-docs.sh
	const root = resolve('/');

	const pages = [
		['/playground', 'Playground'],
		['/benchmarks', 'Benchmarks'],
		['/changelog', 'Changelog'],
		['/contributors', 'Contributors']
	] as const;
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<nav>
		<a class="brand" href={resolve('/')}>react-native-uuid</a>
		{#each pages as [route, label] (route)}
			<a href={resolve(route)} aria-current={page.route.id === route ? 'page' : undefined}>{label}</a>
		{/each}
		<a href="{root}api/js/">JS API</a>
		<a href="{root}api/rust/react_native_uuid/">Rust API</a>
		<span class="spacer"></span>
		<a href="https://github.com/eugenehp/react-native-uuid">GitHub</a>
		<a href="https://www.npmjs.com/package/react-native-uuid">npm</a>
		<a href="https://crates.io/crates/react-native-uuid">crates.io</a>
	</nav>
</header>

<main>
	{@render children()}
</main>

<footer>
	MIT licensed · <a href="https://github.com/eugenehp/react-native-uuid/blob/master/CHANGELOG.md"
		>Changelog</a
	>
</footer>

<style>
	:global(:root) {
		--fg: #1b1f24;
		--muted: #5b6470;
		--bg: #ffffff;
		--panel: #f4f6f8;
		--border: #d9dee4;
		--accent: #6d28d9;
		color-scheme: light dark;
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			sans-serif;
		color: var(--fg);
		background: var(--bg);
		line-height: 1.55;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root) {
			--fg: #e6e9ed;
			--muted: #9aa4af;
			--bg: #111418;
			--panel: #1a1f25;
			--border: #2c333b;
			--accent: #a78bfa;
		}
	}
	:global(body) {
		margin: 0;
	}
	:global(a) {
		color: var(--accent);
	}
	:global(code),
	:global(pre) {
		font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
		font-size: 0.9em;
	}
	:global(pre) {
		background: var(--panel);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.9rem 1rem;
		overflow-x: auto;
	}
	:global(table) {
		border-collapse: collapse;
		width: 100%;
		margin: 0.5rem 0 1rem;
	}
	:global(th),
	:global(td) {
		border-bottom: 1px solid var(--border);
		padding: 0.4rem 0.6rem;
		text-align: left;
	}
	:global(td.num),
	:global(th.num) {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	header {
		border-bottom: 1px solid var(--border);
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		align-items: center;
		max-width: 60rem;
		margin: 0 auto;
		padding: 0.8rem 1rem;
	}
	nav a {
		color: var(--fg);
		text-decoration: none;
	}
	nav a:hover,
	nav a[aria-current='page'] {
		color: var(--accent);
	}
	.brand {
		font-weight: 700;
	}
	.spacer {
		flex: 1;
	}
	main {
		max-width: 60rem;
		margin: 0 auto;
		padding: 1rem;
	}
	footer {
		max-width: 60rem;
		margin: 2rem auto;
		padding: 1rem;
		color: var(--muted);
		border-top: 1px solid var(--border);
	}
</style>
