<script lang="ts">
	import '../app.css';
	let { children, data } = $props();
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>

<a class="evitement" href="#contenu">Aller au contenu</a>
<header>
	<a class="marque" href="https://itpro68.com/">ITPRO<span>68</span></a>
	<nav aria-label="Espace client">
		{#if data.connecte}
			<a href="/compte">Mon espace</a>
		{:else}
			<a href="/connexion">Connexion</a>
			<a href="/inscription">Créer mon espace</a>
		{/if}
	</nav>
</header>
<main id="contenu" tabindex="-1">
	{@render children()}
</main>
<footer>
	<p>ITPRO68 — Guillaume KIENLEN (EI) • <a href="tel:+33651514160">06 51 51 41 60</a> • <a href="https://itpro68.com/confidentialite.html">Confidentialité</a></p>
</footer>
