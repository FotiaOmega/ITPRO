import { hash, verify } from '@node-rs/argon2';
import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import type { Envoyer } from '../courriel.ts';
import { enTransaction } from '../db.ts';
import { creerLimiteCourriels } from './limite-courriels.ts';

export const DUREE_SESSION_JOURS = 30;
const VALIDITE_VERIFICATION_MS = 48 * 3600_000;
const VALIDITE_REINITIALISATION_MS = 3600_000;
const ECHECS_MAX = 5;
const FENETRE_ECHECS_MS = 15 * 60_000;
const LONGUEUR_MIN = 10;
const LONGUEUR_MAX = 128;

// Paramètres Argon2id recommandés par l'OWASP (19 Mio, 2 itérations, 1 fil).
const ARGON2 = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export type Utilisateur = { id: string; email: string; role: 'client' | 'admin' };

const nouveauJeton = () => {
	const jeton = randomBytes(32).toString('base64url');
	return { jeton, empreinte: empreinte(jeton) };
};
const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest();
const jetonValide = (jeton: string) => /^[A-Za-z0-9_-]{43}$/.test(jeton);
const normaliserEmail = (email: string) => email.trim().toLowerCase();
const emailValide = (email: string) => email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

function verifierMotDePasse(motDePasse: string, email: string) {
	if (motDePasse.length < LONGUEUR_MIN) return 'mot_de_passe_trop_court' as const;
	if (motDePasse.length > LONGUEUR_MAX) return 'mot_de_passe_trop_long' as const;
	if (motDePasse.trim().toLowerCase() === email) return 'mot_de_passe_faible' as const;
	return null;
}

type Dependances = { pool: pg.Pool; envoyer: Envoyer; origine: string; maintenant?: () => Date };

