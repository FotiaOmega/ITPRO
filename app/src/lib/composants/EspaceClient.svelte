<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Champ from './Champ.svelte';
	import { formatEuros, formatDate, formatJour } from '../format.ts';
	import { config } from '../../../../partage/catalogue.json';

	const statuts = { plan: 'Planifiée', actif: 'En cours', fini: 'Terminée', devis: 'Devis', annule: 'Annulée' };
	type Visite = { date: string; time: string; remote: boolean; state: keyof typeof statuts; amount: number; label: string; paid: boolean };
	type Session = { visits: Visite[]; updated: number; remaining: number };
	type AntiRobot = { jeton: (form: HTMLFormElement) => Promise<string>; reinitialiser: (form: HTMLFormElement) => void };
	let etape = $state<'chargement'|'email'|'code'|'compte'|'indisponible'>('chargement');
	let email = $state(''), erreur = $state(''), attente = $state(false), terminee = $state(false);
	let session = $state<Session | null>(null);
	let minuterie: ReturnType<typeof setTimeout>;
	let generation = 0;
	const miseAJour = $derived(new Date(session?.updated || NaN));
	const groupes = $derived([
		{ nom: 'Mes rendez-vous', items: session?.visits.filter(v => v.state === 'plan' || v.state === 'actif').reverse() },
		{ nom: 'Mes devis', items: session?.visits.filter(v => v.state === 'devis') },
		{ nom: 'Mes interventions passées', items: session?.visits.filter(v => v.state === 'fini' || v.state === 'annule') }
	]);

	function api(route: string, data?: object) {
		return fetch('/api/espace/' + route, {
			method: data ? 'POST' : 'GET', cache: 'no-store', credentials: 'same-origin', mode: 'same-origin',
			redirect: 'error', signal: AbortSignal.timeout(15000),
			headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined
		});
	}
	function fermer(expiree = false) {
		++generation;
		clearTimeout(minuterie);
		session = null;
		etape = 'email';
		email = '';
		erreur = '';
		terminee = expiree;
		history.replaceState(null, '', '/connexion');
		// Le message est en haut de la page : le client pouvait lire le bas de son dossier.
		if (expiree) scrollTo(0, 0);
	}
	async function attendreCode() {
		etape = 'code';
		terminee = false;
		await tick();
		document.getElementById('code')?.focus();
	}
	async function lire() {
		const tour = ++generation;
		try {
			const r = await api('session');
			const dossier: Session & { code?: boolean } = await r.json();
			if (tour !== generation) return;
			if (r.status === 401) {
				// L'adresse /compte indique un dossier ouvert auparavant dans cet onglet, même si Safari vient de le recharger.
				fermer(location.pathname === '/compte');
				if (dossier.code) await attendreCode();
				return;
			}
			if (!r.ok) throw Error();
			session = dossier;
			etape = 'compte';
			erreur = '';
			history.replaceState(null, '', '/compte');
			clearTimeout(minuterie);
			// Durée comptée par le serveur : l'horloge de l'appareil peut être fausse. Sans elle, la relecture de chaque minute suffit.
			if (dossier.remaining > 0) minuterie = setTimeout(() => fermer(true), dossier.remaining);
		} catch {
			if (tour === generation) { session = null; etape = 'indisponible'; }
		}
	}
	async function envoyer(e: SubmitEvent & {currentTarget: HTMLFormElement}) {
		e.preventDefault();
		if (attente) return;
		const form = e.currentTarget;
		const data = new FormData(form);
		attente = true;
		erreur = '';
		try {
			if (etape === 'email') {
				email = String(data.get('email')).trim();
				const robot = (window as Window & { ITPRO68_ANTIROBOT?: AntiRobot }).ITPRO68_ANTIROBOT;
				const token = await robot?.jeton(form);
				if (!token) { erreur = 'La vérification anti-robot a échoué. Réessayez dans quelques instants ou appelez Guillaume.'; return; }
				const r = await api('code', { email, token });
				robot?.reinitialiser(form);
				if (r.status === 429) { erreur = 'Trop de demandes. Patientez 15 minutes avant de réessayer.'; return; }
				if (r.status === 400) { erreur = 'Vérifiez votre adresse e-mail.'; return; }
				if (r.status === 403) { erreur = 'La vérification a expiré. Réessayez.'; return; }
				if (!r.ok) throw Error();
				await attendreCode();
			} else {
				const r = await api('verifier', { code: String(data.get('code')).trim() });
				if (r.status === 401) { erreur = 'Code incorrect ou expiré. Vérifiez le dernier code reçu ou demandez-en un nouveau.'; return; }
				if (!r.ok) throw Error();
				form.reset();
				await lire();
				await tick();
				document.getElementById('contenu')?.focus();
			}
		} catch { erreur = 'Connexion indisponible. Réessayez dans quelques instants ou appelez Guillaume.'; }
		finally { attente = false; }
	}
	async function quitter() {
		attente = true;
		++generation;
		try {
			if (!(await api('quitter', {})).ok) throw Error();
			fermer();
		} catch { erreur = 'Déconnexion non confirmée. Réessayez avant de quitter cet appareil.'; }
		finally { attente = false; }
	}
	onMount(() => {
		// Au rechargement, Safari remettrait l'ancienne position après coup et cacherait le message de fin de session.
		history.scrollRestoration = 'manual';
		void lire();
		function couvrir() {
			if (etape === 'compte') { ++generation; clearTimeout(minuterie); session = null; etape = 'chargement'; }
		}
		function retour() { if (etape === 'chargement' && !document.hidden) void lire(); }
		function visibilite() { if (document.hidden) couvrir(); else retour(); }
		window.addEventListener('pagehide', couvrir);
		window.addEventListener('pageshow', retour);
		document.addEventListener('visibilitychange', visibilite);
		const intervalle = setInterval(() => { if (!document.hidden && etape === 'compte' && !attente) void lire(); }, 60000);
		return () => {
			clearInterval(intervalle);
			clearTimeout(minuterie);
			document.removeEventListener('visibilitychange', visibilite);
			window.removeEventListener('pagehide', couvrir);
			window.removeEventListener('pageshow', retour);
		};
	});
