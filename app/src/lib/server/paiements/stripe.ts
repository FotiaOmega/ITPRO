/**
 * Accès à Stripe par le SDK officiel (D-020). Paiement sur la page hébergée Checkout : aucun numéro de carte
 * ne transite par ITPRO. Les moyens de paiement se règlent dans le tableau de bord Stripe
 * (on ne passe jamais payment_method_types). Clés lues dans l'environnement uniquement.
 */
import Stripe from 'stripe';
import catalogue from '../../../../../partage/catalogue.json' with { type: 'json' };

export const MENTION_TVA = catalogue.config.mentionTva;

/** État d'une session relu chez Stripe (jamais tiré du contenu d'un webhook). */
export type SessionDistante = {
	id: string;
	statut: 'open' | 'complete' | 'expired';
	paye: boolean;
	montantCentimes: number;
	devise: string;
	commandeId: string | null;
	paiementId: string | null;
	paymentIntentId: string | null;
	/** État du PaymentIntent : distingue un paiement différé en cours d'un paiement refusé. */
	etatPaymentIntent: string | null;
	remboursCentimes: number;
	litige: boolean;
};

/** Événement dont la signature a été vérifiée : seuls l'identifiant, le type et l'objet visé sont gardés. */
export type Evenement = { id: string; type: string; objet: { type: string; id: string; paymentIntentId: string | null; paiementId: string | null } };

export type DemandeSession = {
	paiementId: string;
	commandeId: string;
	email: string;
	lignes: { nom: string; prixCentimes: number }[];
	expireLe: Date;
	urlRetour: string;
};

export type Fournisseur = {
	creerSession(d: DemandeSession): Promise<{ id: string; url: string }>;
	lireSession(id: string): Promise<SessionDistante | null>;
	verifier(corps: string, signature: string | null): Evenement | null;
};

// Étiquette de suivi des sessions dans le tableau de bord (suffixe fixe de 8 lettres).
const IDENTIFIANT_INTEGRATION = 'itpro68-checkout-qvmrtkzw';
const id = (v: unknown) => (typeof v === 'string' ? v : v && typeof v === 'object' && 'id' in v ? String((v as { id: unknown }).id) : null);

/** Paramètres de création : identiques à chaque nouvel essai d'une même tentative (exigence de l'idempotence Stripe). */
export function parametresSession(d: DemandeSession): Stripe.Checkout.SessionCreateParams {
	const metadata = { commandeId: d.commandeId, paiementId: d.paiementId };
	return {
		mode: 'payment',
		client_reference_id: d.commandeId,
		customer_email: d.email,
		line_items: d.lignes.map((l) => ({ quantity: 1, price_data: { currency: 'eur', unit_amount: l.prixCentimes, product_data: { name: l.nom } } })),
		expires_at: Math.floor(d.expireLe.getTime() / 1000),
		success_url: d.urlRetour,
		cancel_url: d.urlRetour,
		locale: 'fr',
		billing_address_collection: 'required',
		metadata,
		payment_intent_data: { metadata, description: `ITPRO68 — commande ${d.commandeId.slice(0, 8)}` },
		// Facture Stripe émise au paiement : numérotation séquentielle du compte, correction par avoir uniquement.
		invoice_creation: { enabled: true, invoice_data: { footer: MENTION_TVA, metadata } },
		integration_identifier: IDENTIFIANT_INTEGRATION
	} as Stripe.Checkout.SessionCreateParams;
}

export function versSessionDistante(s: Stripe.Checkout.Session): SessionDistante {
	const pi = s.payment_intent && typeof s.payment_intent === 'object' ? s.payment_intent : null;
	const charge = pi?.latest_charge && typeof pi.latest_charge === 'object' ? pi.latest_charge : null;
	return {
		id: s.id,
		statut: (s.status ?? 'open') as SessionDistante['statut'],
		paye: s.payment_status === 'paid',
		montantCentimes: s.amount_total ?? -1,
		devise: s.currency ?? '',
		commandeId: s.client_reference_id ?? null,
		paiementId: s.metadata?.paiementId ?? null,
		paymentIntentId: id(s.payment_intent),
		etatPaymentIntent: pi?.status ?? null,
		remboursCentimes: charge?.amount_refunded ?? 0,
		litige: charge?.disputed ?? false
	};
}

export function creerStripe(cle: string, secretWebhook: string, urlApi?: string): Fournisseur {
	const hote = urlApi ? new URL(urlApi) : null;
	const stripe = new Stripe(cle, {
		maxNetworkRetries: 2,
		timeout: 10_000,
		...(hote && { host: hote.hostname, port: Number(hote.port), protocol: hote.protocol.replace(':', '') as 'http' | 'https' })
	});

	return {
		async creerSession(d) {
			const s = await stripe.checkout.sessions.create(parametresSession(d), { idempotencyKey: `paiement-${d.paiementId}` });
			if (!s.url) throw new Error('Stripe : session sans adresse de paiement');
			return { id: s.id, url: s.url };
		},
		async lireSession(sessionId) {
			try {
				return versSessionDistante(await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent.latest_charge'] }));
			} catch (e) {
				if (e instanceof Stripe.errors.StripeInvalidRequestError && e.statusCode === 404) return null;
				throw e;
			}
		},
		verifier(corps, signature) {
			if (!signature) return null;
			let e: Stripe.Event;
			try {
				e = stripe.webhooks.constructEvent(corps, signature, secretWebhook);
			} catch {
				return null;
			}
			const o = e.data.object as unknown as Record<string, unknown>;
			const metadata = (o.metadata ?? {}) as Record<string, string>;
			return { id: e.id, type: e.type, objet: { type: String(o.object), id: String(o.id), paymentIntentId: id(o.payment_intent), paiementId: metadata.paiementId ?? null } };
		}
	};
}
