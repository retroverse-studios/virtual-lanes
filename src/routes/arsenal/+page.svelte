<script lang="ts">
	import GuideCard from '$lib/GuideCard.svelte';
	import { arsenal, Arsenal } from '$lib/arsenal.svelte';
	import type { ArsenalBall, Cover, Core, Drilling } from '$lib/engine/types';
	import { drillingSummary, explainLayout, FIT_SYMPTOMS } from '$lib/arsenal/drilling';

	type Draft = Omit<ArsenalBall, 'id'>;
	const newDraft = (): Draft => ({ name: '', cover: 'pearl', core: 'symmetric', weight: 15, surface: 'box finish', layout: '', note: '' });

	let formOpen = $state(false);
	let editingId = $state<string | null>(null);
	let d = $state<Draft>(newDraft());
	let dr = $state<Drilling>({}); // the drilling sheet being edited
	let fitOpen = $state(false);
	let fitPicked = $state<string[]>([]);
	let photoMsg = $state('');
	let explained = $derived(explainLayout(dr));

	const GRIPS: [NonNullable<Drilling['grip']>, string][] = [['conventional', 'Conventional'], ['semi', 'Semi-tip'], ['fingertip', 'Fingertip']];
	const PINPOS: [NonNullable<Drilling['pinPosition']>, string][] = [['up', 'Pin up'], ['level', 'Level'], ['down', 'Pin down']];

	/** Drop empty fields so a ball with no drilling stores none. */
	function cleanDrilling(x: Drilling): Drilling | undefined {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(x)) {
			if (v === '' || v === null || v === undefined || v === false) continue;
			if (typeof v === 'number' && !Number.isFinite(v)) continue;
			out[k] = typeof v === 'string' ? v.trim() : v;
		}
		return Object.keys(out).length ? (out as Drilling) : undefined;
	}

	/** Photo of the driller's card, shrunk to a small JPEG so it fits in device storage. */
	async function onPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const f = input.files?.[0];
		input.value = '';
		if (!f) return;
		try {
			const img = await createImageBitmap(f);
			const scale = Math.min(1, 900 / Math.max(img.width, img.height));
			const c = document.createElement('canvas');
			c.width = Math.round(img.width * scale);
			c.height = Math.round(img.height * scale);
			c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
			dr.photo = c.toDataURL('image/jpeg', 0.7);
			photoMsg = '';
		} catch {
			photoMsg = 'Could not read that image.';
		}
	}

	const COVERS: Cover[] = ['plastic', 'urethane', 'solid', 'hybrid', 'pearl'];
	const CORES: Core[] = ['symmetric', 'asymmetric'];

	function openNew() {
		d = newDraft();
		dr = {};
		editingId = null;
		formOpen = true;
	}
	function openEdit(b: ArsenalBall) {
		d = { name: b.name, cover: b.cover, core: b.core, weight: b.weight, surface: b.surface, layout: b.layout ?? '', note: b.note ?? '' };
		dr = { ...(b.drilling ?? {}) };
		editingId = b.id;
		formOpen = true;
	}
	function save() {
		const b: ArsenalBall = { id: editingId ?? Arsenal.newId(), ...d, name: d.name.trim() || 'My ball', drilling: cleanDrilling(dr) };
		if (editingId) arsenal.update(editingId, b);
		else arsenal.add(b);
		formOpen = false;
	}
</script>