</script>

<a class="evitement" href="#contenu">Aller au contenu</a>
<header>
	<a class="marque" href="https://itpro68.com/"><img src="/favicon.svg" alt="" width="34" height="34"/> ITPRO<span>68</span></a>
	{#if etape === 'compte' || etape === 'indisponible'}
		<button class="secondaire" onclick={quitter} disabled={attente}>Me déconnecter</button>
	{:else}
		<a href="https://itpro68.com/">Retour au site</a>
	{/if}
</header>
<main id="contenu" tabindex="-1">
	{#if etape === 'compte' && session}
		<h1>Mon espace client</h1>
		{#if !Number.isNaN(miseAJour.getTime())}<p class="aide">Mis à jour le {formatDate(miseAJour)}</p>{/if}
		{#if !session.visits.length}
			<p>Aucune intervention pour le moment.</p>
			<a href="https://itpro68.com/#simulateur">Estimer une prestation</a>
		{/if}
		{#each groupes as groupe}
			{#if groupe.items?.length}
				<section>
					<h2>{groupe.nom}</h2>
					{#each groupe.items as v}
						{@const jour = formatJour(v.date)}
						<article>
							<div><h3>{v.label}</h3>
								<p>{jour || 'Date à préciser'}{jour && v.time && v.state !== 'devis' ? ' à ' + v.time : ''} · {v.remote ? 'À distance' : 'Sur place'}</p>
								<p class="statut">{statuts[v.state]}{v.paid ? ' · Réglée' : v.state === 'fini' && v.amount ? ' · À régler' : ''}</p>
							</div>
							{#if v.state !== 'annule'}<strong>{v.amount || v.state !== 'devis' ? formatEuros(v.amount) : 'À préciser'}</strong>{/if}
						</article>
					{/each}
				</section>
			{/if}
		{/each}
		<p class="aide">Heures de Paris. Votre session se ferme automatiquement au bout de 30 minutes.</p>
	{:else if etape === 'indisponible'}
		<h1>Connexion indisponible</h1>
		<p>Impossible de vérifier votre session pour le moment.</p><button onclick={lire}>Réessayer</button>
	{:else if etape === 'chargement'}
		<p role="status">Vérification de votre session…</p>
	{:else}
		<section class="connexion">
			{#if etape === 'email'}
				<h1>Mon espace client</h1>
				{#if terminee}
					<p role="alert"><strong>Votre session est terminée.</strong> Par sécurité, elle se ferme au bout de 30 minutes. Demandez un nouveau code pour retrouver votre dossier.</p>
				{:else}
					<p>Retrouvez vos rendez-vous, vos devis et le suivi de vos règlements.</p>
				{/if}
				<form method="post" name="espace" onsubmit={envoyer}>
					<Champ nom="email" type="email" autocomplete="email" libelle="Adresse e-mail" aide="Utilisez l’adresse indiquée à Guillaume." valeur={email} />
					<button type="submit" disabled={attente}>{attente ? 'Vérification…' : 'Recevoir mon code'}</button>
				</form>
				<p class="aide">Votre adresse sert uniquement à vous envoyer un code et à retrouver votre dossier. <a href="https://itpro68.com/confidentialite">Données personnelles et vos droits</a>.</p>
				<p class="aide">Première connexion ? Demandez à Guillaume d’activer l’accès sur votre fiche client.</p>
			{:else}
				<h1>Vérifiez votre messagerie</h1>
				<p>Si l’accès est actif pour {#if email}<strong>{email}</strong>{:else}l’adresse saisie{/if}, vous recevrez un code valable 10 minutes. Saisissez-le sur cette page.</p>
				<form method="post" onsubmit={envoyer}>
					<div class="champ">
						<label for="code">Code à 8 chiffres</label>
						<input autocomplete="one-time-code" inputmode="numeric" name="code" id="code" pattern={'[0-9]{8}'} maxlength="8" required />
					</div>
					<button type="submit" disabled={attente}>{attente ? 'Connexion…' : 'Me connecter'}</button>
				</form>
				<p class="aide">Vérifiez vos courriers indésirables. Attendez une minute avant de demander un autre code.</p>
				<button class="secondaire" disabled={attente} onclick={() => { etape = 'email'; erreur = ''; }}>Changer d’adresse ou redemander un code</button>
			{/if}
		</section>
	{/if}
	{#if erreur}<p class="erreur" role="alert">{erreur}</p>{/if}
</main>
<footer>
	<p>Besoin d’aide ? Appelez Guillaume au <a href="tel:+33651514160">06 51 51 41 60</a>.</p>
	<p>{config.brand} — {config.owner} (EI), SIRET {config.siret}. Hébergement&nbsp;: {config.hebergeur}.</p>
	<a href="https://itpro68.com/conditions#mentions-legales">Mentions légales</a>
	<a href="https://itpro68.com/conditions">Conditions</a>
	<a href="https://itpro68.com/confidentialite">Confidentialité</a>
</footer>

<style>
	:global(#espace) { display: flex; flex-direction: column; min-height: 100svh; overflow-wrap: anywhere; }
	header { gap: .75rem; }
	.marque { display: flex; align-items: center; }
	.marque img { margin-right: .55rem; }
	main { width: 100%; flex: 1; }
	.connexion { margin: clamp(.5rem,5vh,4rem) auto 1.5rem; max-width: 29rem; padding: clamp(1.1rem,4vw,2rem); background: var(--surface); border: 1px solid var(--bord); border-radius: 1.25rem; }
	h1 { font-size: clamp(1.55rem,4vw,2rem); letter-spacing: -.025em; }
	h2 { font-size: 1.25rem; margin-top: 2rem; }
	h3 { font-size: 1rem; margin: 0; }
	button { width: 100%; }
	header button { width: auto; font-size: .92rem; padding: .5rem .75rem; }
	button:disabled { opacity: .7; cursor: wait; }
	#code { font-size: 1.3rem; letter-spacing: .16em; font-variant-numeric: tabular-nums; }
	.connexion .secondaire { margin-top: 1rem; font-size: .92rem; }
	article { border-top: 1px solid var(--bord); display: flex; flex-wrap: wrap; gap: .6rem; justify-content: space-between; padding: 1rem 0; }
	article p,footer p { margin: .25rem 0; color: var(--texte-2); }
	article .statut { color: var(--vert); }
	@media(max-width: 32rem) { main { padding-inline: .85rem; } .connexion { margin-top: 0; } }
</style>
