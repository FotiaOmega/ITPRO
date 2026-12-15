// Point d'entrée de production : `node serveur.js` (après `npm run build`).
// Les webhooks Stripe arrivent en JSON signé : la protection CSRF de SvelteKit ne les vise pas, aucun
// traitement particulier n'est nécessaire ici (l'ancien contournement pour Mollie a été retiré, D-020).
import { createServer } from 'node:http';
import { handler } from './build/handler.js';

const serveur = createServer((req, res) => {
	handler(req, res, () => {
		res.statusCode = 404;
		res.end();
	});
});

const port = Number(process.env.PORT ?? 3000);
serveur.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(JSON.stringify({ niveau: 'info', message: `écoute sur le port ${port}` })));
