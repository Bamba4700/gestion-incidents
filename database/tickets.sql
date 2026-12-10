BEGIN;
CREATE SEQUENCE IF NOT EXISTS seq_reference_ticket AS BIGINT;
CREATE OR REPLACE FUNCTION generer_reference_ticket() RETURNS varchar LANGUAGE sql AS $$
 SELECT 'TKT-' || to_char(CURRENT_DATE,'YYYY') || '-' || lpad(n::text, greatest(5,length(n::text)), '0') FROM nextval('seq_reference_ticket') AS n;
$$;
ALTER TABLE tickets ALTER COLUMN reference SET DEFAULT generer_reference_ticket();
-- Conserver le compteur au-delà des références déjà enregistrées.
SELECT setval('seq_reference_ticket', greatest((SELECT last_value FROM seq_reference_ticket), coalesce((SELECT max(substring(reference from '^TKT-[0-9]{4}-([0-9]{1,18})$')::bigint) FROM tickets),0)), true) WHERE EXISTS (SELECT 1 FROM tickets);
COMMIT;
