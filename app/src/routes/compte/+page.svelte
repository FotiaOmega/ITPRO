<script lang="ts">
	import { formatDate, formatEuros, LIBELLES_STATUT } from '#lib/format.ts';
	let { data } = $props();
</script>

<svelte:head><title>Mon espace client | ITPRO68</title></svelte:head>

<h1>Mon espace client</h1>
<p>Vous êtes connecté avec l’adresse <strong>{data.email}</strong>.</p>

<h2>Mes commandes</h2>
{#if data.commandes.length}
	<ul>
		{#each data.commandes as c (c.id)}
			<li><a href={`/compte/commandes/${c.id}`}>Commande du {formatDate(c.creeLe)}</a> — {formatEuros(c.totalCentimes)} — {LIBELLES_STATUT[c.statut]}</li>
		{/each}
	</ul>
{:else}
	<p>Aucune commande pour l’instant. <a href="https://itpro68.com/#simulateur">Estimer une prestation</a></p>
{/if}

<form method="POST" action="/deconnexion"><button type="submit" class="secondaire">Me déconnecter</button></form>
