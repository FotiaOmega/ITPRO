<script lang="ts">
	let { nom, libelle, type = 'text', autocomplete, aide = '', valeur = '', erreur = '' }: {
		nom: string; libelle: string; type?: string; autocomplete: import('svelte/elements').FullAutoFill; aide?: string; valeur?: string; erreur?: string;
	} = $props();
	const decrit = $derived([aide && `${nom}-aide`, erreur && `${nom}-erreur`].filter(Boolean).join(' ') || undefined);
</script>

<div class="champ">
	<label for={nom}>{libelle}</label>
	{#if aide}<p class="aide" id="{nom}-aide">{aide}</p>{/if}
	<input id={nom} name={nom} {type} {autocomplete} autocapitalize={type === 'email' ? 'none' : undefined} autocorrect={type === 'email' ? 'off' : undefined} value={valeur} required aria-invalid={erreur ? 'true' : undefined} aria-describedby={decrit} />
	{#if erreur}<p class="erreur" id="{nom}-erreur">{erreur}</p>{/if}
</div>
