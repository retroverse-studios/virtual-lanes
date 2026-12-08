// Drilling sheet helpers: plain-words layout explainer + fit-check advice.
// Rules of thumb only — the driller has your hand in front of them; we don't.
import type { Drilling } from '$lib/engine/types';

/** One-line summary of a drilling for ball cards, e.g. "45° × 4″ × 30° · pin up". */
export function drillingSummary(d: Drilling | undefined): string {
	if (!d) return '';
	const parts: string[] = [];
	const n = (v: number | undefined) => typeof v === 'number' && Number.isFinite(v);
	if (n(d.drillAngle) || n(d.pinToPap) || n(d.valAngle))
		parts.push([n(d.drillAngle) ? `${d.drillAngle}°` : '?', n(d.pinToPap) ? `${d.pinToPap}″` : '?', n(d.valAngle) ? `${d.valAngle}°` : '?'].join(' × '));
	if (d.pinPosition) parts.push(`pin ${d.pinPosition}`);
	if (d.grip) parts.push(d.grip);
	return parts.join(' · ');
}

/**
 * What the layout numbers generally mean for ball motion, in plain words.
 * Common teaching rules of thumb; real motion also depends on the core, the
 * bowler's axis and revs, and the lane. Empty when nothing is filled in.
 */
export function explainLayout(d: Drilling | undefined): string[] {
	if (!d) return [];
	const out: string[] = [];
	const n = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
	if (n(d.drillAngle)) {
		if (d.drillAngle < 45) out.push(`Drill angle ${d.drillAngle}° is low: the ball tends to read the lane earlier and arc smoothly.`);
		else if (d.drillAngle <= 60) out.push(`Drill angle ${d.drillAngle}° is in the middle: a balanced read between early and late.`);
		else out.push(`Drill angle ${d.drillAngle}° is high: the ball tends to go longer and turn more sharply at the back.`);
	}
	if (n(d.pinToPap)) {
		if (d.pinToPap < 3) out.push(`Pin ${d.pinToPap}″ from your axis: less flare, smoother and more controllable.`);
		else if (d.pinToPap <= 4.5) out.push(`Pin ${d.pinToPap}″ from your axis: near the strongest spot — most flare and the most total hook.`);
		else out.push(`Pin ${d.pinToPap}″ from your axis: flare drops off again — a weaker, more predictable motion.`);
	}
	if (n(d.valAngle)) {
		if (d.valAngle < 40) out.push(`VAL angle ${d.valAngle}° is low: an earlier, rolling-type turn.`);
		else if (d.valAngle <= 60) out.push(`VAL angle ${d.valAngle}° is moderate: a medium backend.`);
		else out.push(`VAL angle ${d.valAngle}° is high: more skid first, then a quicker change of direction.`);
	}
	if (d.pinPosition === 'up') out.push('Pin up (above the fingers): usually more length and a stronger backend.');
	if (d.pinPosition === 'down') out.push('Pin down (below the fingers): usually earlier and smoother — good when the lanes are dry or you want control.');
	if (d.balanceHole) out.push('Balance hole: changes the motion depending on where it sits. Check your league rules — USBC has not allowed balance holes in sanctioned play since 2020.');
	return out;
}

/** Fit symptoms → what to ask your driller. Advice to take to the pro shop, not a fix. */
export const FIT_SYMPTOMS: { id: string; symptom: string; ask: string }[] = [
	{ id: 'squeeze', symptom: 'I have to squeeze to hold the ball', ask: 'The thumb may be loose or the span too long — ask about a snugger thumb (tape or insert) or a shorter span.' },
	{ id: 'thumb-hang', symptom: 'My thumb sticks or hangs at release', ask: 'The thumb may be too tight or pitched too far forward — ask about thumb size and its forward/reverse pitch.' },
	{ id: 'early-out', symptom: 'The ball comes off my hand early', ask: 'Too much reverse pitch or a loose thumb — ask about more forward pitch or a tighter fit.' },
	{ id: 'blister-thumb', symptom: 'Blisters or soreness on my thumb', ask: 'Rubbing usually means size or bevel — ask about the thumb size, a bevel, or an insert.' },
	{ id: 'blister-finger', symptom: 'Sore finger joints or fingertips', ask: 'Finger holes may be too tight or the span too long — ask about finger sizes, inserts and span.' },
	{ id: 'stretched', symptom: 'My hand feels stretched out', ask: 'The span may be too long for you — ask the driller to re-measure your span.' },
	{ id: 'cramped', symptom: 'My hand feels cramped or bunched up', ask: 'The span may be too short — ask the driller to re-measure your span.' },
	{ id: 'heavy', symptom: 'The ball feels heavier than my other balls', ask: 'Fit changes how heavy a ball feels — ask whether the span and pitches match your other balls.' }
];
