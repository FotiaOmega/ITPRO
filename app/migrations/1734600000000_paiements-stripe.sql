-- Up Migration
-- D-020 : Stripe remplace Mollie. Aucune donnée de production n'existe encore dans les tables Mollie.
DROP TABLE evenements_paiement;
DROP TABLE paiements;

-- Clé fournie par le formulaire : renvoyer deux fois la même commande ne crée qu'une commande.
ALTER TABLE commandes ADD COLUMN cle_client uuid;
CREATE UNIQUE INDEX commandes_cle_client ON commandes (utilisateur_id, cle_client) WHERE cle_client IS NOT NULL;

-- Tentative de paiement (session Stripe Checkout). La ligne est écrite AVANT l'appel à Stripe :
-- son identifiant sert de clé d'idempotence, et expire_le est renvoyé à l'identique à chaque nouvel essai.
CREATE TABLE paiements_stripe (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	commande_id uuid NOT NULL REFERENCES commandes (id) ON DELETE RESTRICT,
	session_id text UNIQUE CHECK (session_id ~ '^cs_[A-Za-z0-9_]+$'),
	payment_intent_id text UNIQUE CHECK (payment_intent_id ~ '^pi_[A-Za-z0-9_]+$'),
	url_paiement text,
	statut text NOT NULL DEFAULT 'creation'
		CHECK (statut IN ('creation', 'open', 'processing', 'paid', 'failed', 'expired')),
	montant_centimes integer NOT NULL CHECK (montant_centimes > 0),
	rembourse_centimes integer NOT NULL DEFAULT 0 CHECK (rembourse_centimes >= 0),
	litige boolean NOT NULL DEFAULT false,
	expire_le timestamptz NOT NULL,
	cree_le timestamptz NOT NULL DEFAULT now(),
	maj_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX paiements_stripe_commande ON paiements_stripe (commande_id, cree_le DESC);

-- Idempotence des webhooks : un événement Stripe (evt_…) n'est appliqué qu'une fois.
CREATE TABLE evenements_stripe (
	id text PRIMARY KEY CHECK (id ~ '^evt_[A-Za-z0-9_]+$'),
	type text NOT NULL,
	recu_le timestamptz NOT NULL DEFAULT now()
);

-- Down Migration
DROP TABLE evenements_stripe;
DROP TABLE paiements_stripe;
DROP INDEX commandes_cle_client;
ALTER TABLE commandes DROP COLUMN cle_client;

CREATE TABLE paiements (
	id text PRIMARY KEY CHECK (id ~ '^tr_[A-Za-z0-9]+$'),
	commande_id uuid NOT NULL REFERENCES commandes (id) ON DELETE RESTRICT,
	statut text NOT NULL,
	montant_centimes integer NOT NULL CHECK (montant_centimes > 0),
	rembourse_centimes integer NOT NULL DEFAULT 0 CHECK (rembourse_centimes >= 0),
	cree_le timestamptz NOT NULL DEFAULT now(),
	maj_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX paiements_commande ON paiements (commande_id);

CREATE TABLE evenements_paiement (
	id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	paiement_id text NOT NULL REFERENCES paiements (id) ON DELETE RESTRICT,
	statut text NOT NULL,
	rembourse_centimes integer NOT NULL,
	recu_le timestamptz NOT NULL DEFAULT now(),
	UNIQUE (paiement_id, statut, rembourse_centimes)
);
