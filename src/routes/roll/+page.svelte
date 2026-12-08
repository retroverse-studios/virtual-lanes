<script lang="ts">
	import GuideCard from '$lib/GuideCard.svelte';
	import RollLane from '$lib/roll/RollLane.svelte';
	import { roll, DEMOS, MAX_BALLS, SLOT_COLORS, traceAverages } from '$lib/roll/state.svelte';
	import { entryFromHand, lineUp, simulateRoll, SURFACE_LABEL, type RollResult, type SurfaceKey } from '$lib/roll/sim';
	import { arsenal } from '$lib/arsenal.svelte';
	import { history } from '$lib/history.svelte';
	import type { Core, Cover } from '$lib/engine/types';

	const COVERS: Cover[] = ['plastic', 'urethane', 'solid', 'hybrid', 'pearl'];
	const CORES: Core[] = ['symmetric', 'asymmetric'];
	const SURFACES = Object.keys(SURFACE_LABEL) as SurfaceKey[];

	// remember every change (a sandbox: nothing goes to history)
	$effect(() => {
		JSON.stringify([roll.pattern, roll.shot, roll.slots, roll.mode]);
		roll.save();
	});

	interface Row {
		color: string;
		label: string;
		result: RollResult | null;
		target: number; // target board actually used
		noLine: boolean; // lined-up mode found no target that reaches the pocket
	}
	let rows = $derived.by((): Row[] =>
		roll.slots.map((s, i) => {
			const color = SLOT_COLORS[i];
			if (roll.mode === 'lined') {
				const lu = lineUp(roll.shot, s.ball, roll.pattern);
				return lu
					? { color, label: s.label, result: lu.result, target: lu.targetBoard, noLine: false }
					: { color, label: s.label, result: null, target: roll.shot.targetBoard, noLine: true };
			}
			return { color, label: s.label, result: simulateRoll(roll.shot, s.ball, roll.pattern), target: roll.shot.targetBoard, noLine: false };
		})
	);

	/** Plain-words comparison of each ball against the first. */
	let compare = $derived.by(() => {
		const base = rows[0];
		if (!base?.result || base.result.gutter) return [];
		const out: string[] = [];
		for (const r of rows.slice(1)) {
			if (r.noLine) {
				out.push(`${r.label}: no target from these feet gets it to the pocket.`);
				continue;
			}
			if (!r.result || r.result.gutter) {
				out.push(`${r.label}: ends in the gutter.`);
				continue;
			}
			const bits: string[] = [];
			const dh = (r.result.hookFt ?? 0) - (base.result.hookFt ?? 0);
			if (Math.abs(dh) >= 2) bits.push(`starts hooking ${Math.abs(dh)} ft ${dh > 0 ? 'later' : 'earlier'}`);
			const da = (r.result.metrics?.entryAngleDeg ?? 0) - (base.result.metrics?.entryAngleDeg ?? 0);
			if (Math.abs(da) >= 0.3) bits.push(`enters with ${Math.abs(da).toFixed(1)}° ${da > 0 ? 'more' : 'less'} angle`);
			if (roll.mode === 'same') {
				const de = (entryFromHand(r.result, roll.shot.hand) ?? 0) - (entryFromHand(base.result, roll.shot.hand) ?? 0);
				if (Math.abs(de) >= 1) bits.push(`finishes ${Math.abs(de).toFixed(0)} board${Math.abs(de) >= 1.5 ? 's' : ''} ${de > 0 ? 'higher (more hook)' : 'lighter (less hook)'}`);
			} else {
				const dt = r.target - base.target;
				if (Math.abs(dt) >= 0.5) bits.push(`is aimed ${Math.abs(dt)} board${Math.abs(dt) === 1 ? '' : 's'} ${dt > 0 ? 'further in' : 'further out'} at the arrows`);
			}
			out.push(`${r.label} ${bits.length ? bits.join(', ') : 'does much the same'} vs ${base.label}.`);
		}
		return out;
	});

	let trace = $derived(traceAverages(history.games));
	let demoNote = $state('');

	const fmtFt = (v: number | null) => (v === null ? '—' : `${v} ft`);
	const num = (e: Event) => {
		const v = +(e.currentTarget as HTMLInputElement).value;
		return Number.isFinite(v) ? v : undefined;
	};
</script>

