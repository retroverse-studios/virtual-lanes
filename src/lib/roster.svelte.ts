// Roster store: built-in rivals + user-created custom rivals + hidden built-ins.
import { StockedStore, newId } from '$lib/stores/local.svelte';
import { ROSTER, TIERS } from '$lib/engine/personas';
import type { Bowler } from '$lib/engine/types';

const KEY = 'vl.roster.v1';

export class RosterStore extends StockedStore<Bowler> {
	protected get key() {
		return KEY;
	}
	protected get stock() {
		return ROSTER;
	}

	/** A custom rival without numeric attributes would crash the simulation
	 *  (derive reads attr.rev etc.), so drop it at load/import. */
	protected hydrate(raw: unknown) {
		const s = super.hydrate(raw);
		if (!s) return null;
		const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
		const ok = (b: Bowler) =>
			!!b.attr && num(b.attr.rev) && num(b.attr.speed) && num(b.attr.acc) && num(b.attr.cons) && typeof b.name === 'string' && b.tier in TIERS;
		return { custom: s.custom.filter(ok), hidden: s.hidden };
	}

	/** Built-in rivals with hidden flags, for the manager UI. */
	get builtins() {
		return this.stock.map((bowler) => ({ bowler, hidden: this.hidden.includes(bowler.id) }));
	}

	static newId() {
		return newId('c');
	}
}

export const roster = new RosterStore();
