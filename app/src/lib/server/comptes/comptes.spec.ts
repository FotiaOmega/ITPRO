import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { baseVierge } from '../tests/base-de-test.ts';
import { creerServiceComptes, DUREE_SESSION_JOURS } from './comptes.ts';
import type { Courriel } from '../courriel.ts';

let pool: pg.Pool;
let envoyes: Courriel[];
let maintenant: Date;
let comptes: ReturnType<typeof creerServiceComptes>;

beforeEach(async () => {
	pool ??= await baseVierge();
	await pool.query('TRUNCATE utilisateurs CASCADE');
	envoyes = [];
	maintenant = new Date('2026-12-15T10:00:00Z');
	comptes = creerServiceComptes({ pool, envoyer: async (c) => void envoyes.push(c), origine: 'https://espace.itpro68.com', maintenant: () => maintenant });
});
afterAll(() => pool?.end());

const lienDans = (c: Courriel) => c.texte.match(/https:\/\/espace\.itpro68\.com\/\S+/)![0];
const jetonDe = (c: Courriel) => lienDans(c).split('/').pop()!;
const MDP = 'cheval agrafe batterie';

describe('inscription', () => {
	it('crée un compte non vérifié avec un hachage Argon2id et envoie un lien de vérification', async () => {
		expect(await comptes.inscrire('Jean@Exemple.fr', MDP)).toEqual({ ok: true });
		const { rows } = await pool.query('select email, mot_de_passe_hache, email_verifie_le from utilisateurs');
		expect(rows[0].email).toBe('jean@exemple.fr');
		expect(rows[0].mot_de_passe_hache).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
		expect(rows[0].email_verifie_le).toBeNull();
		expect(envoyes).toHaveLength(1);
		expect(lienDans(envoyes[0])).toMatch(/\/verification\/[A-Za-z0-9_-]{43}$/);
	});
	it('refuse un mot de passe trop court ou égal à l’adresse', async () => {
		expect(await comptes.inscrire('a@b.fr', 'court')).toEqual({ ok: false, erreur: 'mot_de_passe_trop_court' });
		expect(await comptes.inscrire('abcdefghij@b.fr', 'abcdefghij@b.fr')).toEqual({ ok: false, erreur: 'mot_de_passe_faible' });
	});
	it('inscriptions répétées sur une adresse connue : un seul avertissement par minute, cinq e-mails par heure, même réponse', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		expect(await comptes.inscrire('jean@exemple.fr', MDP)).toEqual({ ok: true });
		expect(envoyes).toHaveLength(1);
		for (let i = 0; i < 6; i++) {
			maintenant = new Date(maintenant.getTime() + 61_000);
			expect(await comptes.inscrire(' Jean@Exemple.fr', MDP)).toEqual({ ok: true });
		}
		expect(envoyes).toHaveLength(5);
	});
	it('refuse une adresse invalide', async () => {
		expect(await comptes.inscrire('pas-une-adresse', MDP)).toEqual({ ok: false, erreur: 'email_invalide' });
	});
	it('adresse déjà inscrite : même réponse (pas de révélation), e-mail d’avertissement au titulaire', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		maintenant = new Date(maintenant.getTime() + 61_000);
		expect(await comptes.inscrire('JEAN@exemple.fr', 'autre mot de passe long')).toEqual({ ok: true });
		expect(envoyes[1].a).toBe('jean@exemple.fr');
		expect(envoyes[1].texte).toContain('déjà un compte');
		expect((await pool.query('select count(*)::int n from utilisateurs')).rows[0].n).toBe(1);
	});
});

describe('vérification de l’adresse', () => {
	it('le lien vérifie l’adresse une seule fois', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		const jeton = jetonDe(envoyes[0]);
		expect(await comptes.verifierEmail(jeton)).toBe(true);
		expect(await comptes.verifierEmail(jeton)).toBe(false);
		expect((await pool.query('select email_verifie_le from utilisateurs')).rows[0].email_verifie_le).not.toBeNull();
	});
	it('un lien expiré (48 h) ou inventé est refusé', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		maintenant = new Date(maintenant.getTime() + 49 * 3600_000);
		expect(await comptes.verifierEmail(jetonDe(envoyes[0]))).toBe(false);
		expect(await comptes.verifierEmail('x'.repeat(43))).toBe(false);
	});
});

