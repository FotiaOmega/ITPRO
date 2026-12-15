<script lang="ts">
	let { data } = $props();
</script>

<svelte:head><title>Mon espace client | ITPRO68</title></svelte:head>

<h1>Mon espace client</h1>
<p>Vous êtes connecté avec l’adresse <strong>{data.email}</strong>.</p>
<p>Vos rendez-vous, devis et factures apparaîtront ici.</p>
<form method="POST" action="/deconnexion"><button type="submit" class="secondaire">Me déconnecter</button></form>
