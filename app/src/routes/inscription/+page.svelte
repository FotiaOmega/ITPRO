<script lang="ts">
	import Champ from '#lib/composants/Champ.svelte';
	import { MESSAGES } from '#lib/messages.ts';
	let { form } = $props();
	const erreur = $derived(form && 'erreur' in form ? MESSAGES[form.erreur ?? ''] : '');
</script>

<svelte:head><title>Créer mon espace client | ITPRO68</title></svelte:head>

<h1>Créer mon espace client</h1>
{#if form && 'envoye' in form}
	<p class="succes" role="status">C’est presque fini. Un e-mail vient d’être envoyé à <strong>{form.email}</strong> : ouvrez le lien qu’il contient pour activer votre espace. Pensez à regarder dans les indésirables.</p>
{:else}
	<form method="POST">
		{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
		<Champ nom="email" libelle="Adresse e-mail" type="email" autocomplete="email" valeur={form?.email ?? ''} />
		<Champ nom="mot_de_passe" libelle="Mot de passe" type="password" autocomplete="new-password" aide="Au moins 10 caractères. Une courte phrase facile à retenir convient très bien." />
		<Champ nom="confirmation" libelle="Mot de passe, une seconde fois" type="password" autocomplete="new-password" />
		<button type="submit">Créer mon espace</button>
	</form>
	<p>Déjà un compte ? <a href="/connexion">Me connecter</a></p>
{/if}
