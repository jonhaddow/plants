<!-- A page still loading, after a tap: grey shapes where its heading and plants will be. -->
<main class="page" aria-busy="true" aria-label="Loading">
	<span class="bone heading"></span>
	<div class="grid">
		{#each { length: 4 }, i (i)}<span class="bone tile"></span>{/each}
	</div>
</main>

<style>
	.heading {
		width: 40%;
		height: 34px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.tile {
		aspect-ratio: 3 / 4;
		border-radius: var(--radius);
	}
</style>
