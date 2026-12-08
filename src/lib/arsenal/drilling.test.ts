import { describe, it, expect } from 'vitest';
import { drillingSummary, explainLayout, FIT_SYMPTOMS } from './drilling';

describe('drilling sheet helpers', () => {
	it('summarises a dual-angle layout, with ? for blanks', () => {
		expect(drillingSummary({ drillAngle: 45, pinToPap: 4, valAngle: 30, pinPosition: 'up' })).toBe('45° × 4″ × 30° · pin up');
		expect(drillingSummary({ pinToPap: 3.5 })).toBe('? × 3.5″ × ?');
		expect(drillingSummary({})).toBe('');
		expect(drillingSummary(undefined)).toBe('');
	});
	it('explains only the fields that are filled in', () => {
		expect(explainLayout({})).toEqual([]);
		const lines = explainLayout({ drillAngle: 30, pinPosition: 'down' });
		expect(lines).toHaveLength(2);
		expect(lines[0]).toMatch(/earlier/);
		expect(lines[1]).toMatch(/Pin down/);
	});
	it('ignores NaN from a cleared number field', () => {
		expect(explainLayout({ drillAngle: NaN })).toEqual([]);
		expect(drillingSummary({ drillAngle: NaN })).toBe('');
	});
	it('every fit symptom has advice and a unique id', () => {
		expect(new Set(FIT_SYMPTOMS.map((f) => f.id)).size).toBe(FIT_SYMPTOMS.length);
		for (const f of FIT_SYMPTOMS) expect(f.ask.length).toBeGreaterThan(20);
	});
});
