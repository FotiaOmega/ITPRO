<script lang="ts">
	import Champ from '#lib/composants/Champ.svelte';
	let { form } = $props();
</script>

<svelte:head><title>Mot de passe oublié | ITPRO68</title></svelte:head>

<h1>Mot de passe oublié</h1>
{#if form?.envoye}
	<p class="succes" role="status">Si un espace client existe avec cette adresse, un e-mail vient de partir avec un lien valable 1 heure.</p>
{:else}
	<form method="POST">
		<Champ nom="email" libelle="Adresse e-mail de votre espace client" type="email" autocomplete="email" />
		<button type="submit">Recevoir un lien</button>
	</form>
{/if}
<p><a href="/connexion">Retour à la connexion</a></p>
