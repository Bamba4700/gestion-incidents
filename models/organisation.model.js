
import pool from '../config/database.js';

// ========================================
// GESTION DES SERVICES
// ========================================

export const listerServices = async () => {
    const resultat = await pool.query(`
        SELECT
            s.*,
            (SELECT COUNT(*)::int
             FROM utilisateurs u
             WHERE u.id_service = s.id_service) AS employes,

            (SELECT COUNT(*)::int
             FROM categories c
             WHERE c.id_service = s.id_service) AS categories

        FROM services s
        ORDER BY s.nom
    `);

    return resultat.rows;
};

export const trouverService = async (id) => {
    const resultat = await pool.query(
        'SELECT * FROM services WHERE id_service = $1',
        [id]
    );

    return resultat.rows[0];
};

export const creerService = async (donnees) => {
    const { code, nom, description } = donnees;

    await pool.query(
        `INSERT INTO services (code, nom, description)
         VALUES ($1, $2, $3)`,
        [code, nom, description || null]
    );
};

export const modifierService = async (id, donnees) => {
    const { code, nom, description } = donnees;

    const resultat = await pool.query(
        `UPDATE services
         SET code = $2,
             nom = $3,
             description = $4
         WHERE id_service = $1
         RETURNING id_service`,
        [id, code, nom, description || null]
    );

    return resultat.rowCount === 1;
};

export const changerEtatService = async (id, actif) => {
    const resultat = await pool.query(
        `UPDATE services s
         SET actif = $2
         WHERE s.id_service = $1

         AND (
             $2 = TRUE
             OR (
                 NOT EXISTS (
                     SELECT 1 FROM utilisateurs u
                     WHERE u.id_service = s.id_service
                     AND u.actif = TRUE
                 )

                 AND NOT EXISTS (
                     SELECT 1 FROM categories c
                     WHERE c.id_service = s.id_service
                     AND c.actif = TRUE
                 )

                 AND NOT EXISTS (
                     SELECT 1
                     FROM tickets t
                     JOIN categories c
                       ON t.id_categorie = c.id_categorie
                     WHERE c.id_service = s.id_service
                     AND t.statut NOT IN ('CLOTURE', 'REJETE')
                 )
             )
         )

         RETURNING id_service`,
        [id, actif]
    );

    return resultat.rowCount === 1;
};

// ========================================
// GESTION DES CATEGORIES
// ========================================

export const listerCategories = async () => {
    const resultat = await pool.query(`
        SELECT
            c.*,
            s.nom AS service,
            s.code AS code_service,

            (SELECT COUNT(*)::int
             FROM tickets t
             WHERE t.id_categorie = c.id_categorie)
             AS nombre_tickets

        FROM categories c
        JOIN services s
            ON c.id_service = s.id_service

        ORDER BY s.nom, c.nom
    `);

    return resultat.rows;
};

export const trouverCategorie = async (id) => {
    const resultat = await pool.query(
        `SELECT *
         FROM categories
         WHERE id_categorie = $1`,
        [id]
    );

    return resultat.rows[0];
};

export const creerCategorie = async (donnees) => {
    const { nom, description, idService } = donnees;

    const resultat = await pool.query(
        `INSERT INTO categories (
            nom, description, id_service
         )
         SELECT $1, $2, id_service
         FROM services
         WHERE id_service = $3
         AND actif = TRUE
         RETURNING id_categorie`,
        [nom, description || null, idService]
    );

    return resultat.rowCount === 1;
};

export const modifierCategorie = async (id, donnees) => {
    const { nom, description, idService } = donnees;

    const resultat = await pool.query(
        `UPDATE categories c
         SET nom = $2,
             description = $3,
             id_service = $4

         WHERE c.id_categorie = $1

         AND EXISTS (
             SELECT 1 FROM services
             WHERE id_service = $4
             AND (actif = TRUE OR (
                 id_service = c.id_service
                 AND c.actif = FALSE
             ))
         )

         AND (
             c.id_service = $4
             OR NOT EXISTS (
                 SELECT 1 FROM tickets t
                 WHERE t.id_categorie = c.id_categorie
             )
         )

         RETURNING id_categorie`,
        [id, nom, description || null, idService]
    );

    return resultat.rowCount === 1;
};

export const changerEtatCategorie = async (id, actif) => {
    const resultat = await pool.query(
        `UPDATE categories c
         SET actif = $2
         WHERE c.id_categorie = $1

         AND (
             $2 = FALSE
             OR EXISTS (
                 SELECT 1 FROM services s
                 WHERE s.id_service = c.id_service
                 AND s.actif = TRUE
             )
         )

         RETURNING id_categorie`,
        [id, actif]
    );

    return resultat.rowCount === 1;
};
