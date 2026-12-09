
BEGIN;

-- Creation de la sequence des matricules

CREATE SEQUENCE IF NOT EXISTS seq_matricule
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;

-- Fonction de generation automatique

CREATE OR REPLACE FUNCTION generer_matricule()
RETURNS VARCHAR
LANGUAGE plpgsql
AS $$
DECLARE
    numero BIGINT;
BEGIN

    numero := nextval('seq_matricule');

    RETURN 'EMP-'
        || TO_CHAR(CURRENT_DATE, 'YYYY')
        || '-'
        || LPAD(
            numero::TEXT,
            GREATEST(5, LENGTH(numero::TEXT)),
            '0'
        );

END;
$$;

-- Generation automatique lors de l'inscription

ALTER TABLE utilisateurs
ALTER COLUMN matricule
SET DEFAULT generer_matricule();

COMMIT;
