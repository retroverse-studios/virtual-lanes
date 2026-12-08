// Roll simulator: a crude, honest estimate of one ball's path down the lane.
//
// The physics is the textbook rigid-sphere model (as in Frohlich, "What makes
// bowling balls hook?", Am. J. Phys. 2004): while the contact point slips,
// sliding friction pushes the ball sideways and trades speed for spin; once the
// slip is gone the ball rolls straight. Oil lowers the friction, so the ball
// skids through the oil, hooks when it reaches the dry backend, and rolls out.
// That gives skid → hook → roll on its own, with no hand-tuned curve.
//
// What is NOT physics: how coverstock, surface, core numbers and drilling
// change grip. Those are mapped from common bowling teaching (pearl = more
// length, sanded = earlier read, pin up = more backend…) into two multipliers —
// grip in the oil and grip on the dry. Good for comparing balls and for seeing
// what the theories say; not a prediction of a real shot.
//
// Coordinates match Trace: x = boards from the RIGHT gutter (0..39),
// y = feet from the foul line (0..60). Pure — no DOM — so it's unit-testable.
import { BOARD_WIDTH_IN, LANE_BOARDS, LANE_LENGTH_FT } from '$lib/trace/cv/homography';
import { computeMetrics, type TraceMetrics, type TracePoint } from '$lib/trace/cv/metrics';
import type { Core, Cover } from '$lib/engine/types';

export type Hand = 'left' | 'right';
export type SurfaceKey = 'polished' | 'g4000' | 'g3000' | 'g2000' | 'g1000' | 'g500';
export type PatternShape = 'house' | 'sport';
export type Transition = 'fresh' | 'some' | 'burnt';

export interface OilPattern {
	lengthFt: number; // where the oil ends, 32–47 ft typical
	volume: 'light' | 'medium' | 'heavy';
	shape: PatternShape; // house = crowned (more oil in the middle); sport = flat
	transition: Transition; // oil already carried down / worn off the track area
}

export interface Shot {
	hand: Hand;
	laydownBoard: number; // board at the foul line (from the hand's gutter)
	targetBoard: number; // board the ball crosses at the arrows (15 ft)
	speedMph: number; // release speed
	revRpm: number;
	axisRotationDeg: number; // 0 = end-over-end forward roll, 90 = pure side roll
	axisTiltDeg: number; // 0 = no spin around the vertical
}

export interface SimBall {
	cover: Cover;
	surface: SurfaceKey;
	core: Core;
	rg: number; // radius of gyration, inches (2.46–2.80)
	diff: number; // differential (0.000–0.060)
	pinPosition?: 'up' | 'level' | 'down';
	pinToPap?: number; // inches
	drillAngle?: number; // degrees
	valAngle?: number; // degrees
}

export interface RollResult {
	track: TracePoint[]; // lane coords, boards from the right
	metrics: TraceMetrics | null;
	gutter: boolean; // left the lane before the pins
	rollFt: number | null; // where the ball stopped slipping (full roll)
	hookFt: number | null; // where it first turned back toward the pocket
	entrySpeedMph: number;
}

/* ---------- constants ---------- */
const FT = 0.3048;
const R = 0.1085; // ball radius, m (8.5″ diameter)
const G = 9.81;
const BOARD_M = (BOARD_WIDTH_IN * 0.0254); // ≈ 0.027 m
const ARROWS_FT = 15;
// Sliding friction ~0.04 on oil and ~0.2 on dry lane (Frohlich 2004); oil set a
// little slicker so lined-up shots break at 35–42 ft, as on a real house shot
const MU_OIL = 0.03;
const MU_DRY = 0.2;
const VOLUME_MU = { light: 1.3, medium: 1, heavy: 0.75 } as const;
const TRANSITION_WEAR = { fresh: 0, some: 0.35, burnt: 0.65 } as const;

