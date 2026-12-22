<script lang="ts">
	import { siGithub, siNpm, siRust } from 'simple-icons';
	import BrandIcon from '../lib/BrandIcon.svelte';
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

	const external = [
		{ href: 'https://github.com/eugenehp/react-native-uuid', label: 'GitHub', icon: siGithub },
		{ href: 'https://www.npmjs.com/package/react-native-uuid', label: 'npm', icon: siNpm },
		// crates.io is the Rust package registry
		{ href: 'https://crates.io/crates/react-native-uuid', label: 'crates.io', icon: siRust }
	];
</script>

<svelte:head>
	<link rel="icon" href="{root}favicon.svg" type="image/svg+xml" />
	<link rel="apple-touch-icon" href="{root}apple-touch-icon.png" />
	<meta name="theme-color" content="#6d28d9" />
</svelte:head>

<header>
	<nav>
		<a class="brand" href={resolve('/')}>react-native-uuid</a>
		<div class="links">
			{#each pages as [route, label] (route)}
				<a href={resolve(route)} aria-current={page.route.id === route ? 'page' : undefined}>{label}</a>
			{/each}
			<a href="{root}api/js/">JS API</a>
			<a href="{root}api/rust/react_native_uuid/">Rust API</a>
		</div>
		<div class="external">
			{#each external as link (link.href)}
				<!-- On phones only the icon shows; the label stays for screen readers -->
				<a class="ext" href={link.href} aria-label={link.label} title={link.label}
					><BrandIcon icon={link.icon} /><span class="label">{link.label}</span></a
				>
			{/each}
		</div>
	</nav>
</header>

<main>
	{@render children()}
</main>

<footer>
	<span>MIT licensed</span>
	{#each external as link (link.href)}
		<a class="ext" href={link.href}><BrandIcon icon={link.icon} />{link.label}</a>
	{/each}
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
	@media (max-width: 640px) {
		/* Phones: smaller tables whose text columns wrap, so the number
		   columns stay on screen */
		:global(table) {
			font-size: 0.85rem;
		}
		:global(th),
		:global(td) {
			padding: 0.35rem 0.4rem;
		}
		:global(td code) {
			overflow-wrap: anywhere;
		}
		/* ...but keep short names like v4() on one line */
		:global(td:first-child) {
			min-width: 5.2rem;
		}
		:global(pre) {
			font-size: 0.8em;
		}
	}
	/* Numbers never break; headers may wrap on narrow screens */
	:global(td.num) {
		white-space: nowrap;
	}
	:global(td.num),
	:global(th.num) {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	header {
		border-bottom: 1px solid var(--border);
	}
	/* Desktop: one row (brand, page links, external links). Phones: brand and
	   external icons on top, page links in one scrollable row below. */
	nav {
		display: grid;
		grid-template-columns: auto 1fr auto;
		grid-template-areas: 'brand links external';
		gap: 0.5rem 1.5rem;
		align-items: center;
		max-width: 60rem;
		margin: 0 auto;
		padding: 0.8rem 1rem;
	}
	.brand {
		grid-area: brand;
	}
	.links {
		grid-area: links;
		display: flex;
		gap: 1rem;
		white-space: nowrap;
	}
	.external {
		grid-area: external;
		display: flex;
		gap: 1rem;
	}
	@media (max-width: 860px) {
		nav {
			grid-template-columns: 1fr auto;
			grid-template-areas: 'brand external' 'links links';
			padding: 0.6rem 1rem 0;
		}
		.links {
			overflow-x: auto;
			padding-bottom: 0.6rem;
			scrollbar-width: none;
		}
		.external .label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.external .ext :global(svg) {
			width: 1.35em;
			height: 1.35em;
		}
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
		display: flex;
		flex-wrap: wrap;
		gap: 1.2rem;
		align-items: center;
	}
	.ext {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	footer .ext {
		color: var(--muted);
	}
</style>
