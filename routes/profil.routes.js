
import express from 'express';
import { body } from 'express-validator';

import {
    afficherProfil,
    enregistrerProfil,
    changerMotDePasse
} from '../controllers/profil.controller.js';

import {
    estAuthentifie
} from '../middlewares/auth.middleware.js';

const router = express.Router();

// Toutes les routes exigent une connexion

router.use(estAuthentifie);

// Afficher le profil

router.get('/', afficherProfil);

// Modifier les informations personnelles

router.post(
    '/modifier',

    body('nom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Le nom est invalide.'),

    body('prenom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Le prénom est invalide.'),

    body('telephone')
        .optional()
        .isString().bail()
        .trim()
        .matches(/^[0-9+ ()-]{0,30}$/)
        .withMessage('Le numéro de téléphone est invalide.'),

    enregistrerProfil
);

// Modifier le mot de passe

router.post(
    '/mot-de-passe',

    body('ancienMotDePasse')
        .isString().bail()
        .notEmpty()
        .withMessage('Le mot de passe actuel est obligatoire.')
        .bail()
        .custom(value => {
            return Buffer.byteLength(value, 'utf8') <= 72;
        })
        .withMessage('Mot de passe actuel invalide.'),

    body('nouveauMotDePasse')
        .isString().bail()
        .isLength({ min: 12 })
        .withMessage('Le nouveau mot de passe doit contenir au moins 12 caractères.')
        .bail()
        .custom(value => {
            return Buffer.byteLength(value, 'utf8') <= 72;
        })
        .withMessage('Le mot de passe dépasse 72 octets.'),

    body('confirmation')
        .isString().bail()
        .custom((value, { req }) => {

            if (value !== req.body.nouveauMotDePasse) {
                throw new Error(
                    'Les mots de passe ne correspondent pas.'
                );
            }

            return true;
        }),

    changerMotDePasse
);

export default router;
