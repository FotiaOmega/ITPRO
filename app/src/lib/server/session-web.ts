import { redirect, type Cookies } from '@sveltejs/kit';
import { contexte, COOKIE_SESSION } from './contexte.ts';

export function poserCookieSession(cookies: Cookies, jeton: string, expire: Date) {
	cookies.set(COOKIE_SESSION, jeton, { path: '/', httpOnly: true, secure: contexte().securise, sameSite: 'lax', expires: expire });
}

export function effacerCookieSession(cookies: Cookies) {
	cookies.delete(COOKIE_SESSION, { path: '/', httpOnly: true, secure: contexte().securise, sameSite: 'lax' });
}

/** Exige un client connecté ; sinon renvoie vers la connexion puis revient ici. */
export function exigerConnexion(locals: App.Locals, url: URL) {
	if (!locals.utilisateur) redirect(303, `/connexion?suite=${encodeURIComponent(url.pathname)}`);
	return locals.utilisateur;
}

/** N'accepte qu'un chemin interne comme destination après connexion (pas de redirection ouverte). */
export function destinationSure(suite: string | null) {
	return suite && /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(suite) ? suite : '/compte';
}