/* ---------- ball → grip (teaching rules of thumb, not physics) ---------- */
const COVER_GRIP: Record<Cover, { oil: number; dry: number }> = {
	plastic: { oil: 0.3, dry: 0.3 }, // barely grips: goes (nearly) where it's thrown
	urethane: { oil: 1.75, dry: 0.6 }, // grips early in the oil, little backend: smooth, controlled
	solid: { oil: 1.35, dry: 1.0 }, // reads oil early, arcs
	hybrid: { oil: 1.15, dry: 1.05 },
	pearl: { oil: 0.8, dry: 1.12 } // length, then a sharper backend
};
const SURFACE_GRIP: Record<SurfaceKey, { oil: number; dry: number }> = {
	polished: { oil: 0.78, dry: 0.95 },
	g4000: { oil: 0.95, dry: 0.98 },
	g3000: { oil: 1.0, dry: 1.0 },
	g2000: { oil: 1.08, dry: 1.0 },
	g1000: { oil: 1.18, dry: 0.98 },
	g500: { oil: 1.26, dry: 0.95 }
};
export const SURFACE_LABEL: Record<SurfaceKey, string> = {
	polished: 'Polished',
	g4000: '4000 grit',
	g3000: '3000 grit',
	g2000: '2000 grit',
	g1000: '1000 grit',
	g500: '500 grit'
};

/** Default core numbers when the ball's own aren't known. */
export function defaultCore(cover: Cover, core: Core): { rg: number; diff: number } {
	if (cover === 'plastic') return { rg: 2.65, diff: 0.005 };
	if (cover === 'urethane') return { rg: 2.56, diff: 0.025 };
	return core === 'asymmetric' ? { rg: 2.49, diff: 0.05 } : { rg: 2.52, diff: 0.038 };
}

/** Read a free-text surface ("2000 grit", "polished", "box finish") into a key. */
export function parseSurface(text: string | undefined, cover: Cover): SurfaceKey {
	const t = (text ?? '').toLowerCase();
	if (/polish|shin|glossy/.test(t)) return 'polished';
	const m = t.match(/(\d{3,5})/);
	if (m) {
		const g = +m[1];
		if (g >= 3500) return 'g4000';
		if (g >= 2500) return 'g3000';
		if (g >= 1500) return 'g2000';
		if (g >= 750) return 'g1000';
		return 'g500';
	}
	// box finish: pearls usually ship polished, everything else sanded
	return cover === 'pearl' || cover === 'plastic' ? 'polished' : 'g2000';
}

/** Flare potential from pin-to-PAP: strongest around 3⅜–4½″, weaker either side. */
function layoutFlare(pinToPap: number | undefined): number {
	if (pinToPap === undefined || !Number.isFinite(pinToPap)) return 1;
	if (pinToPap >= 3.375 && pinToPap <= 4.5) return 1;
	const off = pinToPap < 3.375 ? 3.375 - pinToPap : pinToPap - 4.5;
	return Math.max(0.55, 1 - 0.2 * off);
}

/** −1 (earlier, smoother) … +1 (more length, sharper backend) from the drilling. */
export function lengthBias(b: SimBall): number {
	const parts: number[] = [];
	if (b.drillAngle !== undefined && Number.isFinite(b.drillAngle)) parts.push(clamp((b.drillAngle - 50) / 40, -1, 1));
	if (b.valAngle !== undefined && Number.isFinite(b.valAngle)) parts.push(clamp((b.valAngle - 45) / 45, -1, 1));
	if (b.pinPosition === 'up') parts.push(0.6);
	if (b.pinPosition === 'down') parts.push(-0.6);
	return parts.length ? clamp(parts.reduce((s, x) => s + x, 0) / parts.length, -1, 1) : 0;
}

/** The two grip multipliers the physics uses: in the oil, and on the dry. */
export function ballGrip(b: SimBall): { oil: number; dry: number } {
	const c = COVER_GRIP[b.cover];
	const s = SURFACE_GRIP[b.surface];
	// flare: more differential (scaled by the layout) puts fresh cover on fresh oil
	const flare = 1 + (b.diff - 0.035) * 6 * layoutFlare(b.pinToPap);
	const lb = lengthBias(b);
	const asym = b.core === 'asymmetric' ? 1.04 : 1;
	return {
		oil: c.oil * s.oil * flare * (1 - 0.15 * lb),
		dry: c.dry * s.dry * asym * (1 + 0.12 * lb)
	};
}

