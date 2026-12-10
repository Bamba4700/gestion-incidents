BEGIN;
CREATE TABLE IF NOT EXISTS specialites (
 id_specialite integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 code varchar(20) UNIQUE NOT NULL, nom varchar(100) NOT NULL,
 actif boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS technicien_specialites (
 id_utilisateur integer REFERENCES utilisateurs(id_utilisateur),
 id_specialite integer REFERENCES specialites(id_specialite),
 PRIMARY KEY(id_utilisateur,id_specialite)
);
INSERT INTO specialites(code,nom) VALUES
 ('TEC-01','Technicien électricien'),('TEC-02','Technicien plombier'),
 ('TEC-03','Technicien informatique'),('TEC-04','Technicien réseau'),
 ('TEC-05','Technicien frigoriste'),('TEC-06','Technicien téléphonique'),
 ('TEC-07','Technicien électronicien'),('TEC-08','Technicien bureautique'),
 ('TEC-09','Technicien en menuiserie'),('TEC-10','Technicien maintenance générale')
ON CONFLICT(code) DO NOTHING;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS id_specialite integer REFERENCES specialites(id_specialite);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS circuit varchar(20);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS id_service_concerne integer REFERENCES services(id_service);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS service_estime boolean NOT NULL DEFAULT false;
UPDATE tickets t SET id_service_concerne=u.id_service, service_estime=true FROM utilisateurs u WHERE u.id_utilisateur=t.id_declarant AND t.id_service_concerne IS NULL;
ALTER TABLE tickets ALTER COLUMN id_service_concerne SET NOT NULL;
ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS autorise_rh boolean NOT NULL DEFAULT false;
ALTER TABLE affectations ADD COLUMN IF NOT EXISTS id_superviseur integer REFERENCES utilisateurs(id_utilisateur);
ALTER TABLE affectations ALTER COLUMN id_technicien DROP NOT NULL;
-- Les anciennes affectations restent en place, sans inventer un superviseur.
UPDATE affectations a SET id_superviseur=a.id_responsable FROM utilisateurs u JOIN roles r USING(id_role)
 WHERE a.id_superviseur IS NULL AND a.id_responsable=u.id_utilisateur AND r.nom='SUPERVISEUR';
-- Conserver les anciennes catégories et les rattacher à une compétence lorsque leur nom est identifiable.
WITH mapping AS (SELECT c.id_categorie, CASE
 WHEN lower(c.nom) LIKE '%r_seau%' OR lower(c.nom) LIKE '%internet%' THEN 'TEC-04'
 WHEN lower(c.nom) LIKE '%plomberie%' THEN 'TEC-02'
 WHEN lower(c.nom) LIKE '%climatisation%' THEN 'TEC-05'
 WHEN lower(c.nom) LIKE '%lectrique%' OR lower(c.nom) LIKE '%lectricit%' THEN 'TEC-01'
 WHEN lower(c.nom) LIKE '%l_phon%' THEN 'TEC-06'
 WHEN lower(c.nom) LIKE '%lectronique%' THEN 'TEC-07'
 WHEN lower(c.nom) LIKE '%imprimante%' OR lower(c.nom) LIKE '%bureautique%' THEN 'TEC-08'
 WHEN lower(c.nom) LIKE '%menuiserie%' OR lower(c.nom) LIKE '%mobilier%' THEN 'TEC-09'
 WHEN lower(c.nom) LIKE '%maintenance%' OR lower(c.nom) LIKE '%infrastructure%' THEN 'TEC-10'
 WHEN lower(c.nom) LIKE '%informatique%' OR lower(c.nom) LIKE '%ordinateur%' OR lower(c.nom) LIKE '%serveur%' THEN 'TEC-03'
 END AS code FROM categories c JOIN services s USING(id_service) WHERE c.circuit IS NULL AND s.code NOT IN ('RH','FIN','ADM'))
UPDATE categories c SET circuit='TECHNIQUE',id_specialite=sp.id_specialite FROM mapping m JOIN specialites sp ON sp.code=m.code WHERE c.id_categorie=m.id_categorie;
UPDATE categories c SET circuit='ADMINISTRATIF',id_specialite=NULL FROM services s WHERE s.id_service=c.id_service AND s.code IN ('RH','FIN','ADM') AND c.circuit IS NULL;
INSERT INTO categories(nom,id_service,id_specialite,circuit)
 SELECT v.nom,s.id_service,sp.id_specialite,'TECHNIQUE' FROM (VALUES
 ('Panne électrique','MAINT','TEC-01'),('Problème de plomberie','MAINT','TEC-02'),
 ('Panne d''ordinateur','DSI','TEC-03'),('Panne Internet ou réseau','DSI','TEC-04'),
 ('Panne de climatisation','MAINT','TEC-05'),('Panne téléphonique','DSI','TEC-06'),
 ('Panne d''équipement électronique','MAINT','TEC-07'),('Panne d''imprimante ou photocopieuse','DSI','TEC-08'),
 ('Problème de mobilier ou menuiserie','MAINT','TEC-09'),('Problème d''infrastructure','MAINT','TEC-10')) v(nom,service,code)
 JOIN services s ON s.code=v.service JOIN specialites sp ON sp.code=v.code ON CONFLICT(nom) DO NOTHING;
CREATE INDEX IF NOT EXISTS idx_affectations_superviseur ON affectations(id_superviseur) WHERE date_fin IS NULL;
COMMIT;
