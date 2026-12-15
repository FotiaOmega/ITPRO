-- Up Migration
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE utilisateurs (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	email citext NOT NULL UNIQUE CHECK (length(email) <= 254 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
	mot_de_passe_hache text NOT NULL CHECK (mot_de_passe_hache LIKE '$argon2id$%'),
	role text NOT NULL DEFAULT 'client' CHECK (role IN ('client', 'admin')),
	email_verifie_le timestamptz,
	cree_le timestamptz NOT NULL DEFAULT now()
);

-- Seule l'empreinte SHA-256 du jeton de session est stockée : une fuite de la base ne donne accès à aucune session.
CREATE TABLE sessions (
	empreinte bytea PRIMARY KEY CHECK (length(empreinte) = 32),
	utilisateur_id uuid NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	cree_le timestamptz NOT NULL DEFAULT now(),
	expire_le timestamptz NOT NULL
);
CREATE INDEX sessions_utilisateur ON sessions (utilisateur_id);
CREATE INDEX sessions_expiration ON sessions (expire_le);

-- Jetons à usage unique envoyés par e-mail (vérification d'adresse, réinitialisation du mot de passe).
CREATE TABLE jetons_email (
	empreinte bytea PRIMARY KEY CHECK (length(empreinte) = 32),
	utilisateur_id uuid NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	usage text NOT NULL CHECK (usage IN ('verification', 'reinitialisation')),
	expire_le timestamptz NOT NULL,
	utilise_le timestamptz
);
CREATE INDEX jetons_email_utilisateur ON jetons_email (utilisateur_id, usage);

-- Down Migration
DROP TABLE jetons_email;
DROP TABLE sessions;
DROP TABLE utilisateurs;
DROP EXTENSION IF EXISTS citext;
