-- Up Migration
-- Journal d'audit des actions d'administration. Aucune donnée personnelle : identifiants techniques uniquement.
CREATE TABLE journal_audit (
	id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	survenu_le timestamptz NOT NULL DEFAULT now(),
	acteur_id uuid,
	action text NOT NULL CHECK (action ~ '^[a-z_.]+$'),
	ressource text NOT NULL,
	ressource_id text,
	details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX journal_audit_ressource ON journal_audit (ressource, ressource_id);

-- Down Migration
DROP TABLE journal_audit;
