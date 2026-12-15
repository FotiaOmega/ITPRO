import { json } from '@sveltejs/kit';

/** Sonde de disponibilité pour l'hébergeur. Ne révèle aucune information interne. */
export const GET = () => json({ etat: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
