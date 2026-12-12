<script lang="ts">
	import { GUIDES, resetGuides } from '$lib/guides';
	let again = $state(false);
</script>

<div class="topbar">
	<span class="tag">HELP &amp; ABOUT</span>
</div>

<div class="page">
	<h1>Getting started</h1>
	<p class="lede">VirtualLanes is your bowling companion — compete, journal your shots, track the ball on video, simulate a roll, and track your stats. Everything stays on your phone (no account).</p>

	<div class="sec">Install it like an app</div>
	<div class="card">
		<b>iPhone (Safari):</b> tap the Share button → <b>Add to Home Screen</b>.<br />
		<b>Android (Chrome):</b> menu (⋮) → <b>Install app</b> / Add to Home Screen.<br />
		It then opens full-screen and works offline.
	</div>

	<div class="sec">How each mode works</div>
	{#each GUIDES as gd (gd.id)}
		<details class="card gd">
			<summary>{gd.title}</summary>
			<ol>{#each gd.steps as st, i (i)}<li>{st}</li>{/each}</ol>
			<a href={gd.href}>Open {gd.title.replace(/^\S+\s/, '')} →</a>
		</details>
	{/each}
	<div class="card gd">
		📊 <b>History</b>: every recorded game (Bowl-off, Journal, Trace), with stats by pattern, ball and centre.<br />
		⚙️ <b>Settings</b>: your profile, Arsenal, Rivals, Centres, and backups.<br />
		🏃 <b>Form</b> is <i>coming soon</i>: film your approach and track your body.
	</div>
	<button class="ghost again" onclick={() => { resetGuides(); again = true; }}>{again ? '✓ Guides will show again' : 'Show the guides again on each mode'}</button>

	<div class="sec">Sending feedback</div>
	<div class="card">
		Your games are stored only on this device. To share what you've recorded (or move to a new phone):
		<b>Settings → Data → Export backup</b> saves a file — send it along with any notes on what felt good or broke.
	</div>

	<div class="sec">How it’s made</div>
	<div class="card">
		VirtualLanes is Michael Borck’s idea, made with the help of generative AI models. He isn’t an expert programmer and doesn’t claim to be: he comes up with the ideas, talks each feature through, directs the work, tests it at the lanes, and reviews and approves what goes in. The AI writes most of the code and text under his direction.<br /><br />
		The app itself uses no AI service, and nothing you enter leaves your phone.
		<a href="https://github.com/retroverse-studios/virtual-lanes/blob/main/AI-USE.md" target="_blank" rel="noopener">More about how it’s made →</a>
	</div>

	<p class="hint">Thanks for testing 🙏</p>
</div>

<style>
	.gd {
		margin-bottom: 8px;
	}
	.gd summary {
		font-weight: 600;
		cursor: pointer;
	}
	.gd ol {
		margin: 8px 0;
	}
	.again {
		width: 100%;
		margin-top: 4px;
	}
	.topbar {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px;
		border-bottom: 1px solid var(--line);
		position: sticky;
		top: 0;
		background: var(--bg);
		z-index: 5;
	}
	.tag {
		font-weight: 700;
		letter-spacing: 0.5px;
	}
	.card {
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 14px;
		padding: 12px 14px;
		font-size: 14px;
		line-height: 1.5;
		color: var(--ink);
	}
	.card ol {
		margin: 0;
		padding-left: 18px;
	}
	.card li {
		margin-bottom: 7px;
	}
	.hint {
		text-align: center;
		color: var(--dim);
		font-size: 13px;
		margin-top: 14px;
	}
</style>
