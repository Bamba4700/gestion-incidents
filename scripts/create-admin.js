
import bcrypt from 'bcrypt';
import pool from '../config/database.js';

const creerAdministrateur = async () => {

    try {

        const email = 'admin@entreprise.test';
        const motDePasse = process.env.ADMIN_PASSWORD;

        if (
            !motDePasse ||
            motDePasse.length < 12 ||
            Buffer.byteLength(motDePasse, 'utf8') > 72
        ) {
            throw new Error(
                'Le mot de passe doit contenir au moins 12 caractères et au maximum 72 octets.'
            );
        }

        // Vérification du compte

        const compteExistant = await pool.query(
            `SELECT id_utilisateur
             FROM utilisateurs
             WHERE email = $1`,
            [email]
        );

        if (compteExistant.rowCount > 0) {
            console.log(
                'Le compte administrateur existe déjà.'
            );
            return;
        }

        // Récupération du rôle administrateur

        const role = await pool.query(
            `SELECT id_role
             FROM roles
             WHERE nom = $1`,
            ['ADMINISTRATEUR']
        );

        // Récupération du service DSI

        const service = await pool.query(
            `SELECT id_service
             FROM services
             WHERE code = $1`,
            ['DSI']
        );

        if (role.rowCount === 0 || service.rowCount === 0) {
            throw new Error(
                'Rôle administrateur ou service DSI introuvable.'
            );
        }

        // Hashage du mot de passe

        const motDePasseHashe = await bcrypt.hash(
            motDePasse,
            12
        );

        // Création du compte

        await pool.query(
            `INSERT INTO utilisateurs (
                nom,
                prenom,
                email,
                mot_de_passe,
                matricule,
                actif,
                id_role,
                id_service
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                'Administrateur',
                'Système',
                email,
                motDePasseHashe,
                'ADM-001',
                true,
                role.rows[0].id_role,
                service.rows[0].id_service
            ]
        );

        console.log('Administrateur créé avec succès.');
        console.log('Email :', email);
        console.log('Rôle : ADMINISTRATEUR');
        console.log('Service : DSI');

    } catch (error) {

        console.error('Erreur :', error.message);
        process.exitCode = 1;

    } finally {

        await pool.end();

    }

};

creerAdministrateur();
