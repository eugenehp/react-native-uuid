<script lang="ts">
	// Grouped horizontal bars: how many times faster Rust (JSI) is than JS on
	// React Native, per function (group) and platform (series). One measure,
	// one linear axis from 0.
	import { compact } from '../benchmarks';

	type Row = {
		fn: string;
		ios: { js: number; rust: number };
		android: { js: number; rust: number };
	};
	let { rows }: { rows: Row[] } = $props();

	const series = [
		{ key: 'ios', label: 'iOS', color: 'var(--viz-1)' },
		{ key: 'android', label: 'Android', color: 'var(--viz-2)' }
	] as const;

	// Geometry in CSS pixels: the chart is drawn at its container's width, so
	// text keeps its size on any screen. 960 until measured (prerendered HTML).
	let width = $state(0);
	const W = $derived(width > 0 ? width : 960);
	// Narrow screens: category labels go above their bars instead of on the left
	const narrow = $derived(W < 520);
	const left = $derived(narrow ? 2 : 120); // category labels
	const right = 56; // value labels past the bar tips
	const label = $derived(narrow ? 20 : 0); // label row above each group
	const bar = 18; // <= 24px marks
	const gap = 2; // surface gap between touching bars
	const groupGap = 22;
	const top = 8;
	const axis = 28;

	const bars = $derived(
		rows.flatMap((row, g) =>
			series.map((s, i) => {
				const { js, rust } = row[s.key];
				return {
					fn: row.fn,
					series: s.label,
					color: s.color,
					js,
					rust,
					speedup: rust / js,
					y: top + g * (2 * bar + gap + groupGap + label) + label + i * (bar + gap)
				};
			})
		)
	);
	// Top of each group (function), for its label
	const groups = $derived(
		rows.map((row, g) => ({ fn: row.fn, y: top + g * (2 * bar + gap + groupGap + label) }))
	);
	const max = $derived(Math.ceil(Math.max(...bars.map((b) => b.speedup)) / 10) * 10);
	const ticks = $derived(Array.from({ length: max / 10 + 1 }, (_, i) => i * 10));
	const plotH = $derived(top + rows.length * (2 * bar + gap + groupGap + label) - groupGap);
	const H = $derived(plotH + axis);
	const x = (v: number) => left + (v / max) * (W - left - right);

	// Bar with a 4px rounded data end, square at the baseline
	const path = (x0: number, x1: number, y: number) => {
		const r = Math.min(4, (x1 - x0) / 2);
		return `M${x0},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${y + bar - r}Q${x1},${y + bar} ${x1 - r},${y + bar}H${x0}Z`;
	};

	let hover = $state<number>();
	const tip = $derived(hover === undefined ? undefined : bars[hover]);
</script>

<figure class="viz">
	<div class="legend" aria-hidden="true">
		{#each series as s (s.key)}
			<span><i style:background={s.color}></i>{s.label}</span>
		{/each}
	</div>
	<div class="plot" bind:clientWidth={width}>
		<svg viewBox="0 0 {W} {H}" role="group" aria-label="How many times faster the Rust backend is than JavaScript on React Native, per function, for iOS and Android. Values are in the table below.">
			{#each ticks as t (t)}
				<line class="grid" x1={x(t)} x2={x(t)} y1={0} y2={plotH}></line>
				<text class="tick" x={x(t)} y={plotH + 18} text-anchor="middle">{t}×</text>
			{/each}
			<line class="baseline" x1={x(0)} x2={x(0)} y1={0} y2={plotH}></line>

			{#each groups as group (group.fn)}
				<text
					class="cat"
					x={narrow ? left : left - 10}
					y={narrow ? group.y + 7 : group.y + bar + gap / 2}
					text-anchor={narrow ? 'start' : 'end'}
					dominant-baseline="middle">{group.fn}</text
				>
			{/each}

			{#each bars as b, i (b.fn + b.series)}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<g
					class={['mark', { dim: hover !== undefined && hover !== i }]}
					role="img"
					tabindex="0"
					aria-label="{b.fn}, {b.series}: Rust {b.speedup.toFixed(0)} times faster than JavaScript"
					onpointerenter={() => (hover = i)}
					onpointerleave={() => (hover = undefined)}
					onfocus={() => (hover = i)}
					onblur={() => (hover = undefined)}
				>
					<!-- hit area bigger than the mark -->
					<rect class="hit" x={left} y={b.y - gap / 2} width={W - left} height={bar + gap}></rect>
					<path d={path(x(0), x(b.speedup), b.y)} fill={b.color}></path>
					<text class="value" x={x(b.speedup) + 6} y={b.y + bar / 2} dominant-baseline="middle">{b.speedup.toFixed(0)}×</text>
				</g>
			{/each}
		</svg>
		{#if tip}
			<div class="tooltip" style:left="{(x(tip.speedup) / W) * 100}%" style:top="{((tip.y + bar) / H) * 100}%">
				<strong>{tip.speedup.toFixed(1)}× faster</strong>
				<span><i style:background={tip.color}></i>{tip.fn} · {tip.series}</span>
				<span class="muted">Rust {compact(tip.rust)}/s · JS {compact(tip.js)}/s</span>
			</div>
		{/if}
	</div>
</figure>

<style>
	.viz {
		--viz-1: #2a78d6;
		--viz-2: #eb6834;
		--viz-grid: #e1e0d9;
		--viz-axis: #c3c2b7;
		margin: 1rem 0 0.5rem;
	}
	@media (prefers-color-scheme: dark) {
		.viz {
			--viz-1: #3987e5;
			--viz-2: #d95926;
			--viz-grid: #2c2c2a;
			--viz-axis: #383835;
		}
	}
	.legend {
		display: flex;
		gap: 1rem;
		font-size: 0.9rem;
		color: var(--fg);
		margin-bottom: 0.4rem;
	}
	.legend i,
	.tooltip i {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 2px;
		margin-right: 0.35rem;
	}
	.plot {
		position: relative;
	}
	svg {
		width: 100%;
		height: auto;
		display: block;
		overflow: visible;
	}
	.grid {
		stroke: var(--viz-grid);
		stroke-width: 1;
	}
	.baseline {
		stroke: var(--viz-axis);
		stroke-width: 1;
	}
	.tick {
		fill: var(--muted);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.cat {
		fill: var(--fg);
		font-size: 13px;
		font-family: ui-monospace, Menlo, monospace;
	}
	.value {
		fill: var(--fg);
		font-size: 13px;
		font-weight: 600;
	}
	.hit {
		fill: transparent;
	}
	.mark {
		outline: none;
		cursor: default;
	}
	.mark path {
		transition: opacity 120ms;
	}
	.mark.dim path {
		opacity: 0.35;
	}
	.mark:focus-visible .hit {
		stroke: var(--accent);
		stroke-width: 1;
	}
	.tooltip {
		position: absolute;
		transform: translate(-50%, 6px);
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: 8px;
		padding: 0.4rem 0.6rem;
		font-size: 0.85rem;
		display: grid;
		gap: 0.1rem;
		pointer-events: none;
		white-space: nowrap;
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
		z-index: 1;
	}
	.tooltip i {
		width: 12px;
		height: 2px;
		vertical-align: middle;
	}
	.muted {
		color: var(--muted);
	}
</style>