/* ---------- oil ---------- */
/** Oil amount 0..1 at lane position (x boards from the right, y ft). */
export function oilAt(p: OilPattern, x: number, y: number, hand: Hand = 'right'): number {
	if (y >= p.lengthFt) return 0;
	// the last 3 ft of the pattern taper off rather than ending at a cliff
	const taper = y > p.lengthFt - 3 ? (p.lengthFt - y) / 3 : 1;
	// house = crown: heavy in the middle, lighter toward the edges (built-in hold)
	const fromEdge = Math.min(x, LANE_BOARDS - x);
	let lateral: number;
	if (p.shape === 'sport') lateral = 0.9;
	else lateral = fromEdge >= 12 ? 1 : fromEdge <= 4 ? 0.8 : 0.8 + ((fromEdge - 4) / 8) * 0.2;
	// transition: bowlers wear oil off the track area (~boards 7–15 on their side)
	const trackX = hand === 'right' ? x : LANE_BOARDS - x;
	const inTrack = trackX >= 6 && trackX <= 16 && y < p.lengthFt;
	const wear = inTrack ? TRANSITION_WEAR[p.transition] : 0;
	return clamp(lateral * taper * (1 - wear), 0, 1);
}

/* ---------- the roll ---------- */
/**
 * Simulate one shot. Internally works in the bowler's frame (x from their own
 * gutter) and mirrors for left-handers, so a lefty and a righty with the same
 * numbers throw mirror-image shots.
 */
export function simulateRoll(shot: Shot, ball: SimBall, pattern: OilPattern): RollResult {
	const grip = ballGrip(ball);
	const muOil = MU_OIL * VOLUME_MU[pattern.volume] * grip.oil;
	const muDry = MU_DRY * grip.dry;
	const rg = clamp(ball.rg, 2.3, 2.9) * 0.0254;
	const k = (rg * rg) / (R * R); // I = m·rg², so I/(mR²)

	// hand frame: x = boards from the bowler's gutter, +x is toward the middle
	const toLane = (xh: number) => (shot.hand === 'right' ? xh : LANE_BOARDS - xh);
	let x = shot.laydownBoard * BOARD_M;
	let y = 0;
	const v0 = Math.max(1, shot.speedMph) * 0.44704;
	const dxArrows = (shot.targetBoard - shot.laydownBoard) * BOARD_M;
	const ang = Math.atan2(dxArrows, ARROWS_FT * FT);
	let vx = v0 * Math.sin(ang);
	let vy = v0 * Math.cos(ang);

	// spin: horizontal part of the axis split into forward roll and side roll
	const omega = (Math.max(0, shot.revRpm) * 2 * Math.PI) / 60;
	const tilt = (clamp(shot.axisTiltDeg, 0, 80) * Math.PI) / 180;
	const rot = (clamp(shot.axisRotationDeg, 0, 90) * Math.PI) / 180;
	const wh = omega * Math.cos(tilt);
	// forward roll for +y travel is ωx < 0; side roll that hooks toward +x is ωy > 0
	let wx = -wh * Math.cos(rot);
	let wy = wh * Math.sin(rot);

	const dt = 0.0005;
	const track: TracePoint[] = [];
	let t = 0;
	let rollFt: number | null = null;
	let gutter = false;
	const laneW = LANE_BOARDS * BOARD_M;
	const laneL = LANE_LENGTH_FT * FT;
	let sampleT = -1;
	let minX = Infinity;
	let hookFt: number | null = null;

	while (y < laneL && t < 10) {
		if (t - sampleT >= 0.01) {
			track.push({ t, lane: [toLane(x / BOARD_M), y / FT] });
			sampleT = t;
		}
		// slip velocity of the contact point
		const ux = vx - R * wy;
		const uy = vy + R * wx;
		const slip = Math.hypot(ux, uy);
		if (slip > 0.02) {
			const o = oilAt(pattern, toLane(x / BOARD_M), y / FT, shot.hand);
			const mu = muDry * (1 - o) + muOil * o;
			// friction on the ball opposes the slip; torque from the contact point
			const ax = (-mu * G * ux) / slip;
			const ay = (-mu * G * uy) / slip;
			// r = (0,0,-R): τ = r × F → (R·Fy, −R·Fx); dω = τ / I
			const dwx = (R * ay) / (k * R * R);
			const dwy = (-R * ax) / (k * R * R);
			// don't overshoot through zero slip in one step
			const shrink = Math.min(1, slip / (dt * mu * G * (1 + 1 / k)));
			vx += ax * dt * shrink;
			vy += ay * dt * shrink;
			wx += dwx * dt * shrink;
			wy += dwy * dt * shrink;
		} else if (rollFt === null) {
			rollFt = y / FT;
		}
		x += vx * dt;
		y += vy * dt;
		t += dt;
		if (x < minX) minX = x;
		else if (hookFt === null && x > minX + 0.5 * BOARD_M) hookFt = y / FT;
		if (x < 0 || x > laneW) {
			gutter = true;
			break;
		}
		if (vy <= 0.05) break; // stalled (absurd inputs)
	}
	// close the path at the pins (skip a sliver of a step: it distorts end slopes)
	const lastY = track.length ? track[track.length - 1].lane[1] : -1;
	if (Math.min(y, laneL) / FT - lastY > 0.5) track.push({ t, lane: [toLane(clamp(x, 0, laneW) / BOARD_M), Math.min(y, laneL) / FT] });

	const metrics = gutter ? null : computeMetrics(track, shot.hand);
	// entry angle straight from the ball's velocity at the pins, not the sampled path
	if (metrics) metrics.entryAngleDeg = Math.round(((Math.atan2(vx, vy) * 180) / Math.PI) * 10) / 10;

	return {
		track,
		metrics,
		gutter,
		rollFt: rollFt === null ? null : Math.round(rollFt),
		hookFt: hookFt === null ? null : Math.round(hookFt),
		entrySpeedMph: Math.round((Math.hypot(vx, vy) / 0.44704) * 10) / 10
	};
}

