
import pool from '../config/database.js';

// Recuperer les informations du profil

export const obtenirProfil = async (id) => {

    const resultat = await pool.query(
        `SELECT
            u.id_utilisateur,
            u.nom,
            u.prenom,
            u.email,
            u.telephone,
            u.matricule,
            u.actif,
            u.date_creation,
            u.derniere_connexion,
            r.nom AS role,
            s.nom AS service
         FROM utilisateurs u
         JOIN roles r ON u.id_role = r.id_role
         JOIN services s ON u.id_service = s.id_service
         WHERE u.id_utilisateur = $1`,
        [id]
    );

    return resultat.rows[0];
};

// Modifier les informations personnelles

export const modifierProfil = async (id, donnees) => {

    const { nom, prenom, telephone } = donnees;

    await pool.query(
        `UPDATE utilisateurs
         SET
            nom = $2,
            prenom = $3,
            telephone = $4
         WHERE id_utilisateur = $1
         AND actif = TRUE`,
        [
            id,
            nom,
            prenom,
            telephone || null
        ]
    );
};

// Recuperer le hash du mot de passe

export const obtenirMotDePasse = async (id) => {

    const resultat = await pool.query(
        `SELECT mot_de_passe
         FROM utilisateurs
         WHERE id_utilisateur = $1
         AND actif = TRUE`,
        [id]
    );

    return resultat.rows[0]?.mot_de_passe;
};

// Modifier le mot de passe

export const modifierMotDePasse = async (
    id,
    ancienHash,
    nouveauHash
) => {

    const resultat = await pool.query(
        `UPDATE utilisateurs
         SET mot_de_passe = $2
         WHERE id_utilisateur = $1
         AND mot_de_passe = $3
         AND actif = TRUE`,
        [id, nouveauHash, ancienHash]
    );

    return resultat.rowCount === 1;
};
