-- Up Migration
-- Commande : contenu figé à la création, calculé par le serveur (jamais par le client).
CREATE TABLE commandes (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	utilisateur_id uuid NOT NULL REFERENCES utilisateurs (id) ON DELETE RESTRICT,
	catalogue text NOT NULL CHECK (catalogue IN ('particuliers', 'pro')),
	lignes jsonb NOT NULL,
	commune jsonb,
	tournee_reguliere boolean NOT NULL,
	trajet_centimes integer NOT NULL CHECK (trajet_centimes >= 0),
	total_centimes integer NOT NULL CHECK (total_centimes > 0),
	statut text NOT NULL DEFAULT 'en_attente_paiement'
		CHECK (statut IN ('en_attente_paiement', 'payee', 'echouee', 'partiellement_remboursee', 'remboursee')),
	cree_le timestamptz NOT NULL DEFAULT now(),
	maj_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX commandes_utilisateur ON commandes (utilisateur_id, cree_le DESC);

-- Paiement chez le prestataire (identifiant Mollie tr_…). Plusieurs tentatives possibles par commande.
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

-- Idempotence des webhooks : un même état de paiement n'est appliqué qu'une fois.
CREATE TABLE evenements_paiement (
	id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	paiement_id text NOT NULL REFERENCES paiements (id) ON DELETE RESTRICT,
	statut text NOT NULL,
	rembourse_centimes integer NOT NULL,
	recu_le timestamptz NOT NULL DEFAULT now(),
	UNIQUE (paiement_id, statut, rembourse_centimes)
);

-- Down Migration
DROP TABLE evenements_paiement;
DROP TABLE paiements;
DROP TABLE commandes;
