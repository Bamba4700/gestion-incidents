
import express from 'express';
import { body, param } from 'express-validator';

import {
    afficherUtilisateurs,
    changerEtatCompte,
    afficherModification,
    enregistrerModification
} from '../controllers/admin.controller.js';

import {
    estAuthentifie
} from '../middlewares/auth.middleware.js';

import {
    autoriserRoles
} from '../middlewares/role.middleware.js';

const router = express.Router();

// Protection de toutes les routes administratives

router.use(estAuthentifie);

router.use(
    autoriserRoles('ADMINISTRATEUR')
);

// Validation des identifiants

const validationId = param('id')
    .isInt({
        min: 1,
        max: 2147483647
    });

// Liste des utilisateurs

router.get(
    '/utilisateurs',
    afficherUtilisateurs
);

// Activation et desactivation

router.post(
    '/utilisateurs/:id/etat',
    validationId,

    body('actif')
        .isString()
        .bail()
        .isIn(['true', 'false']),

    changerEtatCompte
);

// Formulaire de modification

router.get(
    '/utilisateurs/:id/modifier',
    validationId,
    afficherModification
);

// Enregistrement des modifications

router.post(
    '/utilisateurs/:id/modifier',
    validationId,

    body('idRole').isInt({
        min: 1,
        max: 2147483647
    }),

    body('idService').isInt({
        min: 1,
        max: 2147483647
    }),

    enregistrerModification
);

export default router;
