<script lang="ts">
	import { ARROWS_FT, LANE_BOARDS, LANE_LENGTH_FT, POCKET_BOARD_LH, POCKET_BOARD_RH } from '$lib/trace/cv/homography';
	import { oilAt, type Hand, type OilPattern, type RollResult } from './sim';

	let {
		paths,
		pattern,
		hand = 'right'
	}: { paths: { color: string; result: RollResult | null }[]; pattern: OilPattern; hand?: Hand } = $props();

	// same geometry as Trace's TopDown, drawn larger: x = boards from the RIGHT gutter
	const LX = 15,
		LW = 100,
		LY = 10,
		LH = 280;
	const sx = (laneX: number) => LX + ((LANE_BOARDS - laneX) / LANE_BOARDS) * LW;
	const sy = (laneY: number) => LY + ((LANE_LENGTH_FT - laneY) / LANE_LENGTH_FT) * LH;

	// oil as a heat map: 3-board × 2-ft cells
	let cells = $derived.by(() => {
		const out: { x: number; y: number; w: number; h: number; o: number }[] = [];
		for (let y = 0; y < LANE_LENGTH_FT; y += 2)
			for (let b = 0; b < LANE_BOARDS; b += 3) {
				const o = oilAt(pattern, b + 1.5, y + 1, hand);
				if (o > 0.02) out.push({ x: sx(b + 3), y: sy(y + 2), w: (3 / LANE_BOARDS) * LW, h: (2 / LANE_LENGTH_FT) * LH, o });
			}
		return out;
	});
	const d = (r: RollResult) => r.track.map((p, i) => `${i ? 'L' : 'M'}${sx(p.lane[0]).toFixed(1)} ${sy(p.lane[1]).toFixed(1)}`).join(' ');
	/** Lane position along a result's path at a given distance (for the hook/roll markers). */
	function at(r: RollResult, ft: number | null): [number, number] | null {
		if (ft === null) return null;
		const p = r.track.find((q) => q.lane[1] >= ft);
		return p ? [sx(p.lane[0]), sy(p.lane[1])] : null;
	}
	let pocketX = $derived(sx(hand === 'right' ? POCKET_BOARD_RH : POCKET_BOARD_LH));
</script>

<svg viewBox="0 0 130 300" role="img" aria-label="Top-down lane: oil pattern and the simulated ball paths">
	<rect x={LX} y={LY} width={LW} height={LH} rx="3" fill="#2a2418" stroke="var(--line)" />
	{#each cells as c, i (i)}
		<rect x={c.x} y={c.y} width={c.w + 0.2} height={c.h + 0.2} fill="#3d6fd8" opacity={0.12 + 0.5 * c.o} />
	{/each}
	{#each [5, 10, 15, 20, 25, 30, 35] as bd (bd)}
		<line x1={sx(bd)} y1={LY} x2={sx(bd)} y2={LY + LH} stroke="#00000033" />
	{/each}
	{#each [5.5, 10.5, 15.5, 20.5, 25.5, 30.5, 33.5] as bd (bd)}
		<path d={`M${sx(bd)} ${sy(ARROWS_FT) - 3} l3 6 l-6 0 z`} fill="#ffffff44" />
	{/each}
	<line x1={LX} y1={sy(pattern.lengthFt)} x2={LX + LW} y2={sy(pattern.lengthFt)} stroke="#ffffff55" stroke-dasharray="2 2" />
	<text x={LX + LW - 2} y={sy(pattern.lengthFt) - 2} class="lbl" text-anchor="end">oil ends {pattern.lengthFt}ft</text>
	<rect x={pocketX - 4} y={LY + 4} width="8" height="4" rx="1.5" fill="#ff7a59" />
	<text x={LX + 3} y={LY + 12} class="lbl">pins</text>
	<text x={LX + 3} y={LY + LH - 4} class="lbl">foul line</text>

	{#each paths as p, i (i)}
		{#if p.result}
			<path d={d(p.result)} fill="none" stroke={p.color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray={p.result.gutter ? '3 2' : undefined} />
			{@const hk = at(p.result, p.result.hookFt)}
			{@const rl = at(p.result, p.result.rollFt)}
			{#if hk}<circle cx={hk[0]} cy={hk[1]} r="2.6" fill={p.color} stroke="#0b1020" stroke-width="0.8" />{/if}
			{#if rl}<rect x={rl[0] - 2.4} y={rl[1] - 2.4} width="4.8" height="4.8" fill={p.color} stroke="#0b1020" stroke-width="0.8" />{/if}
		{/if}
	{/each}
</svg>

<style>
	svg {
		width: 100%;
		max-width: 260px;
		height: auto;
		display: block;
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 14px;
		padding: 8px;
	}
	.lbl {
		fill: #ffffffaa;
		font-size: 6.5px;
		font-family: inherit;
	}
</style>
