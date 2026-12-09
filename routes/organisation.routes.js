
import express from 'express';
import { body, param } from 'express-validator';

import * as Organisation from '../controllers/organisation.controller.js';

import {
    estAuthentifie
} from '../middlewares/auth.middleware.js';

import {
    autoriserRoles
} from '../middlewares/role.middleware.js';

const router = express.Router();

// Protection des routes

router.use(estAuthentifie);
router.use(autoriserRoles('ADMINISTRATEUR'));

const validationId = param('id').isInt({
    min: 1,
    max: 2147483647
});

const validationEtat = body('actif')
    .isString()
    .bail()
    .isIn(['true', 'false'])
    .withMessage('État invalide.');

const validationService = [
    body('code')
        .isString().bail()
        .trim()
        .toUpperCase()
        .matches(/^[A-Z0-9_-]{2,20}$/)
        .withMessage('Code du service invalide.'),

    body('nom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Nom du service invalide.'),

    body('description')
        .optional()
        .isString().bail()
        .trim()
        .isLength({ max: 2000 })
        .withMessage('Description trop longue.')
];

const validationCategorie = [
    body('nom')
        .isString().bail()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Nom de catégorie invalide.'),

    body('description')
        .optional()
        .isString().bail()
        .trim()
        .isLength({ max: 2000 })
        .withMessage('Description trop longue.'),

    body('idService')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Service invalide.')
        .toInt()
];

// ========================================
// ROUTES SERVICES
// ========================================

router.get(
    '/services',
    Organisation.afficherServices
);

router.post(
    '/services/creer',
    validationService,
    Organisation.ajouterService
);

router.get(
    '/services/:id/modifier',
    validationId,
    Organisation.afficherModificationService
);

router.post(
    '/services/:id/modifier',
    validationId,
    validationService,
    Organisation.enregistrerService
);

router.post(
    '/services/:id/etat',
    validationId,
    validationEtat,
    Organisation.modifierEtatService
);

// ========================================
// ROUTES CATEGORIES
// ========================================

router.get(
    '/categories',
    Organisation.afficherCategories
);

router.post(
    '/categories/creer',
    validationCategorie,
    Organisation.ajouterCategorie
);

router.get(
    '/categories/:id/modifier',
    validationId,
    Organisation.afficherModificationCategorie
);

router.post(
    '/categories/:id/modifier',
    validationId,
    validationCategorie,
    Organisation.enregistrerCategorie
);

router.post(
    '/categories/:id/etat',
    validationId,
    validationEtat,
    Organisation.modifierEtatCategorie
);

export default router;
