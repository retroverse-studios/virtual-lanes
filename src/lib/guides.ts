// Short "How this works" guides, one per mode. Shown open on the first visit,
// then folded behind a "?" button. The Help page lists them all.
import { readJSON, writeJSON } from '$lib/stores/local.svelte';

export interface Guide {
	id: string;
	title: string;
	href: string;
	steps: string[];
}

export const GUIDES: Guide[] = [
	{
		id: 'bowloff',
		title: '🎳 Bowl-off',
		href: '/bowloff',
		steps: [
			'Pick the oil, your rivals (or go solo) and your ball. Your last setup is remembered, so most nights you just tap Start.',
			'Bowl your real game. After each ball, tap the pins you knocked down.',
			'Your rivals bowl on the same lane, and the oil breaks down for them just as it does for you.',
			'Tap Note frame to jot down what you saw. Tap Switch ball when you change balls.',
			'Finish saves the game to History.'
		]
	},
	{
		id: 'journal',
		title: '📖 Journal',
		href: '/journal',
		steps: [
			'With a Bowl-off running, tap any frame to add a note to it.',
			'Without one, start a session here: enter the alley and pattern, then log each shot as you go.',
			'For each shot, note what you saw, what you changed, and how it felt.',
			'Mark each read ✓ Matched or ✗ Misread. Over a session, that shows how often your read of the lane was right.'
		]
	},
	{
		id: 'trace',
		title: '🎥 Trace',
		href: '/trace',
		steps: [
			'Prop your phone behind the approach, looking straight down the lane. It must not move.',
			'Film a shot (slow motion works best), then load the clip here.',
			'Tap the four corners of the lane so the app knows where it is. If the phone has not moved, reuse the last calibration.',
			'The app tracks the ball and shows laydown, breakpoint, entry and speed on a top-down lane.',
			'Save the shot. The Roll sim can use your laydown and speed from saved shots.'
		]
	},
	{
		id: 'roll',
		title: '🌀 Roll sim',
		href: '/roll',
		steps: [
			'Choose up to three balls: pick from your Arsenal, or describe one (cover, surface, core, drilling).',
			'Set your shot: laydown, target, speed, revs and axis. "From my profile" and "From my Trace shots" fill these in for you.',
			'Set the lane: oil length, volume, shape, and how worn it is.',
			'On the lane, ● is where the ball starts to hook and ■ is where it starts to roll. A dashed path means it went in the gutter.',
			'"Same shot" throws every ball the same way. "Each lined up to the pocket" moves each ball\'s target until it hits the pocket. Tap a demo to see a theory in action.'
		]
	},
	{
		id: 'arsenal',
		title: '🎳 Arsenal & drilling',
		href: '/arsenal',
		steps: [
			'Add each ball you own. Only the name and cover are needed; add more if you know it.',
			'Open Drilling sheet to record the layout, span, pitches and a photo of your driller\'s sheet.',
			'Fill in the layout and you get a plain-words note on what those numbers usually mean.',
			'Ball doesn\'t feel right? Fit check lists what to ask your driller.',
			'Bowl-off and the Roll sim use these balls, and History breaks your stats down by ball.'
		]
	}
];

const KEY = 'vl.guides.v1';

export function guideSeen(id: string): boolean {
	return (readJSON<string[]>(KEY) ?? []).includes(id);
}
export function markGuideSeen(id: string) {
	const s = readJSON<string[]>(KEY) ?? [];
	if (!s.includes(id)) writeJSON(KEY, [...s, id]);
}
/** Open every guide again on its next visit. */
export function resetGuides() {
	writeJSON(KEY, []);
}
