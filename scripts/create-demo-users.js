
import bcrypt from 'bcrypt';
import pool from '../config/database.js';

const comptes = [
    {
        nom: 'Diop',
        prenom: 'Moussa',
        email: 'technicien@entreprise.test',
        role: 'TECHNICIEN',
        motDePasse: process.env.TECH_PASSWORD
    },
    {
        nom: 'Ndiaye',
        prenom: 'Fatou',
        email: 'superviseur@entreprise.test',
        role: 'SUPERVISEUR',
        motDePasse: process.env.SUP_PASSWORD
    }
];

const creerComptes = async () => {
    let client;

    try {
        for (const compte of comptes) {
            if (
                !compte.motDePasse ||
                compte.motDePasse.length < 12 ||
                Buffer.byteLength(compte.motDePasse, 'utf8') > 72
            ) {
                throw new Error(
                    'Chaque mot de passe doit avoir au moins 12 caractères et au maximum 72 octets.'
                );
            }
        }

        const hashes = await Promise.all(
            comptes.map(compte =>
                bcrypt.hash(compte.motDePasse, 12)
            )
        );

        client = await pool.connect();

        await client.query('BEGIN');

        for (const [index, compte] of comptes.entries()) {

            const resultat = await client.query(
                `INSERT INTO utilisateurs (
                    nom,
                    prenom,
                    email,
                    mot_de_passe,
                    actif,
                    id_role,
                    id_service
                )

                SELECT
                    $1, $2, $3, $4,
                    TRUE,
                    r.id_role,
                    s.id_service

                FROM roles r
                CROSS JOIN services s

                WHERE r.nom = $5
                AND s.code = 'DSI'
                AND s.actif = TRUE

                ON CONFLICT (email) DO NOTHING

                RETURNING email, matricule`,

                [
                    compte.nom,
                    compte.prenom,
                    compte.email,
                    hashes[index],
                    compte.role
                ]
            );

            if (resultat.rowCount === 0) {

                const existant = await client.query(
                    `SELECT r.nom AS role, s.code, u.actif
                     FROM utilisateurs u
                     JOIN roles r ON u.id_role = r.id_role
                     JOIN services s ON u.id_service = s.id_service
                     WHERE u.email = $1`,
                    [compte.email]
                );

                const utilisateur = existant.rows[0];

                if (
                    !utilisateur ||
                    utilisateur.role !== compte.role ||
                    utilisateur.code !== 'DSI' ||
                    !utilisateur.actif
                ) {
                    throw new Error(
                        `Compte existant incompatible ou rôle/service indisponible : ${compte.email}`
                    );
                }

                console.log(`Compte déjà existant : ${compte.email}`);

            } else {
                console.log(
                    'Compte préparé :',
                    resultat.rows[0].email,
                    resultat.rows[0].matricule
                );
            }
        }

        await client.query('COMMIT');

        console.log('Comptes de démonstration disponibles.');

    } catch (error) {

        if (client) {
            await client.query('ROLLBACK');
        }

        console.error('Erreur :', error.message);
        process.exitCode = 1;

    } finally {

        if (client) {
            client.release();
        }

        await pool.end();
    }
};

creerComptes();
