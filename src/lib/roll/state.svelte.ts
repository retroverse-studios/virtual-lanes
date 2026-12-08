// Roll simulator page state: the lane, the shot, up to three balls to compare.
// Remembered between visits (vl.roll.v1) — it's a sandbox, nothing goes to history.
import { readJSON, writeJSON } from '$lib/stores/local.svelte';
import { STYLE_PRESETS } from '$lib/engine/personas';
import type { ArsenalBall, Core, Cover, StyleKey, TraceRecord } from '$lib/engine/types';
import { defaultCore, parseSurface, type Hand, type OilPattern, type Shot, type SimBall } from './sim';

const KEY = 'vl.roll.v1';
export const MAX_BALLS = 3;
export const SLOT_COLORS = ['#46d39a', '#6c8cff', '#ffce4d'];

export interface BallSlot {
	label: string;
	sourceId: string; // arsenal ball id, or '' for a ball described here
	ball: SimBall;
}
export type CompareMode = 'same' | 'lined';

type Style = Exclude<StyleKey, 'custom'>;
/** Typical axis and line per style — starting points, not truths. */
const STYLE_SHOT: Record<Style, { rot: number; tilt: number; laydown: number; target: number }> = {
	straight: { rot: 10, tilt: 15, laydown: 15, target: 14 },
	stroker: { rot: 40, tilt: 15, laydown: 17, target: 11 },
	tweener: { rot: 45, tilt: 12, laydown: 20, target: 11 },
	cranker: { rot: 50, tilt: 10, laydown: 25, target: 12 },
	twoHand: { rot: 55, tilt: 5, laydown: 27, target: 12 }
};

export function shotForStyle(style: Style, hand: Hand): Shot {
	const a = STYLE_PRESETS[style];
	const s = STYLE_SHOT[style];
	return { hand, laydownBoard: s.laydown, targetBoard: s.target, speedMph: a.speed, revRpm: a.rev, axisRotationDeg: s.rot, axisTiltDeg: s.tilt };
}

export function simBall(cover: Cover, surface: SimBall['surface'], core: Core, extra: Partial<SimBall> = {}): SimBall {
	return { cover, surface, core, ...defaultCore(cover, core), ...extra };
}

/** An arsenal ball as the simulator sees it (its drilling sheet included). */
export function fromArsenal(b: ArsenalBall): SimBall {
	const d = b.drilling;
	const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
	const core = defaultCore(b.cover, b.core);
	return {
		cover: b.cover,
		surface: parseSurface(b.surface, b.cover),
		core: b.core,
		rg: num(b.rg) ?? core.rg,
		diff: num(b.diff) ?? core.diff,
		pinPosition: d?.pinPosition,
		pinToPap: num(d?.pinToPap),
		drillAngle: num(d?.drillAngle),
		valAngle: num(d?.valAngle)
	};
}

/** Median laydown and speed from the bowler's saved Trace shots, or null. */
export function traceAverages(games: { mode: string }[]): { laydown: number; speedMph: number; n: number } | null {
	const t = games.filter((g): g is TraceRecord => g.mode === 'trace' && !!(g as TraceRecord).metrics);
	if (!t.length) return null;
	const med = (xs: number[]) => {
		const s = [...xs].sort((a, b) => a - b);
		return s[Math.floor(s.length / 2)];
	};
	// Trace speed is an average down the whole lane; release is roughly 1–2 mph faster
	return { laydown: med(t.map((g) => g.metrics!.laydownBoard)), speedMph: Math.round((med(t.map((g) => g.metrics!.speedMph)) + 1.5) * 10) / 10, n: t.length };
}

