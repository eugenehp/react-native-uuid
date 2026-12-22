<script lang="ts">
	// Diverging horizontal bars around 1×: react-native-uuid's speed relative to
	// the uuid package per operation. Log2 axis, so 2× faster and 2× slower are
	// the same length; faster and slower take the two diverging poles.
	import { compact } from '../benchmarks';

	type Row = { case: string; opsPerSec: number; uuidOpsPerSec: number; ratio: number };
	let { rows, other }: { rows: Row[]; other: string } = $props();

	// Drawn at the container's width (960 until measured, i.e. prerendered)
	let width = $state(0);
	const W = $derived(width > 0 ? width : 960);
	// Narrow screens: case labels go above their bars instead of on the left
	const narrow = $derived(W < 520);
	const left = $derived(narrow ? 34 : 210); // case labels (or room for the 1/2× tick)
	const labelRow = $derived(narrow ? 18 : 0); // label row above each bar
	const right = 56;
	const bar = 16;
	const gap = 8;
	const top = 4;
	const axis = 28;

	const lo = $derived(Math.min(-1, Math.floor(Math.log2(Math.min(...rows.map((r) => r.ratio))))));
	const hi = $derived(Math.max(1, Math.ceil(Math.log2(Math.max(...rows.map((r) => r.ratio))))));
	const ticks = $derived(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
	const x = (log: number) => left + ((log - lo) / (hi - lo)) * (W - left - right);
	const plotH = $derived(top + rows.length * (bar + gap + labelRow) - gap);
	const H = $derived(plotH + axis);

	const marks = $derived(
		rows.map((r, i) => {
			const log = Math.log2(r.ratio);
			return { ...r, log, faster: r.ratio >= 1, y: top + i * (bar + gap + labelRow) + labelRow };
		})
	);

	// Bar from the 1× baseline with a 4px rounded data end (left or right)
	const path = (x0: number, x1: number, y: number) => {
		const dir = x1 >= x0 ? 1 : -1;
		const len = Math.abs(x1 - x0);
		const r = Math.min(4, len / 2);
		const tip = x1 - dir * r;
		return `M${x0},${y}H${tip}Q${x1},${y} ${x1},${y + r}V${y + bar - r}Q${x1},${y + bar} ${tip},${y + bar}H${x0}Z`;
	};

	const label = (n: number) => (n >= 10 ? n.toFixed(1) : n.toFixed(2)) + '×';
	const tickLabel = (log: number) => (log >= 0 ? `${2 ** log}×` : `1/${2 ** -log}×`);

	let hover = $state<number>();
	const tip = $derived(hover === undefined ? undefined : marks[hover]);
</script>

<figure class="viz">
	<div class="legend" aria-hidden="true">
		<span><i style:background="var(--viz-pos)"></i>Faster than {other}</span>
		<span><i style:background="var(--viz-neg)"></i>Slower than {other}</span>
	</div>
	<div class="plot" bind:clientWidth={width}>
		<svg viewBox="0 0 {W} {H}" role="group" aria-label="Speed of react-native-uuid relative to {other} per operation, on a logarithmic scale around 1×. Values are in the table below.">
			{#each ticks as t (t)}
				<line class="grid" x1={x(t)} x2={x(t)} y1={0} y2={plotH}></line>
				<text class="tick" x={x(t)} y={plotH + 18} text-anchor="middle">{tickLabel(t)}</text>
			{/each}
			<line class="baseline" x1={x(0)} x2={x(0)} y1={0} y2={plotH}></line>

			{#each marks as m, i (m.case)}
				<text
					class="cat"
					x={narrow ? 2 : left - 10}
					y={narrow ? m.y - labelRow + 6 : m.y + bar / 2}
					text-anchor={narrow ? 'start' : 'end'}
					dominant-baseline="middle">{m.case}</text
				>
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<g
					class={['mark', { dim: hover !== undefined && hover !== i }]}
					role="img"
					tabindex="0"
					aria-label="{m.case}: {label(m.ratio)} the speed of {other}"
					onpointerenter={() => (hover = i)}
					onpointerleave={() => (hover = undefined)}
					onfocus={() => (hover = i)}
					onblur={() => (hover = undefined)}
				>
					<rect class="hit" x={left} y={m.y - gap / 2} width={W - left} height={bar + gap}></rect>
					<path d={path(x(0), x(m.log), m.y)} fill={m.faster ? 'var(--viz-pos)' : 'var(--viz-neg)'}></path>
					<text
						class="value"
						x={m.faster ? x(m.log) + 6 : x(m.log) - 6}
						y={m.y + bar / 2}
						text-anchor={m.faster ? 'start' : 'end'}
						dominant-baseline="middle">{label(m.ratio)}</text
					>
				</g>
			{/each}
		</svg>
		{#if tip}
			<div class="tooltip" style:left="{(x(tip.log) / W) * 100}%" style:top="{((tip.y + bar) / H) * 100}%">
				<strong>{label(tip.ratio)} {tip.faster ? 'faster' : 'as fast'}</strong>
				<span>{tip.case}</span>
				<span class="muted">react-native-uuid {compact(tip.opsPerSec)}/s · {other} {compact(tip.uuidOpsPerSec)}/s</span>
			</div>
		{/if}
	</div>
</figure>

<style>
	.viz {
		/* Diverging pair: blue (faster) / red (slower), validated on the site surfaces */
		--viz-pos: #2a78d6;
		--viz-neg: #e34948;
		--viz-grid: #e1e0d9;
		--viz-axis: #c3c2b7;
		margin: 1rem 0 0.5rem;
	}
	@media (prefers-color-scheme: dark) {
		.viz {
			--viz-pos: #3987e5;
			--viz-neg: #e66767;
			--viz-grid: #2c2c2a;
			--viz-axis: #6b6a65;
		}
	}
	.legend {
		display: flex;
		gap: 1rem;
		font-size: 0.9rem;
		margin-bottom: 0.4rem;
	}
	.legend i {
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
		font-size: 12px;
		font-weight: 600;
	}
	.hit {
		fill: transparent;
	}
	.mark {
		outline: none;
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
	.muted {
		color: var(--muted);
	}
</style>
