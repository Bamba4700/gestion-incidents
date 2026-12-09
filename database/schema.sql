
BEGIN;

-- =========================================
-- 1. TABLE ROLES
-- =========================================

CREATE TABLE roles (
    id_role INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(50) NOT NULL UNIQUE,
    description TEXT
);

-- =========================================
-- 2. TABLE SERVICES
-- =========================================

CREATE TABLE services (
    id_service INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    nom VARCHAR(100) NOT NULL,
    description TEXT,
    actif BOOLEAN NOT NULL DEFAULT TRUE,
    date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =========================================
-- 3. TABLE UTILISATEURS
-- =========================================

CREATE TABLE utilisateurs (
    id_utilisateur INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(30),
    matricule VARCHAR(50) NOT NULL UNIQUE,
    actif BOOLEAN NOT NULL DEFAULT FALSE,
    date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    derniere_connexion TIMESTAMPTZ,

    id_role INTEGER NOT NULL
        REFERENCES roles(id_role),

    id_service INTEGER NOT NULL
        REFERENCES services(id_service),

    CHECK (email = LOWER(TRIM(email)))
);

-- =========================================
-- 4. TABLE CATEGORIES
-- =========================================

CREATE TABLE categories (
    id_categorie INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    actif BOOLEAN NOT NULL DEFAULT TRUE,

    id_service INTEGER NOT NULL
        REFERENCES services(id_service)
);

-- =========================================
-- 5. TABLE TICKETS
-- =========================================

CREATE TABLE tickets (
    id_ticket INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference VARCHAR(30) NOT NULL UNIQUE,
    type VARCHAR(20) NOT NULL,
    titre VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    priorite VARCHAR(20) NOT NULL DEFAULT 'NORMALE',
    statut VARCHAR(20) NOT NULL DEFAULT 'NOUVEAU',
    localisation VARCHAR(150),
    solution TEXT,

    date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date_modification TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date_resolution TIMESTAMPTZ,
    date_cloture TIMESTAMPTZ,

    id_declarant INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    id_categorie INTEGER NOT NULL
        REFERENCES categories(id_categorie),

    CHECK (type IN (
        'INCIDENT',
        'RECLAMATION'
    )),

    CHECK (priorite IN (
        'FAIBLE',
        'NORMALE',
        'HAUTE',
        'CRITIQUE'
    )),

    CHECK (statut IN (
        'NOUVEAU',
        'AFFECTE',
        'EN_COURS',
        'EN_ATTENTE',
        'RESOLU',
        'CLOTURE',
        'REJETE'
    )),

    CHECK (
        date_resolution IS NULL
        OR date_resolution >= date_creation
    ),

    CHECK (
        date_cloture IS NULL
        OR (
            date_resolution IS NOT NULL
            AND date_cloture >= date_resolution
        )
    ),

    CHECK (
        statut NOT IN ('RESOLU', 'CLOTURE')
        OR (
            solution IS NOT NULL
            AND LENGTH(TRIM(solution)) > 0
            AND date_resolution IS NOT NULL
        )
    ),

    CHECK (
        statut <> 'CLOTURE'
        OR date_cloture IS NOT NULL
    )
);

-- =========================================
-- 6. TABLE AFFECTATIONS
-- =========================================

CREATE TABLE affectations (
    id_affectation INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    id_ticket INTEGER NOT NULL
        REFERENCES tickets(id_ticket),

    id_technicien INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    id_responsable INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    date_affectation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date_fin TIMESTAMPTZ,
    motif TEXT,

    CHECK (
        date_fin IS NULL
        OR date_fin >= date_affectation
    )
);

-- Un seul technicien actif par ticket

CREATE UNIQUE INDEX idx_affectation_active
ON affectations(id_ticket)
WHERE date_fin IS NULL;

-- =========================================
-- 7. TABLE INTERVENTIONS
-- =========================================

CREATE TABLE interventions (
    id_intervention INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titre VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    resultat TEXT,

    date_debut TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date_fin TIMESTAMPTZ,

    id_affectation INTEGER NOT NULL
        REFERENCES affectations(id_affectation),

    CHECK (
        date_fin IS NULL
        OR date_fin >= date_debut
    )
);

-- =========================================
-- 8. TABLE COMMENTAIRES
-- =========================================

CREATE TABLE commentaires (
    id_commentaire INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contenu TEXT NOT NULL,
    date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    id_ticket INTEGER NOT NULL
        REFERENCES tickets(id_ticket),

    id_auteur INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    CHECK (LENGTH(TRIM(contenu)) > 0)
);

-- =========================================
-- 9. TABLE PIECES JOINTES
-- =========================================

CREATE TABLE pieces_jointes (
    id_piece_jointe INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom_original VARCHAR(255) NOT NULL,
    nom_stockage VARCHAR(255) NOT NULL UNIQUE,
    chemin VARCHAR(500) NOT NULL,
    type_mime VARCHAR(100) NOT NULL,
    taille BIGINT NOT NULL,
    date_ajout TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    id_ticket INTEGER NOT NULL
        REFERENCES tickets(id_ticket),

    id_utilisateur INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    CHECK (taille > 0)
);

-- =========================================
-- 10. TABLE NOTIFICATIONS
-- =========================================

CREATE TABLE notifications (
    id_notification INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    titre VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    lue BOOLEAN NOT NULL DEFAULT FALSE,
    date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    date_lecture TIMESTAMPTZ,

    id_destinataire INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    id_ticket INTEGER
        REFERENCES tickets(id_ticket),

    CHECK (
        (lue = FALSE AND date_lecture IS NULL)
        OR
        (lue = TRUE AND date_lecture IS NOT NULL)
    )
);

-- =========================================
-- 11. TABLE HISTORIQUE DES STATUTS
-- =========================================

CREATE TABLE historique_statuts (
    id_historique INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ancien_statut VARCHAR(20),
    nouveau_statut VARCHAR(20) NOT NULL,
    motif TEXT,
    date_changement TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    id_ticket INTEGER NOT NULL
        REFERENCES tickets(id_ticket),

    id_utilisateur INTEGER NOT NULL
        REFERENCES utilisateurs(id_utilisateur),

    CHECK (ancien_statut IN (
        'NOUVEAU', 'AFFECTE', 'EN_COURS',
        'EN_ATTENTE', 'RESOLU', 'CLOTURE', 'REJETE'
    )),

    CHECK (nouveau_statut IN (
        'NOUVEAU', 'AFFECTE', 'EN_COURS',
        'EN_ATTENTE', 'RESOLU', 'CLOTURE', 'REJETE'
    )),

    CHECK (
        ancien_statut IS NULL
        OR ancien_statut <> nouveau_statut
    )
);

-- =========================================
-- INDEX POUR OPTIMISER LES REQUETES
-- =========================================

CREATE INDEX idx_utilisateurs_role
ON utilisateurs(id_role);

CREATE INDEX idx_utilisateurs_service
ON utilisateurs(id_service);

CREATE INDEX idx_categories_service
ON categories(id_service);

CREATE INDEX idx_tickets_declarant
ON tickets(id_declarant);

CREATE INDEX idx_tickets_categorie
ON tickets(id_categorie);

CREATE INDEX idx_tickets_statut
ON tickets(statut);

CREATE INDEX idx_tickets_priorite
ON tickets(priorite);

CREATE INDEX idx_affectations_technicien
ON affectations(id_technicien);

CREATE INDEX idx_affectations_ticket
ON affectations(id_ticket);

CREATE INDEX idx_interventions_affectation
ON interventions(id_affectation);

CREATE INDEX idx_commentaires_ticket
ON commentaires(id_ticket);

CREATE INDEX idx_pieces_jointes_ticket
ON pieces_jointes(id_ticket);

CREATE INDEX idx_notifications_destinataire
ON notifications(id_destinataire, lue);

CREATE INDEX idx_historique_ticket
ON historique_statuts(id_ticket);

COMMIT;
