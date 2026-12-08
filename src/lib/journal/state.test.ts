import { describe, it, expect } from 'vitest';
import { j } from './state.svelte';

describe('journal (2026-12 audit)', () => {
	it('deleting an earlier shot while editing a later one keeps the edit on the right shot', () => {
		j.start();
		for (const s of ['A', 'B', 'C', 'D']) {
			j.draft.saw = s;
			j.saveShot();
		}
		j.editShot(2); // C
		j.removeShot(0); // A
		expect(j.editing).toBe(1);
		j.draft.saw = 'C-edited';
		j.saveShot();
		expect(j.shots.map((s) => s.saw)).toEqual(['B', 'C-edited', 'D']);
		j.discard();
	});

	it('deleting a later shot leaves the edit index alone', () => {
		j.start();
		for (const s of ['A', 'B', 'C']) {
			j.draft.saw = s;
			j.saveShot();
		}
		j.editShot(0);
		j.removeShot(2);
		expect(j.editing).toBe(0);
		j.discard();
	});
});
