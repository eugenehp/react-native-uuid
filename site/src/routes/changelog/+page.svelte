<script lang="ts">
	import Seo from '../../lib/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title="Changelog" description="Release notes for react-native-uuid, the react-native-uuid Rust crate and @react-native-uuid/rust." />

<h1>Changelog</h1>
<p class="muted">
	All three packages (<code>react-native-uuid</code> on npm, the Rust crate and
	<code>@react-native-uuid/rust</code>) share one version.
</p>

<nav class="versions" aria-label="Versions">
	{#each data.versions as { version } (version)}
		<a href="#{version}">{version}</a>
	{/each}
</nav>

<!-- Rendered from the repository's own CHANGELOG.md at build time -->
<article class="changelog">
	{@html data.html}
</article>

<style>
	.muted {
		color: var(--muted);
	}
	.versions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 0.9rem;
		margin: 1rem 0 1.5rem;
	}
	.changelog :global(h2) {
		margin-top: 2.2rem;
		padding-bottom: 0.3rem;
		border-bottom: 1px solid var(--border);
		scroll-margin-top: 1rem;
	}
	.changelog :global(h2 small) {
		color: var(--muted);
		font-weight: 400;
		font-size: 0.8em;
	}
	.changelog :global(li) {
		margin: 0.25rem 0;
	}
</style>
