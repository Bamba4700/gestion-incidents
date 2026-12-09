
import { validationResult } from 'express-validator';

import {
    listerUtilisateurs,
    obtenirStatistiques,
    obtenirUtilisateur,
    obtenirRoles,
    modifierEtatCompte,
    modifierUtilisateur
} from '../models/admin.model.js';

import {
    obtenirServices
} from '../models/utilisateur.model.js';

// Afficher les utilisateurs

export const afficherUtilisateurs = async (req, res, next) => {

    try {

        const recherche =
            typeof req.query.recherche === 'string'
                ? req.query.recherche.trim().slice(0, 100)
                : '';

        const [utilisateurs, statistiques] =
            await Promise.all([
                listerUtilisateurs(recherche),
                obtenirStatistiques()
            ]);

        const message = req.session.message || null;
        const erreur = req.session.erreur || null;

        delete req.session.message;
        delete req.session.erreur;

        res.render('utilisateurs/index', {
            titre: 'Gestion des utilisateurs',
            utilisateurs,
            statistiques,
            recherche,
            message,
            erreur
        });

    } catch (error) {
        next(error);
    }
};

// Activer ou desactiver un compte

export const changerEtatCompte = async (req, res, next) => {

    try {

        const validation = validationResult(req);

        if (!validation.isEmpty()) {
            return res.status(400).send(
                'Paramètres invalides.'
            );
        }

        const id = Number(req.params.id);
        const actif = req.body.actif === 'true';

        const modification = await modifierEtatCompte(
            id,
            actif
        );

        if (!modification) {

            req.session.erreur =
                'Ce compte est introuvable ou protégé.';

        } else {

            req.session.message = actif
                ? 'Compte activé avec succès.'
                : 'Compte désactivé avec succès.';

        }

        res.redirect('/admin/utilisateurs');

    } catch (error) {
        next(error);
    }
};

// Afficher le formulaire de modification

export const afficherModification = async (req, res, next) => {

    try {

        const validation = validationResult(req);

        if (!validation.isEmpty()) {
            return res.status(400).send(
                'Identifiant invalide.'
            );
        }

        const id = Number(req.params.id);

        const compte = await obtenirUtilisateur(id);

        if (!compte) {
            return res.status(404).send(
                'Utilisateur introuvable.'
            );
        }

        if (compte.role === 'ADMINISTRATEUR') {
            return res.status(403).send(
                'Ce compte administrateur est protégé.'
            );
        }

        const [roles, services] = await Promise.all([
            obtenirRoles(),
            obtenirServices()
        ]);

        res.render('utilisateurs/modifier', {
            titre: 'Modifier un utilisateur',
            compte,
            roles,
            services
        });

    } catch (error) {
        next(error);
    }
};

// Enregistrer les modifications

export const enregistrerModification = async (
    req,
    res,
    next
) => {

    try {

        const validation = validationResult(req);

        if (!validation.isEmpty()) {
            return res.status(400).send(
                'Les informations transmises sont invalides.'
            );
        }

        const id = Number(req.params.id);
        const idRole = Number(req.body.idRole);
        const idService = Number(req.body.idService);

        const modification = await modifierUtilisateur(
            id,
            idRole,
            idService
        );

        if (!modification) {

            req.session.erreur =
                'Modification impossible : compte protégé, affectation active ou paramètres invalides.';

        } else {

            req.session.message =
                'Utilisateur modifié avec succès.';

        }

        res.redirect('/admin/utilisateurs');

    } catch (error) {
        next(error);
    }
};