<div class="topbar">
	<a class="back" href="/settings">←</a>
	<span class="tag">ARSENAL</span>
	<span style="flex:1"></span>
	{#if !formOpen}<button class="ghost" onclick={openNew}>＋ New ball</button>{/if}
</div>

<div class="page">
	{#if !formOpen}<GuideCard id="arsenal" />{/if}
	{#if formOpen}
		<div class="form">
			<div class="ftitle">{editingId ? 'Edit ball' : 'Add a ball'}</div>
			<p class="note">Name it whatever you like — mimic a real ball if you know its specs (we don't ship real brands). Bowl-off's rivals only read the <b>coverstock</b>. The Roll sim also uses the core, surface and drilling sheet.</p>
			<div class="field"><label for="bn">Name</label><input id="bn" bind:value={d.name} placeholder="e.g. My benchmark solid" /></div>
			<div class="field"><span class="fl">Coverstock</span>
			<div class="seg" role="group" aria-label="Coverstock">{#each COVERS as c (c)}<button class:on={d.cover === c} aria-pressed={d.cover === c} onclick={() => (d.cover = c)}>{c}</button>{/each}</div>
			</div>
			<div class="row2">
				<div class="field"><span class="fl">Core</span>
				<div class="seg" role="group" aria-label="Core">{#each CORES as c (c)}<button class:on={d.core === c} aria-pressed={d.core === c} onclick={() => (d.core = c)}>{c === 'symmetric' ? 'Sym' : 'Asym'}</button>{/each}</div>
				</div>
				<div class="field"><label for="bw">Weight (lb)</label><input id="bw" type="number" inputmode="numeric" min="6" max="16" bind:value={d.weight} /></div>
			</div>
			<div class="field"><label for="bs">Surface</label><input id="bs" bind:value={d.surface} placeholder="e.g. 2000 grit, polished" /></div>
			<div class="field"><label for="bl">Layout / pin / CG</label><input id="bl" bind:value={d.layout} placeholder="e.g. 4 x 4 x 2, pin under ring" /></div>
			<div class="field"><label for="bnote">Note</label><input id="bnote" bind:value={d.note} placeholder="optional" /></div>

			<details class="drill" open={!!editingId && !!Object.keys(dr).length}>
				<summary>Drilling sheet <span>{drillingSummary(dr) || 'optional — copy it from your driller'}</span></summary>
				<p class="note">Copy what your driller wrote down. The app never measures your hand: span and fit need a pro shop. Fill in as much or as little as you like.</p>
				<div class="row2">
					<div class="field"><label for="dd">Date drilled</label><input id="dd" type="date" bind:value={dr.date} /></div>
					<div class="field"><label for="dwho">Driller / shop</label><input id="dwho" bind:value={dr.driller} placeholder="optional" /></div>
				</div>
				<div class="field"><span class="fl">Grip</span>
					<div class="seg" role="group" aria-label="Grip">{#each GRIPS as [v, l] (v)}<button class:on={dr.grip === v} aria-pressed={dr.grip === v} onclick={() => (dr.grip = dr.grip === v ? undefined : v)}>{l}</button>{/each}</div>
				</div>
				<div class="fl" style="margin-bottom:4px">Layout (drill angle × pin-to-PAP × VAL angle)</div>
				<div class="row3">
					<div class="field"><label for="da">Drill °</label><input id="da" type="number" inputmode="decimal" bind:value={dr.drillAngle} placeholder="45" /></div>
					<div class="field"><label for="dp">Pin–PAP ″</label><input id="dp" type="number" inputmode="decimal" step="0.125" bind:value={dr.pinToPap} placeholder="4" /></div>
					<div class="field"><label for="dv">VAL °</label><input id="dv" type="number" inputmode="decimal" bind:value={dr.valAngle} placeholder="30" /></div>
				</div>
				<div class="field"><span class="fl">Pin position</span>
					<div class="seg" role="group" aria-label="Pin position">{#each PINPOS as [v, l] (v)}<button class:on={dr.pinPosition === v} aria-pressed={dr.pinPosition === v} onclick={() => (dr.pinPosition = dr.pinPosition === v ? undefined : v)}>{l}</button>{/each}</div>
				</div>
				<label class="check"><input type="checkbox" bind:checked={dr.balanceHole} /> Balance hole</label>
				{#if explained.length}
					<div class="explain">
						<div class="fl">What this layout generally does</div>
						<ul>{#each explained as line (line)}<li>{line}</li>{/each}</ul>
						<p class="note" style="margin:6px 0 0">Rules of thumb. The real motion also depends on the core, your axis and revs, and the lane.</p>
					</div>
				{/if}
				<div class="row2">
					<div class="field"><label for="sm">Span — middle</label><input id="sm" bind:value={dr.spanMiddle} placeholder={'e.g. 4 1/4'} /></div>
					<div class="field"><label for="sr">Span — ring</label><input id="sr" bind:value={dr.spanRing} placeholder={'e.g. 4 3/8'} /></div>
				</div>
				<div class="row2">
					<div class="field"><label for="th">Thumb</label><input id="th" bind:value={dr.thumb} placeholder="size / insert" /></div>
					<div class="field"><label for="fi">Fingers</label><input id="fi" bind:value={dr.fingers} placeholder="sizes / inserts" /></div>
				</div>
				<div class="field"><label for="pi">Pitches</label><input id="pi" bind:value={dr.pitches} placeholder="as written on the sheet" /></div>
				<div class="field"><span class="fl">Photo of the driller's card</span>
					{#if dr.photo}
						<img class="card" src={dr.photo} alt="Driller's card" />
						<button class="ghost sm" onclick={() => (dr.photo = undefined)}>Remove photo</button>
					{:else}
						<label class="ghost sm pick">📷 Add photo<input type="file" accept="image/*" onchange={onPhoto} hidden /></label>
					{/if}
					{#if photoMsg}<p class="note">{photoMsg}</p>{/if}
				</div>
				<div class="field"><label for="dn">Drilling notes</label><input id="dn" bind:value={dr.notes} placeholder="optional" /></div>
				<button class="ghost" style="width:100%" onclick={() => { fitPicked = []; fitOpen = true; }}>🖐 Fit check — something feel wrong?</button>
			</details>
			<div class="frow">
				<button class="ghost" onclick={() => (formOpen = false)}>Cancel</button>
				<button class="cta" onclick={save}>{editingId ? 'Save ball' : 'Add ball'}</button>
			</div>
		</div>
	{:else}
		<div class="sec">Your balls</div>
		{#if arsenal.custom.length === 0}
			<div class="soon">None yet — tap “＋ New ball”. Name it whatever you like (mimic a real ball if you know its specs).</div>
		{:else}
			{#each arsenal.custom as b (b.id)}
				<div class="rcard">
					<div class="rinfo">
						<div class="nm">{b.name}</div>
						<div class="st">{b.cover} · {b.core === 'symmetric' ? 'sym' : 'asym'} · {b.weight}lb · {b.surface}{b.layout ? ` · ${b.layout}` : ''}</div>
						{#if b.drilling}<div class="st drilled">🔩 {drillingSummary(b.drilling) || 'drilling sheet saved'}</div>{/if}
					</div>
					<button class="ghost sm" onclick={() => openEdit(b)}>Edit</button>
					<button class="ghost sm danger" onclick={() => confirm(`Delete ${b.name}?`) && arsenal.remove(b.id)}>✕</button>
				</div>
			{/each}
		{/if}

		<div class="sec">Stock balls</div>
		{#each arsenal.stockList as { ball: b, hidden } (b.id)}
			<div class="rcard" class:dim={hidden}>
				<div class="rinfo">
					<div class="nm">{b.name}</div>
					<div class="st">{b.cover} · {b.core === 'symmetric' ? 'sym' : 'asym'} · {b.weight}lb</div>
				</div>
				{#if hidden}
					<button class="ghost sm" onclick={() => arsenal.unhide(b.id)}>Show</button>
				{:else}
					<button class="ghost sm" onclick={() => arsenal.hide(b.id)}>Hide</button>
				{/if}
			</div>
		{/each}
	{/if}
</div>

{#if fitOpen}
	<button class="backdrop fitback" aria-label="Close fit check" onclick={() => (fitOpen = false)}></button>
	<div class="fitsheet">
		<div class="ftitle">🖐 Fit check</div>
		<p class="note">Tick what you feel. You get what to ask your driller — the app can't see your hand, so this is a conversation starter, not a fix.</p>
		{#each FIT_SYMPTOMS as f (f.id)}
			<label class="check sym"><input type="checkbox" checked={fitPicked.includes(f.id)} onchange={() => (fitPicked = fitPicked.includes(f.id) ? fitPicked.filter((x) => x !== f.id) : [...fitPicked, f.id])} /> {f.symptom}</label>
			{#if fitPicked.includes(f.id)}<div class="ask">→ {f.ask}</div>{/if}
		{/each}
		{#if fitPicked.length}
			<button class="ghost" style="width:100%;margin-top:8px" onclick={() => { const asks = FIT_SYMPTOMS.filter((f) => fitPicked.includes(f.id)).map((f) => f.symptom).join('; '); dr.notes = dr.notes ? `${dr.notes}; fit: ${asks}` : `fit: ${asks}`; fitOpen = false; }}>Add to drilling notes</button>
		{/if}
		<button class="cta" style="width:100%;margin-top:8px" onclick={() => (fitOpen = false)}>Done</button>
	</div>
{/if}

<style>
	.fitback {
		z-index: 40;
	}
	.fitsheet {
		position: fixed;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 100%;
		max-width: 540px;
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 18px 18px 0 0;
		padding: 16px 14px calc(18px + env(safe-area-inset-bottom));
		z-index: 41;
		max-height: 88vh;
		overflow-y: auto;
	}
	.drill {
		border-top: 1px solid var(--line);
		margin: 8px 0 4px;
		padding-top: 8px;
	}
	.drill summary {
		font-weight: 700;
		cursor: pointer;
		margin-bottom: 8px;
	}
	.drill summary span {
		font-weight: 400;
		font-size: 12px;
		color: var(--dim);
		margin-left: 6px;
	}
	.row3 {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		gap: 8px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		margin-bottom: 10px;
	}
	.check.sym {
		margin: 8px 0 2px;
	}
	.ask {
		font-size: 12px;
		color: var(--me);
		margin: 0 0 6px 24px;
		line-height: 1.4;
	}
	.explain {
		background: var(--panel2);
		border-radius: 10px;
		padding: 10px 12px;
		margin-bottom: 12px;
	}
	.explain ul {
		margin: 4px 0 0;
		padding-left: 18px;
		font-size: 12px;
		line-height: 1.45;
	}
	img.card {
		display: block;
		max-width: 100%;
		border-radius: 8px;
		margin-bottom: 6px;
	}
	.pick {
		display: inline-block;
		cursor: pointer;
	}
	.rinfo .st.drilled {
		text-transform: none;
	}
	.topbar {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px;
		border-bottom: 1px solid var(--line);
		position: sticky;
		top: 0;
		background: var(--bg);
		z-index: 5;
	}
	.back {
		font-size: 18px;
		color: var(--ink);
		padding: 0 4px;
	}
	.tag {
		font-weight: 700;
		letter-spacing: 0.5px;
	}
	.rcard {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 10px 12px;
		margin-bottom: 8px;
	}
	.rcard.dim {
		opacity: 0.5;
	}
	.rinfo {
		flex: 1;
		min-width: 0;
	}
	.rinfo .nm {
		font-weight: 700;
		font-size: 14px;
	}
	.rinfo .st {
		font-size: 11px;
		color: var(--dim);
		text-transform: capitalize;
	}
	.ghost.sm {
		padding: 6px 10px;
		font-size: 12px;
	}
	.ghost.danger {
		color: var(--opp);
		border-color: var(--opp);
	}
	.form {
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 14px;
	}
	.ftitle {
		font-weight: 700;
		font-size: 16px;
		margin-bottom: 8px;
	}
	.note {
		font-size: 11px;
		color: var(--dim);
		line-height: 1.4;
		margin: 0 0 12px;
	}
	.frow {
		display: flex;
		gap: 8px;
		margin-top: 6px;
	}
	.frow .cta {
		flex: 1;
	}
	.seg button {
		text-transform: capitalize;
	}
</style>
