
BEGIN;

-- =========================================
-- INSERTION DES ROLES
-- =========================================

INSERT INTO roles (nom, description)
VALUES
(
    'ADMINISTRATEUR',
    'Gestion globale de la plateforme'
),
(
    'UTILISATEUR',
    'Declaration et suivi des incidents'
),
(
    'TECHNICIEN',
    'Prise en charge et traitement des tickets'
),
(
    'SUPERVISEUR',
    'Affectation et suivi des interventions'
)
ON CONFLICT (nom) DO NOTHING;

-- =========================================
-- INSERTION DES SERVICES
-- =========================================

INSERT INTO services (code, nom, description)
VALUES
(
    'DSI',
    'Informatique et systemes information',
    'Gestion informatique, reseaux et securite'
),
(
    'RH',
    'Ressources humaines',
    'Gestion du personnel'
),
(
    'MAINT',
    'Maintenance',
    'Gestion des equipements et infrastructures'
),
(
    'ADM',
    'Administration',
    'Gestion administrative'
),
(
    'FIN',
    'Comptabilite et finances',
    'Gestion des operations financieres'
)
ON CONFLICT (code) DO NOTHING;

-- =========================================
-- INSERTION DES CATEGORIES
-- =========================================

INSERT INTO categories (nom, description, id_service)
VALUES
(
    'Réseaux et télécommunications',
    'Internet, Wi-Fi, VPN et téléphonie',
    (SELECT id_service FROM services WHERE code = 'DSI')
),
(
    'Informatique et systèmes',
    'Ordinateurs, logiciels et serveurs',
    (SELECT id_service FROM services WHERE code = 'DSI')
),
(
    'Sécurité informatique',
    'Comptes compromis et incidents de sécurité',
    (SELECT id_service FROM services WHERE code = 'DSI')
),
(
    'Maintenance et infrastructures',
    'Équipements, électricité et locaux',
    (SELECT id_service FROM services WHERE code = 'MAINT')
),
(
    'Ressources humaines',
    'Salaires, congés et dossiers du personnel',
    (SELECT id_service FROM services WHERE code = 'RH')
),
(
    'Administration',
    'Documents et procédures administratives',
    (SELECT id_service FROM services WHERE code = 'ADM')
),
(
    'Comptabilité et finances',
    'Paiements, facturation et remboursements',
    (SELECT id_service FROM services WHERE code = 'FIN')
)
ON CONFLICT (nom) DO NOTHING;

COMMIT;
