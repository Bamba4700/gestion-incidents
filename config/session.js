
import 'dotenv/config';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pool from './database.js';

const PgSession = connectPgSimple(session);

if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET est manquante.');
}

const sessionMiddleware = session({

    store: new PgSession({
        pool: pool,
        tableName: 'sessions',
        ttl: 1800
    }),

    name: 'gestion_incidents.sid',

    secret: process.env.SESSION_SECRET,

    resave: false,

    saveUninitialized: false,

    rolling: true,

    unset: 'destroy',

    cookie: {
        path: '/',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 1000 * 60 * 30
    }

});

export default sessionMiddleware;
