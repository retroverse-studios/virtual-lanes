// Shared game history — one timeline for both modes, persisted to localStorage.
import { browser } from '$app/environment';
import { newId, readJSON, writeJSON } from '$lib/stores/local.svelte';
import { GAME_MODES, type GameRecord } from '$lib/engine/types';

const optArray = (v: unknown) => v === undefined || Array.isArray(v);

/** Shape check for stored or imported records (untrusted JSON): the common fields,
 *  plus the per-mode fields a renderer would otherwise crash on. */
export function isValidRecord(g: unknown): g is GameRecord {
	const r = g as GameRecord | null;
	if (!r || typeof r !== 'object') return false;
	if (typeof r.id !== 'string' || typeof r.date !== 'string' || isNaN(Date.parse(r.date)) || !GAME_MODES.includes(r.mode)) return false;
	if (r.mode === 'bowloff') return optArray(r.frames) && optArray(r.leaves) && optArray(r.opponents) && optArray(r.shots) && optArray(r.ballChanges);
	if (r.mode === 'journal') return optArray(r.shots);
	// trace: the card draws the track and reads metrics fields directly
	return Array.isArray(r.track) && (r.metrics === null || typeof r.metrics === 'object');
}

const KEY = 'vl.games.v1';

export class History {
	games = $state<GameRecord[]>([]);
	/** True when the most recent write failed (out of storage / private mode). */
	writeFailed = $state(false);
	#loaded = false;

	constructor() {
		this.load();
	}

	/** Load once from localStorage. Idempotent and SSR-safe — safe to call again. */
	load() {
		if (this.#loaded || !browser) return;
		this.#loaded = true;
		const parsed = readJSON<GameRecord[]>(KEY);
		// Stored data is as untrusted as an import (older schema, hand-edited):
		// drop records that would break renderers expecting id/date/mode
		this.games = Array.isArray(parsed) ? parsed.filter(isValidRecord) : [];
	}

	#persist() {
		this.writeFailed = !writeJSON(KEY, this.games);
	}

	add(g: GameRecord) {
		this.games.unshift(g); // newest first
		this.#persist();
	}
	/** Replace a saved record in place (e.g. a note added after a game was saved). */
	replace(id: string, g: GameRecord) {
		const i = this.games.findIndex((x) => x.id === id);
		if (i < 0) return false;
		this.games[i] = g;
		this.#persist();
		return true;
	}
	remove(id: string) {
		this.games = this.games.filter((x) => x.id !== id);
		this.#persist();
	}
	clear() {
		this.games = [];
		this.#persist();
	}
	/** Merge (or replace) imported games, dropping malformed records. Returns how many were added. */
	import(incoming: unknown[], replace = false): number {
		const valid = incoming.filter(isValidRecord);
		if (replace) {
			this.games = valid;
			this.#persist();
			return valid.length;
		}
		const have = new Set(this.games.map((g) => g.id));
		const fresh = valid.filter((g) => !have.has(g.id));
		this.games = [...fresh, ...this.games].sort((a, b) => (a.date < b.date ? 1 : -1));
		this.#persist();
		return fresh.length;
	}

	static newId() {
		return newId();
	}
}

export const history = new History();
