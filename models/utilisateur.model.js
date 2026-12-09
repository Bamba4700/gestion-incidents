
import pool from '../config/database.js';

// Rechercher un utilisateur par email

export const trouverParEmail = async (email) => {
    const resultat = await pool.query(
        `SELECT
            u.*,
            r.nom AS role,
            s.nom AS service
         FROM utilisateurs u
         JOIN roles r ON u.id_role = r.id_role
         JOIN services s ON u.id_service = s.id_service
         WHERE u.email = $1`,
        [email]
    );

    return resultat.rows[0];
};

// Rechercher un utilisateur par identifiant

export const trouverParId = async (id) => {
    const resultat = await pool.query(
        `SELECT
            u.id_utilisateur,
            u.nom,
            u.prenom,
            u.email,
            u.matricule,
            u.actif,
            u.id_service,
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

// Recuperer les services actifs

export const obtenirServices = async () => {
    const resultat = await pool.query(
        `SELECT id_service, nom, code
         FROM services
         WHERE actif = TRUE
         ORDER BY nom`
    );

    return resultat.rows;
};

// Creer un compte employe


export const creerUtilisateur = async (donnees) => {

    const {
        nom,
        prenom,
        email,
        motDePasse,
        idService
    } = donnees;

    const resultat = await pool.query(
        `INSERT INTO utilisateurs (
            nom,
            prenom,
            email,
            mot_de_passe,
            id_role,
            id_service,
            actif
        )
        SELECT
            $1, $2, $3, $4,
            r.id_role,
            s.id_service,
            FALSE
        FROM roles r
        CROSS JOIN services s
        WHERE r.nom = 'UTILISATEUR'
        AND s.id_service = $5
        AND s.actif = TRUE

        RETURNING id_utilisateur, matricule`,
        [
            nom,
            prenom,
            email,
            motDePasse,
            idService
        ]
    );

    return resultat.rows[0];
};


// Mettre a jour la derniere connexion

export const enregistrerConnexion = async (id) => {
    await pool.query(
        `UPDATE utilisateurs
         SET derniere_connexion = NOW()
         WHERE id_utilisateur = $1`,
        [id]
    );
};
