
import express from 'express';
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Routes

import indexRoutes from './routes/index.routes.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import profilRoutes from './routes/profil.routes.js';
import organisationRoutes from './routes/organisation.routes.js';

// Configuration

import { testerConnexion } from './config/database.js';
import sessionMiddleware from './config/session.js';

// Middlewares

import {
    chargerUtilisateur
} from './middlewares/auth.middleware.js';

import {
    protectionCSRF
} from './middlewares/csrf.middleware.js';

// Initialisation

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration EJS

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.disable('x-powered-by');

// Formulaires

app.use(express.urlencoded({
    extended: true,
    limit: '100kb'
}));

// Fichiers statiques

app.use(
    express.static(path.join(__dirname, 'public'))
);

// Bootstrap

app.use(
    '/bootstrap',
    express.static(
        path.join(
            __dirname,
            'node_modules/bootstrap/dist'
        )
    )
);

// Sessions et securite

app.use(sessionMiddleware);
app.use(chargerUtilisateur);
app.use(protectionCSRF);

// Routes principales

app.use('/', indexRoutes);
app.use('/', authRoutes);
app.use('/profil', profilRoutes);

// Administration

app.use('/admin', adminRoutes);
app.use('/admin', organisationRoutes);

// Erreur 404

app.use((req, res) => {
    res.status(404).send('Page introuvable.');
});

// Gestion centralisee des erreurs

app.use((error, req, res, next) => {

    console.error(error.message);

    if (res.headersSent) {
        return next(error);
    }

    res.status(500).send(
        'Une erreur interne est survenue.'
    );
});

// Demarrage

const demarrerServeur = async () => {
    try {

        await testerConnexion();

        app.listen(PORT, () => {
            console.log(
                `Serveur démarré sur http://localhost:${PORT}`
            );
        });

    } catch (error) {

        console.error(
            'Impossible de démarrer le serveur :',
            error.message
        );

        process.exit(1);
    }
};

demarrerServeur();
