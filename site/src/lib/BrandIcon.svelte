<script lang="ts">
	// A brand mark from simple-icons (CC0), sized to the surrounding text.
	// Decorative: the link it sits in carries the text label.
	let { icon, size = '1.1em' }: { icon: { path: string }; size?: string } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
	<path d={icon.path} />
</svg>

<style>
	svg {
		vertical-align: -0.18em;
		flex: none;
	}
</style>
