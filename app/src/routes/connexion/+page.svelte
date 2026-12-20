<script lang="ts">
	import Champ from '#lib/composants/Champ.svelte';
	import { MESSAGES } from '#lib/messages.ts';
	let { form } = $props();
	const erreur = $derived(form?.erreur ? MESSAGES[form.erreur] : '');
</script>

<svelte:head><title>Connexion | ITPRO68</title></svelte:head>

<h1>Me connecter à mon espace client</h1>
<p><a href="https://espace.itpro68.com/connexion">Consulter mes interventions avec un code par e-mail</a></p>
<form method="POST">
	{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
	<Champ nom="email" libelle="Adresse e-mail" type="email" autocomplete="email" valeur={form?.email ?? ''} />
	<Champ nom="mot_de_passe" libelle="Mot de passe" type="password" autocomplete="current-password" />
	<button type="submit">Me connecter</button>
</form>
<p><a href="/mot-de-passe-oublie">Mot de passe oublié ?</a></p>
<p>Pas encore de compte ? <a href="/inscription">Créer mon espace client</a></p>
