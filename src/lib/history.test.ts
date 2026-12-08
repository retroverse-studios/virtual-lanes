import { describe, it, expect } from 'vitest';
import { History, isValidRecord } from './history.svelte';

const base = { id: 'x', date: '2026-12-08T10:00:00Z', alley: 'A' };

describe('isValidRecord (2026-12: per-mode shape checks)', () => {
	it('accepts well-formed records of every mode', () => {
		expect(isValidRecord({ ...base, mode: 'bowloff', frames: [[10]] })).toBe(true);
		expect(isValidRecord({ ...base, mode: 'journal' })).toBe(true);
		expect(isValidRecord({ ...base, mode: 'trace', track: [], metrics: null })).toBe(true);
	});
	it('rejects records a renderer would crash on', () => {
		expect(isValidRecord({ ...base, mode: 'trace' })).toBe(false); // no track
		expect(isValidRecord({ ...base, mode: 'bowloff', frames: 'oops' })).toBe(false);
		expect(isValidRecord({ ...base, mode: 'journal', shots: {} })).toBe(false);
		expect(isValidRecord({ ...base, mode: 'nope' })).toBe(false);
	});
});

describe('History.replace', () => {
	it('swaps a record in place and reports unknown ids', () => {
		const h = new History();
		h.add({ ...base, mode: 'journal', shots: [] });
		expect(h.replace('x', { ...base, mode: 'journal', pattern: 'sport' })).toBe(true);
		expect(h.games).toHaveLength(1);
		expect(h.games[0].mode === 'journal' && h.games[0].pattern).toBe('sport');
		expect(h.replace('missing', { ...base, mode: 'journal' })).toBe(false);
	});
});
