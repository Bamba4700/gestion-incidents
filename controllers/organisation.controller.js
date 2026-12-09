
import { validationResult } from 'express-validator';
import * as Organisation from '../models/organisation.model.js';
import { obtenirServices } from '../models/utilisateur.model.js';

// Gestion des messages temporaires

const obtenirMessages = (req) => {
    const message = req.session.message || null;
    const erreur = req.session.erreur || null;

    delete req.session.message;
    delete req.session.erreur;

    return { message, erreur };
};

// Gestion des erreurs de validation

const verifierValidation = (req, res, destination) => {
    const validation = validationResult(req);

    if (!validation.isEmpty()) {
        req.session.erreur = validation
            .array()
            .map(e => e.msg)
            .join(' ');

        res.redirect(destination);
        return false;
    }

    return true;
};

// Gestion des erreurs PostgreSQL

const traiterErreur = (error, req, res, next, destination) => {
    if (error.code === '23505') {
        req.session.erreur =
            'Cette valeur existe déjà dans la base de données.';

        return res.redirect(destination);
    }

    next(error);
};

// ========================================
// SERVICES
// ========================================

export const afficherServices = async (req, res, next) => {
    try {
        const services = await Organisation.listerServices();

        res.render('services/index', {
            titre: 'Gestion des services',
            services,
            ...obtenirMessages(req)
        });

    } catch (error) {
        next(error);
    }
};

export const ajouterService = async (req, res, next) => {
    const destination = '/admin/services';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        await Organisation.creerService(req.body);

        req.session.message = 'Service créé avec succès.';
        res.redirect(destination);

    } catch (error) {
        traiterErreur(error, req, res, next, destination);
    }
};

export const afficherModificationService = async (req, res, next) => {
    try {
        if (!validationResult(req).isEmpty()) {
            return res.status(400).send('Identifiant invalide.');
        }

        const service = await Organisation.trouverService(
            Number(req.params.id)
        );

        if (!service) {
            return res.status(404).send('Service introuvable.');
        }

        res.render('services/modifier', {
            titre: 'Modifier un service',
            service,
            ...obtenirMessages(req)
        });

    } catch (error) {
        next(error);
    }
};

export const enregistrerService = async (req, res, next) => {
    const destination = '/admin/services';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        const modifie = await Organisation.modifierService(
            Number(req.params.id),
            req.body
        );

        if (modifie) {
            req.session.message = 'Service modifié avec succès.';
        } else {
            req.session.erreur = 'Service introuvable.';
        }

        res.redirect(destination);

    } catch (error) {
        traiterErreur(error, req, res, next, destination);
    }
};

export const modifierEtatService = async (req, res, next) => {
    const destination = '/admin/services';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        const actif = req.body.actif === 'true';

        const modifie = await Organisation.changerEtatService(
            Number(req.params.id),
            actif
        );

        if (modifie) {
            req.session.message = actif
                ? 'Service activé avec succès.'
                : 'Service désactivé avec succès.';
        } else {
            req.session.erreur =
                'Service introuvable ou désactivation impossible : vérifiez les employés, catégories et tickets.';
        }

        res.redirect(destination);

    } catch (error) {
        next(error);
    }
};

// ========================================
// CATEGORIES
// ========================================

export const afficherCategories = async (req, res, next) => {
    try {
        const [categories, services] = await Promise.all([
            Organisation.listerCategories(),
            obtenirServices()
        ]);

        res.render('categories/index', {
            titre: 'Gestion des catégories',
            categories,
            services,
            ...obtenirMessages(req)
        });

    } catch (error) {
        next(error);
    }
};

export const ajouterCategorie = async (req, res, next) => {
    const destination = '/admin/categories';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        const cree = await Organisation.creerCategorie(req.body);

        if (cree) {
            req.session.message = 'Catégorie créée avec succès.';
        } else {
            req.session.erreur =
                'Le service sélectionné est invalide ou inactif.';
        }

        res.redirect(destination);

    } catch (error) {
        traiterErreur(error, req, res, next, destination);
    }
};

export const afficherModificationCategorie = async (
    req, res, next
) => {
    try {
        if (!validationResult(req).isEmpty()) {
            return res.status(400).send('Identifiant invalide.');
        }

        const [categorie, services] = await Promise.all([
            Organisation.trouverCategorie(Number(req.params.id)),
            Organisation.listerServices()
        ]);

        if (!categorie) {
            return res.status(404).send('Catégorie introuvable.');
        }

        res.render('categories/modifier', {
            titre: 'Modifier une catégorie',
            categorie,
            services: services.filter(s =>
                s.actif || s.id_service === categorie.id_service
            ),
            ...obtenirMessages(req)
        });

    } catch (error) {
        next(error);
    }
};

export const enregistrerCategorie = async (req, res, next) => {
    const destination = '/admin/categories';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        const modifie = await Organisation.modifierCategorie(
            Number(req.params.id),
            req.body
        );

        if (modifie) {
            req.session.message = 'Catégorie modifiée avec succès.';
        } else {
            req.session.erreur =
                'Modification impossible : service invalide ou catégorie déjà utilisée par des tickets.';
        }

        res.redirect(destination);

    } catch (error) {
        traiterErreur(error, req, res, next, destination);
    }
};

export const modifierEtatCategorie = async (req, res, next) => {
    const destination = '/admin/categories';

    try {
        if (!verifierValidation(req, res, destination)) {
            return;
        }

        const actif = req.body.actif === 'true';

        const modifie = await Organisation.changerEtatCategorie(
            Number(req.params.id),
            actif
        );

        if (modifie) {
            req.session.message = actif
                ? 'Catégorie activée avec succès.'
                : 'Catégorie désactivée avec succès.';
        } else {
            req.session.erreur =
                'Catégorie introuvable ou service responsable inactif.';
        }

        res.redirect(destination);

    } catch (error) {
        next(error);
    }
};