<div class="page">
	<h1>🌀 Roll sim <span class="badge">beta</span></h1>
	<div class="disclaimer">
		<b>A rough estimate, not a prediction.</b> Simple ball physics, plus rules of thumb for how covers, surfaces and drilling grip the lane. Use it to compare balls
		and see what the theories say. It leaves out pin action, deflection and most of what a real core does. Your driller and your own shots beat it every time.
	</div>
	<GuideCard id="roll" />

	<div class="lanewrap">
		<RollLane paths={rows.map((r) => ({ color: r.color, result: r.result }))} pattern={roll.pattern} hand={roll.shot.hand} />
		<div class="legend">
			<span><i class="dot"></i> starts to hook</span>
			<span><i class="sq"></i> full roll</span>
			<span><i class="oil"></i> oil</span>
		</div>
	</div>

	<div class="seg modeseg" role="group" aria-label="Compare">
		<button class:on={roll.mode === 'same'} aria-pressed={roll.mode === 'same'} onclick={() => (roll.mode = 'same')}>Same shot</button>
		<button class:on={roll.mode === 'lined'} aria-pressed={roll.mode === 'lined'} onclick={() => (roll.mode = 'lined')}>Each lined up to the pocket</button>
	</div>

	<div class="results">
		{#each rows as r, i (i)}
			<div class="res">
				<div class="rh"><i style="background:{r.color}"></i><b>{r.label}</b></div>
				{#if r.noLine}
					<div class="rl dim">Can’t reach the pocket from these feet.</div>
				{:else if r.result?.gutter}
					<div class="rl" style="color:var(--opp)">Gutter.</div>
				{:else if r.result}
					{@const m = r.result.metrics}
					<div class="rl">
						{#if roll.mode === 'lined'}<span>aim <b>{r.target}</b> at arrows</span>{/if}
						{#if m}<span>breakpoint <b>{m.breakpointBoard}</b> @ {m.breakpointFt} ft</span>{/if}
						<span>hooks {fmtFt(r.result.hookFt)}</span>
						<span>rolls {fmtFt(r.result.rollFt)}</span>
						{#if m}<span>enters <b>{entryFromHand(r.result, roll.shot.hand)?.toFixed(0)}</b> · {m.entryAngleDeg}°</span>{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
	{#if compare.length}
		<ul class="compare">{#each compare as c (c)}<li>{c}</li>{/each}</ul>
	{/if}

	<div class="sec">Theory demos</div>
	<div class="chips">
		{#each DEMOS as d (d.id)}
			<button class="chip" onclick={() => { roll.applyDemo(d); demoNote = d.what; }}>{d.label}</button>
		{/each}
	</div>
	{#if demoNote}<p class="demonote">{demoNote}</p>{/if}

	<details class="acc" open>
		<summary><div class="h">Balls ({roll.slots.length})</div><div class="sum">{roll.slots.map((s) => s.label).join(' · ')}</div></summary>
		<div class="body">
			{#each roll.slots as s, i (i)}
				<div class="slot" style="border-left-color:{SLOT_COLORS[i]}">
					<div class="slothead">
						<input class="lbl" aria-label="Ball name" bind:value={s.label} />
						{#if roll.slots.length > 1}<button class="ghost sm" aria-label="Remove ball" onclick={() => roll.removeSlot(i)}>✕</button>{/if}
					</div>
					<div class="field">
						<label for="src{i}">From your arsenal</label>
						<select id="src{i}" value={s.sourceId} onchange={(e) => roll.useArsenal(i, arsenal.available.find((b) => b.id === e.currentTarget.value))}>
							<option value="">— describe it here —</option>
							{#each arsenal.available as b (b.id)}<option value={b.id}>{b.name}</option>{/each}
						</select>
					</div>
					<div class="field"><span class="fl">Coverstock</span>
						<div class="seg" role="group" aria-label="Coverstock">{#each COVERS as c (c)}<button class:on={s.ball.cover === c} aria-pressed={s.ball.cover === c} onclick={() => (s.ball.cover = c)}>{c}</button>{/each}</div>
					</div>
					<div class="row2">
						<div class="field"><label for="sf{i}">Surface</label>
							<select id="sf{i}" bind:value={s.ball.surface}>{#each SURFACES as k (k)}<option value={k}>{SURFACE_LABEL[k]}</option>{/each}</select>
						</div>
						<div class="field"><span class="fl">Core</span>
							<div class="seg" role="group" aria-label="Core">{#each CORES as c (c)}<button class:on={s.ball.core === c} aria-pressed={s.ball.core === c} onclick={() => (s.ball.core = c)}>{c === 'symmetric' ? 'Sym' : 'Asym'}</button>{/each}</div>
						</div>
					</div>
					<details class="more">
						<summary>Core numbers &amp; drilling</summary>
						<div class="row2">
							<div class="field"><label for="rg{i}">RG</label><input id="rg{i}" type="number" step="0.01" min="2.4" max="2.85" value={s.ball.rg} oninput={(e) => { const v = num(e); if (v !== undefined) s.ball.rg = v; }} /></div>
							<div class="field"><label for="df{i}">Differential</label><input id="df{i}" type="number" step="0.001" min="0" max="0.07" value={s.ball.diff} oninput={(e) => { const v = num(e); if (v !== undefined) s.ball.diff = v; }} /></div>
						</div>
						<div class="field"><span class="fl">Pin position</span>
							<div class="seg" role="group" aria-label="Pin position">
								{#each [['down', 'Pin down'], ['level', 'Level'], ['up', 'Pin up']] as [v, l] (v)}
									<button class:on={s.ball.pinPosition === v} aria-pressed={s.ball.pinPosition === v} onclick={() => (s.ball.pinPosition = s.ball.pinPosition === v ? undefined : (v as 'up' | 'level' | 'down'))}>{l}</button>
								{/each}
							</div>
						</div>
						<div class="row3">
							<div class="field"><label for="da{i}">Drill °</label><input id="da{i}" type="number" value={s.ball.drillAngle ?? ''} oninput={(e) => (s.ball.drillAngle = num(e))} placeholder="—" /></div>
							<div class="field"><label for="pp{i}">Pin–PAP ″</label><input id="pp{i}" type="number" step="0.125" value={s.ball.pinToPap ?? ''} oninput={(e) => (s.ball.pinToPap = num(e))} placeholder="—" /></div>
							<div class="field"><label for="va{i}">VAL °</label><input id="va{i}" type="number" value={s.ball.valAngle ?? ''} oninput={(e) => (s.ball.valAngle = num(e))} placeholder="—" /></div>
						</div>
						<p class="fine">Blank = not known. RG and differential default from the cover and core when you don’t know them.</p>
					</details>
				</div>
			{/each}
			{#if roll.slots.length < MAX_BALLS}<button class="ghost wide" onclick={() => roll.addSlot()}>＋ Add a ball to compare</button>{/if}
		</div>
	</details>

	<details class="acc">
		<summary><div class="h">Your shot</div><div class="sum">{roll.shot.hand === 'right' ? 'RH' : 'LH'} · {roll.shot.laydownBoard} → {roll.shot.targetBoard} · {roll.shot.speedMph} mph · {roll.shot.revRpm} rpm</div></summary>
		<div class="body">
			<div class="btnrow">
				<button class="ghost sm" onclick={() => roll.fromProfile()}>From my profile</button>
				{#if trace}
					<button class="ghost sm" onclick={() => { roll.shot.laydownBoard = trace!.laydown; roll.shot.speedMph = trace!.speedMph; }}>From my Trace shots ({trace.n})</button>
				{/if}
			</div>
			<div class="field"><span class="fl">Hand</span>
				<div class="seg" role="group" aria-label="Hand">
					{#each [['right', 'Right'], ['left', 'Left']] as [v, l] (v)}<button class:on={roll.shot.hand === v} aria-pressed={roll.shot.hand === v} onclick={() => (roll.shot.hand = v as 'left' | 'right')}>{l}</button>{/each}
				</div>
			</div>
			<label class="slider">Laydown board <b>{roll.shot.laydownBoard}</b><input type="range" min="1" max="38" step="0.5" bind:value={roll.shot.laydownBoard} /></label>
			<label class="slider">Target at the arrows <b>{roll.shot.targetBoard}</b>{#if roll.mode === 'lined'}<em> (lined-up mode picks this per ball)</em>{/if}<input type="range" min="1" max="38" step="0.5" bind:value={roll.shot.targetBoard} disabled={roll.mode === 'lined'} /></label>
			<label class="slider">Speed <b>{roll.shot.speedMph} mph</b><input type="range" min="10" max="23" step="0.5" bind:value={roll.shot.speedMph} /></label>
			<label class="slider">Rev rate <b>{roll.shot.revRpm} rpm</b><input type="range" min="0" max="650" step="10" bind:value={roll.shot.revRpm} /></label>
			<label class="slider">Axis rotation <b>{roll.shot.axisRotationDeg}°</b><input type="range" min="0" max="90" step="5" bind:value={roll.shot.axisRotationDeg} /></label>
			<label class="slider">Axis tilt <b>{roll.shot.axisTiltDeg}°</b><input type="range" min="0" max="40" step="1" bind:value={roll.shot.axisTiltDeg} /></label>
			<p class="fine">Boards count from your own gutter. Axis rotation is how much side roll you put on the ball (0° rolls end over end); axis tilt is spin like a top.</p>
		</div>
	</details>

	<details class="acc">
		<summary><div class="h">Lane</div><div class="sum">{roll.pattern.lengthFt} ft · {roll.pattern.volume} · {roll.pattern.shape} · {roll.pattern.transition}</div></summary>
		<div class="body">
			<label class="slider">Pattern length <b>{roll.pattern.lengthFt} ft</b><input type="range" min="30" max="50" step="1" bind:value={roll.pattern.lengthFt} /></label>
			<div class="field"><span class="fl">Oil volume</span>
				<div class="seg" role="group" aria-label="Oil volume">
					{#each [['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']] as [v, l] (v)}<button class:on={roll.pattern.volume === v} aria-pressed={roll.pattern.volume === v} onclick={() => (roll.pattern.volume = v as typeof roll.pattern.volume)}>{l}</button>{/each}
				</div>
			</div>
			<div class="field"><span class="fl">Pattern type</span>
				<div class="seg" role="group" aria-label="Pattern type">
					{#each [['house', 'House (crowned)'], ['sport', 'Sport (flat)']] as [v, l] (v)}<button class:on={roll.pattern.shape === v} aria-pressed={roll.pattern.shape === v} onclick={() => (roll.pattern.shape = v as typeof roll.pattern.shape)}>{l}</button>{/each}
				</div>
			</div>
			<div class="field"><span class="fl">Lane wear</span>
				<div class="seg" role="group" aria-label="Lane wear">
					{#each [['fresh', 'Fresh'], ['some', 'Some games'], ['burnt', 'Burnt']] as [v, l] (v)}<button class:on={roll.pattern.transition === v} aria-pressed={roll.pattern.transition === v} onclick={() => (roll.pattern.transition = v as typeof roll.pattern.transition)}>{l}</button>{/each}
				</div>
			</div>
		</div>
	</details>
</div>

<style>
	.badge {
		font-size: 11px;
		vertical-align: middle;
		background: var(--panel2);
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 2px 8px;
		color: var(--gold);
	}
	.disclaimer {
		font-size: 12px;
		line-height: 1.45;
		color: var(--dim);
		background: var(--panel);
		border: 1px solid var(--line);
		border-left: 3px solid var(--gold);
		border-radius: 10px;
		padding: 10px 12px;
		margin-bottom: 14px;
	}
	.disclaimer b {
		color: var(--ink);
	}
	.lanewrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		margin-bottom: 12px;
	}
	.legend {
		display: flex;
		gap: 12px;
		font-size: 11px;
		color: var(--dim);
	}
	.legend i {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 4px;
		background: var(--ink);
		vertical-align: middle;
	}
	.legend .dot {
		border-radius: 50%;
	}
	.legend .oil {
		background: #3d6fd8;
	}
	.modeseg {
		margin-bottom: 10px;
	}
	.results {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.res {
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 8px 12px;
	}
	.rh {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.rh i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
	}
	.rl {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		font-size: 12px;
		color: var(--dim);
		margin-top: 3px;
	}
	.rl b {
		color: var(--ink);
	}
	.rl.dim {
		font-style: italic;
	}
	.compare {
		font-size: 13px;
		line-height: 1.45;
		margin: 10px 0 0;
		padding-left: 18px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
	}
	.chip {
		background: var(--panel2);
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 7px 13px;
		font-size: 13px;
		color: var(--ink);
	}
	.demonote {
		font-size: 12px;
		color: var(--dim);
		margin: 8px 0 12px;
		line-height: 1.45;
	}
	.acc {
		margin-top: 12px;
	}
	.slot {
		border-left: 3px solid;
		padding-left: 10px;
		margin-bottom: 14px;
	}
	.slothead {
		display: flex;
		gap: 8px;
		align-items: center;
		margin-bottom: 8px;
	}
	.slothead .lbl {
		flex: 1;
		font-weight: 700;
		font-size: 14px;
		background: transparent;
		border: 0;
		border-bottom: 1px dashed var(--line);
		color: var(--ink);
		padding: 4px 0;
	}
	.seg button {
		text-transform: capitalize;
	}
	.row3 {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		gap: 8px;
	}
	.more summary {
		font-size: 12px;
		color: var(--accent);
		cursor: pointer;
		margin-bottom: 8px;
	}
	.ghost.sm {
		padding: 6px 10px;
		font-size: 12px;
	}
	.ghost.wide {
		width: 100%;
	}
	.btnrow {
		display: flex;
		gap: 8px;
		margin-bottom: 10px;
		flex-wrap: wrap;
	}
	.slider {
		display: block;
		font-size: 12px;
		color: var(--dim);
		margin-bottom: 10px;
	}
	.slider b {
		color: var(--ink);
	}
	.slider em {
		font-size: 11px;
	}
	.slider input {
		display: block;
		width: 100%;
		margin-top: 4px;
	}
	.fine {
		font-size: 11px;
		color: var(--dim);
		line-height: 1.4;
	}
</style>
