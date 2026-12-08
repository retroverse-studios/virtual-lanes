import { describe, it, expect } from 'vitest';
import { DEMOS, shotForStyle } from './state.svelte';
import { entryFromHand, lineUp, simulateRoll, type OilPattern } from './sim';

const HOUSE: OilPattern = { lengthFt: 40, volume: 'medium', shape: 'house', transition: 'fresh' };
const demo = (id: string) => DEMOS.find((d) => d.id === id)!;

describe('theory demos show what their captions say (stroker, house shot)', () => {
	const shot = shotForStyle('stroker', 'right');
	const run = (id: string) => demo(id).slots.map((s) => simulateRoll(shot, s.ball, HOUSE));

	it('pearl vs solid: the pearl skids longer', () => {
		const [solid, pearl] = run('pearl-solid');
		expect(pearl.hookFt!).toBeGreaterThan(solid.hookFt!);
	});
	it('polished vs sanded: sanded reads earlier', () => {
		const [pol, sand] = run('surface');
		expect(sand.hookFt!).toBeLessThan(pol.hookFt!);
	});
	it('pin up vs pin down: pin up goes longer', () => {
		const [down, up] = run('pin');
		expect(up.hookFt!).toBeGreaterThan(down.hookFt!);
	});
	it('spare ball: plastic finishes far lighter than the strike ball', () => {
		const [strike, plastic] = run('plastic');
		expect(entryFromHand(strike, 'right')! - entryFromHand(plastic, 'right')!).toBeGreaterThan(8);
	});
	it('deep angle: from deep feet the strong ball is thrown further out than the pearl', () => {
		const d = demo('deep');
		const deepShot = { ...shot, laydownBoard: d.laydown! };
		const [strong, pearl] = d.slots.map((s) => lineUp(deepShot, s.ball, HOUSE));
		expect(strong).not.toBeNull();
		expect(pearl).not.toBeNull();
		// the stronger ball is thrown further out (a smaller target board) to get back
		expect(strong!.targetBoard).toBeLessThan(pearl!.targetBoard);
	});
});