export interface Demo {
	id: string;
	label: string;
	what: string;
	mode: CompareMode;
	laydown?: number;
	slots: BallSlot[];
}
const S = (label: string, ball: SimBall): BallSlot => ({ label, sourceId: '', ball });
/** Theory demos: one click sets up a comparison that shows a common rule of thumb. */
export const DEMOS: Demo[] = [
	{
		id: 'pearl-solid',
		label: 'Pearl vs solid',
		what: 'Same shot: the solid reads the oil earlier and arcs; the pearl skids longer and turns harder at the back.',
		mode: 'same',
		slots: [S('Solid 2000', simBall('solid', 'g2000', 'asymmetric')), S('Pearl polished', simBall('pearl', 'polished', 'symmetric'))]
	},
	{
		id: 'surface',
		label: 'Polished vs sanded',
		what: 'The same ball with two surfaces: sanding makes it read the lane earlier; polish adds length.',
		mode: 'same',
		slots: [S('Polished', simBall('solid', 'polished', 'symmetric')), S('1000 grit', simBall('solid', 'g1000', 'symmetric'))]
	},
	{
		id: 'pin',
		label: 'Pin up vs pin down',
		what: 'The same ball drilled two ways: pin up goes longer with more backend; pin down is earlier and smoother.',
		mode: 'same',
		slots: [S('Pin down', simBall('hybrid', 'g3000', 'symmetric', { pinPosition: 'down', pinToPap: 4 })), S('Pin up', simBall('hybrid', 'g3000', 'symmetric', { pinPosition: 'up', pinToPap: 4 }))]
	},
	{
		id: 'deep',
		label: 'Strong ball, deep angle',
		what: 'Feet moved deep (left for a right-hander) and each ball aimed at the pocket. The strong ball hooks so much it has to be thrown further out at the arrows: that is opening up the angle. The pearl is aimed straighter.',
		mode: 'lined',
		laydown: 26,
		slots: [S('Strong solid 1000', simBall('solid', 'g1000', 'asymmetric', { diff: 0.055 })), S('Pearl polished', simBall('pearl', 'polished', 'symmetric'))]
	},
	{
		id: 'plastic',
		label: 'Spare ball',
		what: 'Why you shoot corner pins with plastic: it barely hooks, so it goes where you aim it.',
		mode: 'same',
		slots: [S('Your strike ball', simBall('hybrid', 'g3000', 'symmetric')), S('Plastic', simBall('plastic', 'polished', 'symmetric'))]
	}
];

interface Saved {
	pattern: OilPattern;
	shot: Shot;
	slots: BallSlot[];
	mode: CompareMode;
}

export class RollSim {
	pattern = $state<OilPattern>({ lengthFt: 40, volume: 'medium', shape: 'house', transition: 'fresh' });
	shot = $state<Shot>(shotForStyle('stroker', 'right'));
	slots = $state<BallSlot[]>(DEMOS[0].slots.map((s) => ({ ...s, ball: { ...s.ball } })));
	mode = $state<CompareMode>('same');

	constructor() {
		const s = readJSON<Partial<Saved>>(KEY);
		if (s) {
			if (s.pattern) this.pattern = { ...this.pattern, ...s.pattern };
			if (s.shot) this.shot = { ...this.shot, ...s.shot };
			if (Array.isArray(s.slots) && s.slots.length && s.slots.every((x) => x && x.ball && typeof x.ball.cover === 'string'))
				this.slots = s.slots.slice(0, MAX_BALLS);
			if (s.mode === 'same' || s.mode === 'lined') this.mode = s.mode;
		} else {
			// first visit: start from the bowler's profile
			this.fromProfile();
		}
	}

	save() {
		writeJSON(KEY, { pattern: this.pattern, shot: this.shot, slots: this.slots, mode: this.mode } satisfies Saved);
	}

	/** Style + hand from the Bowl-off profile (Settings). */
	fromProfile() {
		const p = readJSON<{ human?: { styleKey?: Style; handedness?: Hand } }>('vl.bowloff.setup.v1')?.human;
		const style = p?.styleKey && p.styleKey in STYLE_SHOT ? p.styleKey : 'stroker';
		this.shot = shotForStyle(style, p?.handedness === 'left' ? 'left' : 'right');
	}

	applyDemo(d: Demo) {
		this.slots = d.slots.map((s) => ({ ...s, ball: { ...s.ball } }));
		this.mode = d.mode;
		if (d.laydown !== undefined) this.shot.laydownBoard = d.laydown;
	}

	addSlot() {
		if (this.slots.length >= MAX_BALLS) return;
		this.slots.push({ label: `Ball ${String.fromCharCode(65 + this.slots.length)}`, sourceId: '', ball: simBall('hybrid', 'g3000', 'symmetric') });
	}
	removeSlot(i: number) {
		if (this.slots.length > 1) this.slots.splice(i, 1);
	}
	useArsenal(i: number, b: ArsenalBall | undefined) {
		const slot = this.slots[i];
		if (!b) {
			slot.sourceId = '';
			return;
		}
		slot.sourceId = b.id;
		slot.label = b.name;
		slot.ball = fromArsenal(b);
	}
}

export const roll = new RollSim();
