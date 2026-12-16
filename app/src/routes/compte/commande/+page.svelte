<script lang="ts">
	import { formatEuros } from '#lib/format.ts';
	let { data, form } = $props();
	const ERREURS: Record<string, string> = {
		selection_invalide: 'Aucune prestation sélectionnée. Faites votre choix dans le simulateur du site.',
		pack_inconnu: 'Une prestation demandée n’existe plus. Refaites votre choix dans le simulateur.',
		packs_incompatibles: 'Ces prestations ne peuvent pas être cumulées.',
		commune_requise: 'Indiquez votre commune dans le simulateur.',
		commune_inconnue: 'Votre commune n’est pas dans notre zone. Appelez Guillaume pour un devis.',
		sur_devis: 'Cette prestation se règle après un devis personnalisé : appelez Guillaume.'
	};
</script>

<svelte:head><title>Ma commande | ITPRO68</title></svelte:head>

<h1>Ma commande</h1>
{#if form?.erreur}<p class="erreur" role="alert">{ERREURS[form.erreur]}</p>{/if}
{#if !data.devis.ok}
	<p class="erreur" role="alert">{ERREURS[data.devis.erreur]}</p>
	<p><a href="https://itpro68.com/#simulateur">Retour au simulateur</a> ou appelez le <a href="tel:+33651514160">06 51 51 41 60</a>.</p>
{:else}
	<table>
		<caption>Détail calculé par ITPRO68</caption>
		<thead><tr><th scope="col">Prestation</th><th scope="col">Prix</th></tr></thead>
		<tbody>
			{#each data.devis.lignes as ligne (ligne.id)}
				<tr><td>{ligne.nom}</td><td>{ligne.prixCentimes === null ? 'Sur devis' : formatEuros(ligne.prixCentimes)}</td></tr>
			{/each}
			{#if data.devis.commune}
				<tr><td>Déplacement — {data.devis.commune.nom} ({data.devis.commune.cp})</td><td>{formatEuros(data.devis.trajetCentimes)}</td></tr>
			{/if}
		</tbody>
		<tfoot><tr><th scope="row">Total TTC (TVA non applicable, art. 293 B du CGI)</th><td>{data.devis.totalCentimes === null ? 'Sur devis' : formatEuros(data.devis.totalCentimes)}</td></tr></tfoot>
	</table>
	{#if data.devis.totalCentimes !== null}
		<p>Le paiement se fait sur la page sécurisée de notre prestataire Stripe. Vos coordonnées bancaires ne nous sont jamais transmises.</p>
		<form method="POST"><input type="hidden" name="cle" value={data.cle} /><button type="submit">Payer {formatEuros(data.devis.totalCentimes)}</button></form>
	{:else}
		<p>{ERREURS.sur_devis}</p>
	{/if}
{/if}
