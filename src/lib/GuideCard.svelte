<script lang="ts">
	import { untrack } from 'svelte';
	import { GUIDES, guideSeen, markGuideSeen } from './guides';

	let { id }: { id: string } = $props();
	let guide = $derived(GUIDES.find((x) => x.id === id));
	// open on the first visit only
	let open = $state(untrack(() => !guideSeen(id)));

	function close() {
		open = false;
		markGuideSeen(id);
	}
</script>

{#if guide}
	{#if open}
		<div class="guide" role="note">
			<div class="gh"><b>How this works</b><button class="x" aria-label="Close guide" onclick={close}>✕</button></div>
			<ol>
				{#each guide.steps as s, i (i)}<li>{s}</li>{/each}
			</ol>
			<button class="ok" onclick={close}>Got it</button>
		</div>
	{:else}
		<button class="ask" onclick={() => (open = true)}>? How this works</button>
	{/if}
{/if}

<style>
	.guide {
		background: var(--panel);
		border: 1px solid var(--line);
		border-left: 3px solid var(--me);
		border-radius: 12px;
		padding: 10px 12px;
		margin: 6px 0 12px;
		font-size: 14px;
		line-height: 1.45;
	}
	.gh {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.x {
		background: none;
		border: none;
		color: var(--dim);
		font-size: 15px;
		padding: 2px 6px;
	}
	ol {
		margin: 6px 0 8px;
		padding-left: 18px;
	}
	li {
		margin-bottom: 5px;
	}
	.ok {
		background: none;
		border: 1px solid var(--line);
		color: var(--ink);
		border-radius: 8px;
		padding: 5px 12px;
		font-size: 13px;
	}
	.ask {
		background: none;
		border: none;
		color: var(--dim);
		font-size: 13px;
		padding: 0;
		margin: 0 0 10px;
		text-decoration: underline;
	}
</style>
