<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>Erreur {page.status} | ITPRO68</title></svelte:head>

<main id="contenu">
	<h1>{page.status === 404 ? 'Page introuvable' : 'Une erreur est survenue'}</h1>
	<p>{page.status === 404 ? 'Cette page n’existe pas ou a été déplacée.' : page.error?.message}</p>
	{#if page.error?.requeteId}<p>Référence à communiquer : <code>{page.error.requeteId}</code></p>{/if}
	<p><a href="/">Retour à l’accueil de l’espace client</a></p>
</main>
