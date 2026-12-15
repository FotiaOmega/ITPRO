// Faux Stripe pour les tests e2e : sous-ensemble de l'API Checkout Sessions utilisé par le SDK, page de paiement
// hébergée, et webhooks JSON signés exactement comme Stripe (en-tête Stripe-Signature, HMAC-SHA256).
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = 4175;
const CLE = 'sk_test_e2e';
const SECRET = 'whsec_e2e';
const WEBHOOK = process.env.WEBHOOK_URL ?? 'http://127.0.0.1:4174/webhooks/stripe';
const sessions = new Map();
const parCle = new Map();
let n = 0;

const lireCorps = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => (d += c)).on('end', () => ok(d)); });
const json = (res, statut, corps) => { res.writeHead(statut, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(corps)); };

/** Session telle que la renvoie l'API, PaymentIntent et dernière charge développés. */
const vue = (s) => ({
	id: s.id, object: 'checkout.session', status: s.status, payment_status: s.payment_status, amount_total: s.amount_total, currency: 'eur',
	client_reference_id: s.client_reference_id, metadata: s.metadata, url: `http://127.0.0.1:${PORT}/pay/${s.id}`,
	payment_intent: s.pi && { id: s.pi, object: 'payment_intent', status: s.pi_status, latest_charge: { id: `ch_${s.id}`, object: 'charge', amount_refunded: s.rembourse, disputed: false } }
});

async function notifier(type, objet) {
	const corps = JSON.stringify({ id: `evt_e2e${++n}${Date.now()}`, object: 'event', type, data: { object: objet } });
	const t = Math.floor(Date.now() / 1000);
	const v1 = createHmac('sha256', SECRET).update(`${t}.${corps}`).digest('hex');
	return fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8', 'Stripe-Signature': `t=${t},v1=${v1}` }, body: corps });
}
const evenementSession = (type, s) => notifier(type, { id: s.id, object: 'checkout.session', payment_intent: s.pi ?? null, metadata: s.metadata });

createServer(async (req, res) => {
	const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
	const [, a, b, c, id] = url.pathname.split('/');
	if (a === 'v1' && b === 'checkout' && c === 'sessions') {
		if (req.headers.authorization !== `Bearer ${CLE}`) return json(res, 401, { error: { type: 'invalid_request_error', message: 'clé' } });
		if (req.method === 'POST' && !id) {
			const p = new URLSearchParams(await lireCorps(req));
			if ([...p.keys()].some((k) => k.startsWith('payment_method_types'))) return json(res, 400, { error: { type: 'invalid_request_error', message: 'payment_method_types interdit dans ce projet' } });
			const cle = req.headers['idempotency-key'];
			if (cle && parCle.has(cle)) return json(res, 200, vue(sessions.get(parCle.get(cle))));
			let total = 0;
			for (const [k, v] of p) if (/^line_items\[\d+\]\[price_data\]\[unit_amount\]$/.test(k)) total += Number(v);
			const s = {
				id: `cs_test_e2e${++n}${Date.now()}`, status: 'open', payment_status: 'unpaid', amount_total: total, rembourse: 0,
				client_reference_id: p.get('client_reference_id'), success_url: p.get('success_url'),
				metadata: { commandeId: p.get('metadata[commandeId]'), paiementId: p.get('metadata[paiementId]') }
			};
			sessions.set(s.id, s);
			if (cle) parCle.set(cle, s.id);
			return json(res, 200, vue(s));
		}
		const s = sessions.get(id);
		return s ? json(res, 200, vue(s)) : json(res, 404, { error: { type: 'invalid_request_error', message: 'introuvable' } });
	}
	if (a === 'pay') {
		const s = sessions.get(b);
		if (!s) return json(res, 404, {});
		if (req.method === 'GET') {
			res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
			return res.end(`<!doctype html><html lang="fr"><title>Faux Stripe</title><h1>Payer ${(s.amount_total / 100).toFixed(2)} €</h1>
				<form method="POST"><button name="issue" value="paye">Payer</button><button name="issue" value="refuse">Refuser</button></form></html>`);
		}
		const issue = new URLSearchParams(await lireCorps(req)).get('issue');
		s.status = 'complete';
		s.pi = `pi_${s.id}`;
		if (issue === 'paye') {
			Object.assign(s, { payment_status: 'paid', pi_status: 'succeeded' });
			await evenementSession('checkout.session.completed', s);
		} else {
			Object.assign(s, { payment_status: 'unpaid', pi_status: 'requires_payment_method' });
			await evenementSession('checkout.session.async_payment_failed', s);
		}
		res.writeHead(303, { Location: s.success_url });
		return res.end();
	}
	if (a === 'rembourser') {
		const s = sessions.get(b);
		s.rembourse = Number(url.searchParams.get('montant'));
		const r = await notifier('charge.refunded', { id: `ch_${s.id}`, object: 'charge', payment_intent: s.pi, amount_refunded: s.rembourse });
		return json(res, 200, { webhook: r.status });
	}
	if (a === 'sante') return json(res, 200, {});
	json(res, 404, {});
}).listen(PORT, '127.0.0.1');