describe('connexion et sessions', () => {
	const inscritVerifie = async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		await comptes.verifierEmail(jetonDe(envoyes[0]));
	};
	it('ouvre une session dont seule l’empreinte est stockée', async () => {
		await inscritVerifie();
		const r = await comptes.connecter('jean@exemple.fr', MDP);
		if (!r.ok) throw new Error('connexion refusée');
		expect(r.jeton).toMatch(/^[A-Za-z0-9_-]{43}$/);
		const { rows } = await pool.query('select empreinte from sessions');
		expect(rows).toHaveLength(1);
		expect(rows[0].empreinte.toString('base64url')).not.toBe(r.jeton);
		expect(await comptes.lireSession(r.jeton)).toMatchObject({ email: 'jean@exemple.fr', role: 'client' });
	});
	it('mauvais mot de passe ou compte inconnu : même erreur générique', async () => {
		await inscritVerifie();
		expect(await comptes.connecter('jean@exemple.fr', 'mauvais mot de passe')).toEqual({ ok: false, erreur: 'identifiants_invalides' });
		expect(await comptes.connecter('inconnu@exemple.fr', MDP)).toEqual({ ok: false, erreur: 'identifiants_invalides' });
	});
	it('adresse non vérifiée : connexion refusée et nouveau lien envoyé', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		expect(await comptes.connecter('jean@exemple.fr', MDP)).toEqual({ ok: false, erreur: 'email_non_verifie' });
		expect(envoyes).toHaveLength(2);
	});
	it('bloque un compte après 5 échecs en 15 minutes, même avec le bon mot de passe', async () => {
		await inscritVerifie();
		for (let i = 0; i < 5; i++) await comptes.connecter('jean@exemple.fr', 'mauvais mot de passe');
		expect(await comptes.connecter('jean@exemple.fr', MDP)).toEqual({ ok: false, erreur: 'trop_de_tentatives' });
		maintenant = new Date(maintenant.getTime() + 16 * 60_000);
		expect((await comptes.connecter('jean@exemple.fr', MDP)).ok).toBe(true);
	});
	it('la session expire après la durée prévue', async () => {
		await inscritVerifie();
		const r = await comptes.connecter('jean@exemple.fr', MDP);
		if (!r.ok) throw new Error();
		maintenant = new Date(maintenant.getTime() + (DUREE_SESSION_JOURS * 24 + 1) * 3600_000);
		expect(await comptes.lireSession(r.jeton)).toBeNull();
	});
	it('la déconnexion supprime la session', async () => {
		await inscritVerifie();
		const r = await comptes.connecter('jean@exemple.fr', MDP);
		if (!r.ok) throw new Error();
		await comptes.deconnecter(r.jeton);
		expect(await comptes.lireSession(r.jeton)).toBeNull();
	});
	it('un jeton mal formé ne déclenche aucune requête en erreur', async () => {
		expect(await comptes.lireSession('')).toBeNull();
		expect(await comptes.lireSession('é'.repeat(500))).toBeNull();
	});
});

describe('mot de passe oublié', () => {
	it('réinitialise avec un lien à usage unique et ferme toutes les sessions existantes', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		await comptes.verifierEmail(jetonDe(envoyes[0]));
		const s = await comptes.connecter('jean@exemple.fr', MDP);
		if (!s.ok) throw new Error();
		await comptes.demanderReinitialisation('jean@exemple.fr');
		const jeton = jetonDe(envoyes.at(-1)!);
		expect(lienDans(envoyes.at(-1)!)).toContain('/reinitialisation/');
		expect(await comptes.reinitialiser(jeton, 'nouveau mot de passe long')).toEqual({ ok: true });
		expect(await comptes.reinitialiser(jeton, 'encore un autre mot de passe')).toEqual({ ok: false, erreur: 'lien_invalide' });
		expect(await comptes.lireSession(s.jeton)).toBeNull();
		expect((await comptes.connecter('jean@exemple.fr', 'nouveau mot de passe long')).ok).toBe(true);
	});
	it('demandes répétées : un lien par minute et cinq par heure pour une même adresse, sans réponse différente', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		envoyes = [];
		expect(await comptes.demanderReinitialisation('jean@exemple.fr')).toBeUndefined();
		expect(await comptes.demanderReinitialisation(' JEAN@exemple.fr ')).toBeUndefined();
		expect(envoyes).toHaveLength(1);
		for (let i = 0; i < 6; i++) {
			maintenant = new Date(maintenant.getTime() + 61_000);
			expect(await comptes.demanderReinitialisation('jean@exemple.fr')).toBeUndefined();
		}
		expect(envoyes).toHaveLength(5);
		expect((await pool.query("select count(*)::int n from jetons_email where usage = 'reinitialisation'")).rows[0].n).toBe(5);
		maintenant = new Date(maintenant.getTime() + 3_600_000);
		await comptes.demanderReinitialisation('jean@exemple.fr');
		expect(envoyes).toHaveLength(6);
	});
	it('adresse inconnue : aucune erreur visible, aucun e-mail', async () => {
		await comptes.demanderReinitialisation('inconnu@exemple.fr');
		expect(envoyes).toHaveLength(0);
	});
	it('le lien de réinitialisation expire après 1 heure', async () => {
		await comptes.inscrire('jean@exemple.fr', MDP);
		await comptes.demanderReinitialisation('jean@exemple.fr');
		maintenant = new Date(maintenant.getTime() + 61 * 60_000);
		expect(await comptes.reinitialiser(jetonDe(envoyes.at(-1)!), 'nouveau mot de passe long')).toEqual({ ok: false, erreur: 'lien_invalide' });
	});
});