export function creerServiceComptes({ pool, envoyer, origine, maintenant = () => new Date() }: Dependances) {
	const echecs = new Map<string, number[]>();
	// Hachage factice : un compte inconnu coûte le même temps qu'un compte existant (pas de révélation par la durée).
	const hacheFactice = hash('mot de passe factice', ARGON2);

	// Plafond d'e-mails par adresse : un refus ne change jamais la réponse donnée au visiteur.
	const courriels = creerLimiteCourriels(() => maintenant().getTime());

	const recentsEchecs = (email: string) => (echecs.get(email) ?? []).filter((t) => t > maintenant().getTime() - FENETRE_ECHECS_MS);

	async function creerJetonEmail(client: Pick<pg.ClientBase, "query">, utilisateurId: string, usage: 'verification' | 'reinitialisation') {
		const { jeton, empreinte } = nouveauJeton();
		const validite = usage === 'verification' ? VALIDITE_VERIFICATION_MS : VALIDITE_REINITIALISATION_MS;
		await client.query('insert into jetons_email (empreinte, utilisateur_id, usage, expire_le) values ($1, $2, $3, $4)', [
			empreinte, utilisateurId, usage, new Date(maintenant().getTime() + validite)
		]);
		return `${origine}/${usage}/${jeton}`;
	}

	async function envoyerVerification(utilisateurId: string, email: string) {
		const lien = await creerJetonEmail(pool, utilisateurId, 'verification');
		await envoyer({
			a: email,
			sujet: 'Confirmez votre adresse e-mail — ITPRO68',
			texte: `Bonjour,\n\nPour activer votre espace client ITPRO68, ouvrez ce lien (valable 48 heures) :\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\nGuillaume Kienlen — ITPRO68 — 06 51 51 41 60`
		});
	}

	/** Consomme un jeton à usage unique ; renvoie l'utilisateur concerné ou null. */
	async function consommerJeton(client: pg.ClientBase, jeton: string, usage: 'verification' | 'reinitialisation') {
		if (!jetonValide(jeton)) return null;
		const { rows } = await client.query(
			'update jetons_email set utilise_le = $3 where empreinte = $1 and usage = $2 and utilise_le is null and expire_le > $3 returning utilisateur_id',
			[empreinte(jeton), usage, maintenant()]
		);
		return (rows[0]?.utilisateur_id as string | undefined) ?? null;
	}

	return {
		async inscrire(emailSaisi: string, motDePasse: string) {
			const email = normaliserEmail(emailSaisi);
			if (!emailValide(email)) return { ok: false, erreur: 'email_invalide' } as const;
			const faiblesse = verifierMotDePasse(motDePasse, email);
			if (faiblesse) return { ok: false, erreur: faiblesse } as const;
			const hache = await hash(motDePasse, ARGON2);
			const { rows } = await pool.query('insert into utilisateurs (email, mot_de_passe_hache) values ($1, $2) on conflict (email) do nothing returning id', [email, hache]);
			if (rows[0]) {
				// Compte tout juste créé : le lien part toujours (sans lui, le compte resterait inutilisable) et compte dans le plafond.
				courriels.permettre('inscription', email);
				await envoyerVerification(rows[0].id, email);
			} else if (courriels.permettre('inscription', email))
				await envoyer({
					a: email,
					sujet: 'Tentative d’inscription — ITPRO68',
					texte: `Bonjour,\n\nQuelqu'un (peut-être vous) a voulu créer un espace client avec cette adresse, mais vous avez déjà un compte.\nPour vous connecter : ${origine}/connexion\nMot de passe oublié : ${origine}/mot-de-passe-oublie\n\nGuillaume Kienlen — ITPRO68 — 06 51 51 41 60`
				});
			return { ok: true } as const;
		},

		async verifierEmail(jeton: string) {
			return enTransaction(pool, async (client) => {
				const id = await consommerJeton(client, jeton, 'verification');
				if (!id) return false;
				await client.query('update utilisateurs set email_verifie_le = coalesce(email_verifie_le, $2) where id = $1', [id, maintenant()]);
				return true;
			});
		},

		async connecter(emailSaisi: string, motDePasse: string) {
			const email = normaliserEmail(emailSaisi);
			if (recentsEchecs(email).length >= ECHECS_MAX) return { ok: false, erreur: 'trop_de_tentatives' } as const;
			const { rows } = await pool.query('select id, mot_de_passe_hache, email_verifie_le from utilisateurs where email = $1', [email]);
			const compte = rows[0];
			const correct = motDePasse.length <= LONGUEUR_MAX && (await verify(compte?.mot_de_passe_hache ?? (await hacheFactice), motDePasse)) && !!compte;
			if (!correct) {
				echecs.set(email, [...recentsEchecs(email), maintenant().getTime()]);
				return { ok: false, erreur: 'identifiants_invalides' } as const;
			}
			echecs.delete(email);
			if (!compte.email_verifie_le) {
				await envoyerVerification(compte.id, email);
				return { ok: false, erreur: 'email_non_verifie' } as const;
			}
			const { jeton, empreinte } = nouveauJeton();
			const expire = new Date(maintenant().getTime() + DUREE_SESSION_JOURS * 86_400_000);
			await pool.query('insert into sessions (empreinte, utilisateur_id, cree_le, expire_le) values ($1, $2, $3, $4)', [empreinte, compte.id, maintenant(), expire]);
			return { ok: true, jeton, expire } as const;
		},

		async lireSession(jeton: string): Promise<Utilisateur | null> {
			if (!jetonValide(jeton)) return null;
			const { rows } = await pool.query(
				'select u.id, u.email, u.role from sessions s join utilisateurs u on u.id = s.utilisateur_id where s.empreinte = $1 and s.expire_le > $2',
				[empreinte(jeton), maintenant()]
			);
			return (rows[0] as Utilisateur | undefined) ?? null;
		},

		async deconnecter(jeton: string) {
			if (jetonValide(jeton)) await pool.query('delete from sessions where empreinte = $1', [empreinte(jeton)]);
		},

		async demanderReinitialisation(emailSaisi: string) {
			const email = normaliserEmail(emailSaisi);
			const { rows } = await pool.query('select id from utilisateurs where email = $1', [email]);
			if (!rows[0] || !courriels.permettre('reinitialisation', email)) return;
			const lien = await creerJetonEmail(pool, rows[0].id, 'reinitialisation');
			await envoyer({
				a: email,
				sujet: 'Réinitialiser votre mot de passe — ITPRO68',
				texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${lien}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.\n\nGuillaume Kienlen — ITPRO68 — 06 51 51 41 60`
			});
		},

		async reinitialiser(jeton: string, motDePasse: string) {
			if (motDePasse.length < LONGUEUR_MIN) return { ok: false, erreur: 'mot_de_passe_trop_court' } as const;
			if (motDePasse.length > LONGUEUR_MAX) return { ok: false, erreur: 'mot_de_passe_trop_long' } as const;
			const hache = await hash(motDePasse, ARGON2);
			return enTransaction(pool, async (client) => {
				const id = await consommerJeton(client, jeton, 'reinitialisation');
				if (!id) return { ok: false, erreur: 'lien_invalide' } as const;
				// Le lien reçu par e-mail prouve aussi la possession de l'adresse.
				await client.query('update utilisateurs set mot_de_passe_hache = $2, email_verifie_le = coalesce(email_verifie_le, $3) where id = $1', [id, hache, maintenant()]);
				await client.query('delete from sessions where utilisateur_id = $1', [id]);
				await client.query("update jetons_email set utilise_le = $2 where utilisateur_id = $1 and usage = 'reinitialisation' and utilise_le is null", [id, maintenant()]);
				return { ok: true } as const;
			});
		}
	};
}

export type ServiceComptes = ReturnType<typeof creerServiceComptes>;
