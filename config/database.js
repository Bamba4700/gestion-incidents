
import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on('error', (error) => {
    console.error(
        'Erreur inattendue PostgreSQL :',
        error.message
    );
});

export const testerConnexion = async () => {
    const resultat = await pool.query(
        'SELECT current_database(), current_user'
    );

    console.log('Connexion PostgreSQL réussie.');
    console.log(
        'Base :',
        resultat.rows[0].current_database
    );
    console.log(
        'Utilisateur :',
        resultat.rows[0].current_user
    );
};

export default pool;
