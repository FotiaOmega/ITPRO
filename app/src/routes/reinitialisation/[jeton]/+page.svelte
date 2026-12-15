<script lang="ts">
	import Champ from '#lib/composants/Champ.svelte';
	import { MESSAGES } from '#lib/messages.ts';
	let { form } = $props();
	const erreur = $derived(form && 'erreur' in form ? MESSAGES[form.erreur ?? ''] : '');
</script>

<svelte:head><title>Nouveau mot de passe | ITPRO68</title><meta name="referrer" content="same-origin" /></svelte:head>

<h1>Choisir un nouveau mot de passe</h1>
{#if form && 'change' in form}
	<p class="succes" role="status">Votre mot de passe est changé. Par sécurité, vos autres connexions ont été fermées.</p>
	<p><a href="/connexion">Me connecter</a></p>
{:else}
	<form method="POST">
		{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
		<Champ nom="mot_de_passe" libelle="Nouveau mot de passe" type="password" autocomplete="new-password" aide="Au moins 10 caractères." />
		<Champ nom="confirmation" libelle="Nouveau mot de passe, une seconde fois" type="password" autocomplete="new-password" />
		<button type="submit">Enregistrer</button>
	</form>
{/if}
