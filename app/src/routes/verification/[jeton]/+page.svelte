<script lang="ts">
	import { MESSAGES } from '#lib/messages.ts';
	let { form } = $props();
</script>

<svelte:head><title>Confirmer mon adresse | ITPRO68</title><meta name="referrer" content="same-origin" /></svelte:head>

<h1>Confirmer mon adresse e-mail</h1>
{#if form?.verifie}
	<p class="succes" role="status">Merci, votre adresse est confirmée.</p>
	<p><a href="/connexion">Me connecter</a></p>
{:else if form}
	<p class="erreur" role="alert">{MESSAGES.lien_invalide}</p>
	<p><a href="/connexion">Me connecter pour recevoir un nouveau lien</a></p>
{:else}
	<form method="POST"><button type="submit">Confirmer mon adresse</button></form>
{/if}
