import { describe, it, expect } from 'vitest';
import { ballGrip, defaultCore, entryFromHand, lineUp, oilAt, parseSurface, simulateRoll, type OilPattern, type Shot, type SimBall } from './sim';
import type { Core, Cover } from '$lib/engine/types';

const HOUSE: OilPattern = { lengthFt: 40, volume: 'medium', shape: 'house', transition: 'fresh' };
const STROKER: Shot = { hand: 'right', laydownBoard: 17, targetBoard: 11, speedMph: 16.5, revRpm: 300, axisRotationDeg: 40, axisTiltDeg: 15 };
const ball = (cover: Cover, surface: SimBall['surface'], core: Core = 'symmetric', extra: Partial<SimBall> = {}): SimBall => ({
	cover,
	surface,
	core,
	...defaultCore(cover, core),
	...extra
});
const SOLID = ball('solid', 'g2000', 'asymmetric');
const PEARL = ball('pearl', 'polished');

describe('roll physics', () => {
	it('no revs → the ball goes where it is thrown', () => {
		const r = simulateRoll({ ...STROKER, revRpm: 0, laydownBoard: 17, targetBoard: 17 }, SOLID, HOUSE);
		expect(r.gutter).toBe(false);
		for (const p of r.track) expect(Math.abs(p.lane[0] - 17)).toBeLessThan(0.01);
	});

	it('skids, hooks, then rolls — in that order down the lane', () => {
		const r = simulateRoll(STROKER, SOLID, HOUSE);
		expect(r.hookFt).not.toBeNull();
		expect(r.rollFt).not.toBeNull();
		expect(r.hookFt!).toBeGreaterThan(10);
		expect(r.rollFt!).toBeGreaterThan(r.hookFt!);
		expect(r.entrySpeedMph).toBeLessThan(STROKER.speedMph); // friction costs speed
	});

	it('more revs → more hook', () => {
		const lo = entryFromHand(simulateRoll({ ...STROKER, revRpm: 250 }, SOLID, HOUSE), 'right')!;
		const hi = entryFromHand(simulateRoll({ ...STROKER, revRpm: 400 }, SOLID, HOUSE), 'right')!;
		expect(hi).toBeGreaterThan(lo);
	});

	it('heavier oil → the ball skids further before hooking', () => {
		const light = simulateRoll(STROKER, SOLID, { ...HOUSE, volume: 'light' });
		const heavy = simulateRoll(STROKER, SOLID, { ...HOUSE, volume: 'heavy' });
		expect(heavy.hookFt!).toBeGreaterThan(light.hookFt!);
	});

	it('a left-hander is the mirror image of a right-hander', () => {
		const rh = simulateRoll(STROKER, SOLID, HOUSE);
		const lh = simulateRoll({ ...STROKER, hand: 'left' }, SOLID, HOUSE);
		expect(lh.track.length).toBe(rh.track.length);
		const a = rh.track[rh.track.length - 1].lane[0];
		const b = lh.track[lh.track.length - 1].lane[0];
		expect(a + b).toBeCloseTo(39, 5);
	});

	it('detects a gutter ball', () => {
		const r = simulateRoll({ ...STROKER, laydownBoard: 10, targetBoard: 1, revRpm: 0 }, SOLID, HOUSE);
		expect(r.gutter).toBe(true);
		expect(r.metrics).toBeNull();
	});
});

describe('ball theory (the rules of thumb the sim illustrates)', () => {
	it('pearl/polished goes longer than solid/sanded', () => {
		expect(simulateRoll(STROKER, PEARL, HOUSE).hookFt!).toBeGreaterThan(simulateRoll(STROKER, SOLID, HOUSE).hookFt!);
	});
	it('sanding the same ball makes it read earlier than polishing it', () => {
		const sanded = simulateRoll(STROKER, ball('solid', 'g1000'), HOUSE);
		const polished = simulateRoll(STROKER, ball('solid', 'polished'), HOUSE);
		expect(sanded.hookFt!).toBeLessThan(polished.hookFt!);
	});
	it('pin up goes longer than pin down', () => {
		const up = simulateRoll(STROKER, { ...SOLID, pinPosition: 'up' }, HOUSE);
		const down = simulateRoll(STROKER, { ...SOLID, pinPosition: 'down' }, HOUSE);
		expect(up.hookFt!).toBeGreaterThan(down.hookFt!);
	});
	it('plastic barely hooks', () => {
		const plastic = entryFromHand(simulateRoll(STROKER, ball('plastic', 'polished'), HOUSE), 'right')!;
		const solid = entryFromHand(simulateRoll(STROKER, SOLID, HOUSE), 'right')!;
		expect(solid - plastic).toBeGreaterThan(8);
	});
	it('lined up to the pocket, pearl enters with more angle than solid', () => {
		const p = lineUp(STROKER, PEARL, HOUSE)!;
		const s = lineUp(STROKER, SOLID, HOUSE)!;
		expect(p.result.metrics!.entryAngleDeg).toBeGreaterThan(s.result.metrics!.entryAngleDeg);
		// the stronger ball has to be played further out (a smaller target board)
		expect(s.targetBoard).toBeLessThan(p.targetBoard);
	});
});

describe('lineUp', () => {
	it('finds a target that enters the pocket', () => {
		const lu = lineUp(STROKER, SOLID, HOUSE)!;
		expect(lu).not.toBeNull();
		expect(Math.abs(entryFromHand(lu.result, 'right')! - 17.5)).toBeLessThan(1);
	});
	it('works for left-handers too', () => {
		const lu = lineUp({ ...STROKER, hand: 'left' }, SOLID, HOUSE)!;
		expect(Math.abs(entryFromHand(lu.result, 'left')! - 17.5)).toBeLessThan(1);
	});
});

describe('inputs', () => {
	it('reads free-text surfaces', () => {
		expect(parseSurface('2000 grit', 'solid')).toBe('g2000');
		expect(parseSurface('Polished', 'solid')).toBe('polished');
		expect(parseSurface('500', 'solid')).toBe('g500');
		expect(parseSurface('box finish', 'pearl')).toBe('polished');
		expect(parseSurface('box finish', 'solid')).toBe('g2000');
	});
	it('oil: none past the pattern, wear only in the track area', () => {
		expect(oilAt(HOUSE, 20, 41)).toBe(0);
		expect(oilAt(HOUSE, 20, 10)).toBe(1);
		const burnt = { ...HOUSE, transition: 'burnt' as const };
		expect(oilAt(burnt, 10, 10)).toBeLessThan(oilAt(HOUSE, 10, 10));
		expect(oilAt(burnt, 20, 10)).toBe(oilAt(HOUSE, 20, 10));
	});
	it('higher differential adds grip in the oil', () => {
		expect(ballGrip({ ...SOLID, diff: 0.055 }).oil).toBeGreaterThan(ballGrip({ ...SOLID, diff: 0.02 }).oil);
	});
});
