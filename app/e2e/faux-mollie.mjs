// Faux Mollie pour les tests e2e : API v2 minimale, page de paiement, envoi du webhook comme Mollie
// (POST formulaire « id=tr_… », sans en-tête Origin).
import { createServer } from 'node:http';

const PORT = 4175;
const paiements = new Map();
let n = 0;

const lireCorps = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => (d += c)).on('end', () => ok(d)); });
const json = (res, statut, corps) => { res.writeHead(statut, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corps)); };
const vue = (p) => ({ id: p.id, status: p.status, amount: p.amount, amountRefunded: { currency: 'EUR', value: p.rembourse }, metadata: p.metadata, _links: { checkout: { href: `http://127.0.0.1:${PORT}/checkout/${p.id}` } } });
const notifier = (p) => fetch(p.webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `id=${p.id}` });

createServer(async (req, res) => {
	const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
	const [, a, b, id] = url.pathname.split('/');
	if (a === 'v2' && b === 'payments') {
		if (req.headers.authorization !== 'Bearer test_e2e') return json(res, 401, {});
		if (req.method === 'POST' && !id) {
			const demande = JSON.parse(await lireCorps(req));
			const p = { ...demande, id: `tr_e2e${++n}${Date.now()}`, status: 'open', rembourse: '0.00' };
			paiements.set(p.id, p);
			return json(res, 201, vue(p));
		}
		const p = paiements.get(id);
		return p ? json(res, 200, vue(p)) : json(res, 404, {});
	}
	if (a === 'checkout') {
		const p = paiements.get(b);
		if (!p) return json(res, 404, {});
		if (req.method === 'GET') {
			res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
			return res.end(`<!doctype html><html lang="fr"><title>Faux Mollie</title><h1>Payer ${p.amount.value} €</h1>
				<form method="POST"><button name="statut" value="paid">Payer</button><button name="statut" value="failed">Refuser</button></form></html>`);
		}
		p.status = new URLSearchParams(await lireCorps(req)).get('statut');
		await notifier(p);
		res.writeHead(303, { Location: p.redirectUrl });
		return res.end();
	}
	if (a === 'rembourser') {
		const p = paiements.get(b);
		p.rembourse = url.searchParams.get('montant');
		await notifier(p);
		return json(res, 200, {});
	}
	json(res, 404, {});
}).listen(PORT, '127.0.0.1');
