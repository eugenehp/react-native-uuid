<script lang="ts">
	// Per-page <head>: title, description, canonical URL, Open Graph and Twitter
	// card. The canonical URL comes from the page's real path (base included).
	import { page } from '$app/state';
	import { CARD_IMAGE, SITE_NAME, SITE_DESCRIPTION } from './site';

	let { title, description = SITE_DESCRIPTION }: { title?: string; description?: string } =
		$props();

	const fullTitle = $derived(title ? `${title} · ${SITE_NAME}` : `${SITE_NAME}: RFC 9562 UUIDs for React Native, the web, Node.js and Rust`);
	const url = $derived(new URL(page.url.pathname, 'https://eugenehp.github.io').href);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />

	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={SITE_NAME} />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={CARD_IMAGE} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="react-native-uuid: RFC 9562 UUIDs for React Native, browsers, Node.js and Rust" />

	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={fullTitle} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={CARD_IMAGE} />
</svelte:head>