function clamp(x: number, a: number, b: number) {
	return Math.max(a, Math.min(b, x));
}

/** Right-hand pocket board (from the hand's gutter) — the same for lefties, mirrored. */
export const POCKET_FROM_HAND = 17.5;

/** Entry board measured from the bowler's own gutter (so a lefty's pocket is 17.5 too). */
export function entryFromHand(r: RollResult, hand: Hand): number | null {
	const last = r.track[r.track.length - 1];
	if (r.gutter || !last) return null;
	return hand === 'right' ? last.lane[0] : LANE_BOARDS - last.lane[0];
}

/**
 * "Line it up": keep the laydown, find the target board at the arrows that sends
 * this ball into the pocket. Lets balls be compared the way a bowler actually
 * would — each one thrown where it works — and shows how far you'd have to move.
 * Returns null when no target on the lane gets there.
 */
export function lineUp(shot: Shot, ball: SimBall, pattern: OilPattern): { targetBoard: number; result: RollResult } | null {
	const entry = (tb: number) => {
		const r = simulateRoll({ ...shot, targetBoard: tb }, ball, pattern);
		return { r, e: entryFromHand(r, shot.hand) };
	};
	// scan coarse, then bisect between the two targets that straddle the pocket
	let prev: { tb: number; e: number } | null = null;
	// 2-board steps: the entry board changes smoothly with the target, and this
	// runs on every slider move (×3 balls), so keep the sim count down
	for (let tb = 1; tb <= 39; tb += 2) {
		const { e } = entry(tb);
		if (e === null) {
			prev = null;
			continue;
		}
		if (prev && (prev.e - POCKET_FROM_HAND) * (e - POCKET_FROM_HAND) <= 0) {
			let lo = prev.tb;
			let hi = tb;
			const loBelow = prev.e < POCKET_FROM_HAND;
			for (let i = 0; i < 7; i++) {
				const mid = (lo + hi) / 2;
				const m = entry(mid).e;
				if (m === null) break;
				if (m < POCKET_FROM_HAND === loBelow) lo = mid;
				else hi = mid;
			}
			const best = Math.round(((lo + hi) / 2) * 2) / 2; // to the half board
			return { targetBoard: best, result: entry(best).r };
		}
		prev = { tb, e };
	}
	return null;
}

