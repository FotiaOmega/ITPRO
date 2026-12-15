// Point d'entrée de production : `node serveur.js` (après `npm run build`).
// Rôle unique : le webhook Mollie arrive en formulaire sans en-tête Origin, ce que la protection CSRF de
// SvelteKit refuse à juste titre. Pour ce seul chemin, on marque la requête d'un type de contenu dédié.
// La route ne fait aucune confiance au contenu : elle relit le paiement chez Mollie avec la clé secrète.
import { createServer } from 'node:http';
import { handler } from './build/handler.js';

const CHEMIN_WEBHOOK = '/webhooks/mollie';

const serveur = createServer((req, res) => {
	if (req.method === 'POST' && req.url === CHEMIN_WEBHOOK) req.headers['content-type'] = 'application/x-itpro-webhook-mollie';
	handler(req, res, () => {
		res.statusCode = 404;
		res.end();
	});
});

const port = Number(process.env.PORT ?? 3000);
serveur.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(JSON.stringify({ niveau: 'info', message: `écoute sur le port ${port}` })));
