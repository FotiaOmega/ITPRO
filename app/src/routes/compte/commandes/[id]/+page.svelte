<script lang="ts">
	import { formatDate, formatEuros, LIBELLES_STATUT } from '#lib/format.ts';
	let { data, form } = $props();
	const ERREURS: Record<string, string> = {
		deja_payee: 'Cette commande est déjà réglée.',
		en_cours: 'Un paiement est en cours de traitement par votre banque : inutile de payer à nouveau.'
	};
	const c = $derived(data.commande);
</script>

<svelte:head><title>Commande du {formatDate(c.creeLe)} | ITPRO68</title></svelte:head>

<h1>Commande du {formatDate(c.creeLe)}</h1>
{#if form?.erreur}<p class="erreur" role="alert">{ERREURS[form.erreur]}</p>{/if}
<p class="statut" data-statut={c.statut}>État : <strong>{LIBELLES_STATUT[c.statut]}</strong></p>
{#if c.statut === 'en_attente_paiement'}
	<p role="status">Si vous venez de payer, la confirmation peut prendre quelques instants. <a href={`/compte/commandes/${c.id}`}>Actualiser</a></p>
{/if}
<ul>
	{#each c.lignes as ligne (ligne.id)}<li>{ligne.nom} — {formatEuros(ligne.prixCentimes)}</li>{/each}
	{#if c.commune}<li>Déplacement — {c.commune.nom} — {formatEuros(c.trajetCentimes)}</li>{/if}
</ul>
<p>Total : <strong>{formatEuros(c.totalCentimes)}</strong></p>
{#if c.statut === 'en_attente_paiement' || c.statut === 'echouee'}
	<form method="POST" action="?/payer"><button type="submit">Payer {formatEuros(c.totalCentimes)}</button></form>
{/if}
<p><a href="/compte">Retour à mon espace</a></p>
