
import express from 'express';
import { body } from 'express-validator';

import {
    afficherInscription,
    inscription,
    afficherConnexion,
    connexion,
    deconnexion,
    afficherDashboard
} from '../controllers/auth.controller.js';

import {
    estAuthentifie,
    estVisiteur
} from '../middlewares/auth.middleware.js';

const router = express.Router();

// Validation du formulaire d'inscription

const validationInscription = [

    body('nom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Le nom doit contenir entre 2 et 100 caractères.'),

    body('prenom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Le prénom est invalide.'),

    body('email')
        .isString().bail()
        .trim()
        .toLowerCase()
        .isEmail()
        .isLength({ max: 255 })
        .withMessage('Adresse électronique invalide.'),

    body('idService')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Veuillez sélectionner un service.')
        .toInt(),

    body('motDePasse')
        .isString().bail()
        .isLength({ min: 12 })
        .withMessage('Le mot de passe doit contenir au moins 12 caractères.')
        .bail()
        .custom(value => {
            if (Buffer.byteLength(value, 'utf8') > 72) {
                throw new Error(
                    'Le mot de passe ne doit pas dépasser 72 octets.'
                );
            }

            return true;
        }),

    body('confirmation')
        .custom((value, { req }) => {
            if (value !== req.body.motDePasse) {
                throw new Error(
                    'Les mots de passe ne correspondent pas.'
                );
            }

            return true;
        })
];

// Validation du formulaire de connexion

const validationConnexion = [

    body('email')
        .isString().bail()
        .trim()
        .toLowerCase()
        .isEmail()
        .isLength({ max: 255 })
        .withMessage('Adresse électronique invalide.'),

    body('motDePasse')
        .isString().bail()
        .notEmpty()
        .withMessage('Le mot de passe est obligatoire.')
        .bail()
        .custom(value => {
            return Buffer.byteLength(value, 'utf8') <= 72;
        })
        .withMessage('Mot de passe invalide.')
];

// Routes d'inscription

router.get(
    '/inscription',
    estVisiteur,
    afficherInscription
);

router.post(
    '/inscription',
    estVisiteur,
    validationInscription,
    inscription
);

// Routes de connexion

router.get(
    '/connexion',
    estVisiteur,
    afficherConnexion
);

router.post(
    '/connexion',
    estVisiteur,
    validationConnexion,
    connexion
);

// Route de deconnexion

router.post(
    '/deconnexion',
    estAuthentifie,
    deconnexion
);

// Tableau de bord protege

router.get(
    '/dashboard',
    estAuthentifie,
    afficherDashboard
);

export default router;
