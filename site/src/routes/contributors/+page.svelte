<script lang="ts">
	import Seo from '../../lib/Seo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Seo title="Contributors" description="The people who have contributed to react-native-uuid." />

<h1>Contributors</h1>
<p>
	Thank you to everyone who has contributed code to react-native-uuid. Want to help? See
	<a href="https://github.com/eugenehp/react-native-uuid/blob/master/CONTRIBUTING.md"
		>CONTRIBUTING.md</a
	>.
</p>

{#if data.contributors.length}
	<ul class="grid">
		{#each data.contributors as c (c.login)}
			<li>
				<a href={c.url}>
					<img src={c.avatar} alt="" width="48" height="48" loading="lazy" />
					<span class="login">{c.login}</span>
					<span class="count">{c.contributions} commit{c.contributions === 1 ? '' : 's'}</span>
				</a>
			</li>
		{/each}
	</ul>
{:else}
	<p>The list couldn't be loaded when this page was built.</p>
{/if}
<p class="muted">
	From GitHub when the site was built; bots are left out. Full history:
	<a href={data.graphUrl}>contributors on GitHub</a>.
</p>

<style>
	.grid {
		list-style: none;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
		gap: 0.75rem;
	}
	.grid a {
		display: grid;
		grid-template-columns: 48px 1fr;
		grid-template-rows: auto auto;
		column-gap: 0.75rem;
		align-items: center;
		padding: 0.6rem;
		border: 1px solid var(--border);
		border-radius: 10px;
		text-decoration: none;
		color: var(--fg);
	}
	.grid a:hover {
		border-color: var(--accent);
	}
	img {
		grid-row: span 2;
		border-radius: 50%;
	}
	.login {
		font-weight: 600;
	}
	.count,
	.muted {
		color: var(--muted);
		font-size: 0.9em;
	}
</style>
