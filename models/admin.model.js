
import pool from '../config/database.js';

// Recuperer la liste des utilisateurs

export const listerUtilisateurs = async (recherche = '') => {

    const resultat = await pool.query(
        `SELECT
            u.id_utilisateur,
            u.nom,
            u.prenom,
            u.email,
            u.matricule,
            u.actif,
            u.date_creation,
            u.derniere_connexion,
            r.nom AS role,
            s.nom AS service
         FROM utilisateurs u
         JOIN roles r ON u.id_role = r.id_role
         JOIN services s ON u.id_service = s.id_service
         WHERE (
             u.nom ILIKE $1
             OR u.prenom ILIKE $1
             OR u.email ILIKE $1
             OR u.matricule ILIKE $1
         )
         ORDER BY u.id_utilisateur`,
        [`%${recherche}%`]
    );

    return resultat.rows;
};

// Recuperer les statistiques des comptes

export const obtenirStatistiques = async () => {

    const resultat = await pool.query(
        `SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
                WHERE actif = TRUE
            )::int AS actifs,
            COUNT(*) FILTER (
                WHERE actif = FALSE
            )::int AS inactifs
         FROM utilisateurs`
    );

    return resultat.rows[0];
};

// Recuperer un utilisateur

export const obtenirUtilisateur = async (id) => {

    const resultat = await pool.query(
        `SELECT
            u.id_utilisateur,
            u.nom,
            u.prenom,
            u.email,
            u.matricule,
            u.actif,
            u.id_role,
            u.id_service,
            r.nom AS role
         FROM utilisateurs u
         JOIN roles r ON u.id_role = r.id_role
         WHERE u.id_utilisateur = $1`,
        [id]
    );

    return resultat.rows[0];
};

// Recuperer les roles

export const obtenirRoles = async () => {

    const resultat = await pool.query(
        `SELECT id_role, nom
         FROM roles
         ORDER BY id_role`
    );

    return resultat.rows;
};

// Modifier l'etat d'un compte

export const modifierEtatCompte = async (id, actif) => {

    const resultat = await pool.query(
        `UPDATE utilisateurs u
         SET actif = $2
         FROM roles r
         WHERE u.id_utilisateur = $1
         AND u.id_role = r.id_role
         AND r.nom <> 'ADMINISTRATEUR'
         RETURNING u.id_utilisateur`,
        [id, actif]
    );

    return resultat.rowCount > 0;
};

// Modifier le role et le service

export const modifierUtilisateur = async (
    id,
    idRole,
    idService
) => {

    const resultat = await pool.query(
        `UPDATE utilisateurs u
         SET
            id_role = $2,
            id_service = $3
         WHERE u.id_utilisateur = $1

         AND EXISTS (
            SELECT 1 FROM roles
            WHERE id_role = u.id_role
            AND nom <> 'ADMINISTRATEUR'
         )

         AND EXISTS (
            SELECT 1 FROM roles
            WHERE id_role = $2
         )

         AND EXISTS (
            SELECT 1 FROM services
            WHERE id_service = $3
            AND actif = TRUE
         )

         AND NOT EXISTS (
            SELECT 1 FROM affectations a
            WHERE a.id_technicien = u.id_utilisateur
            AND a.date_fin IS NULL
         )

         RETURNING u.id_utilisateur`,
        [id, idRole, idService]
    );

    return resultat.rowCount > 0;
};
