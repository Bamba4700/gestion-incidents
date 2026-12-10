
import { trouverParId } from '../models/utilisateur.model.js';

// Charger et verifier la session de l'utilisateur

export const chargerUtilisateur = async (req, res, next) => {

    try {

        // Empecher la conservation des pages privees
        // dans le cache du navigateur

        res.setHeader(
            'Cache-Control',
            'no-store, no-cache, must-revalidate, private'
        );

        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');

        res.locals.utilisateur = null;

        if (!req.session?.utilisateur) {
            return next();
        }

        const idUtilisateur =
            req.session.utilisateur.id_utilisateur;

        // Verification de l'identifiant de session

        if (
            !Number.isSafeInteger(Number(idUtilisateur)) ||
            Number(idUtilisateur) <= 0
        ) {

            return req.session.destroy((error) => {

                if (error) return next(error);

                res.clearCookie('gestion_incidents.sid', {
                    path: '/'
                });

                return res.redirect('/connexion');

            });

        }

        // Recuperation du compte dans PostgreSQL

        const utilisateur = await trouverParId(idUtilisateur);

        // Verification de l'identite et de l'etat du compte

        if (
            !utilisateur ||
            !utilisateur.actif ||
            Number(utilisateur.id_utilisateur) !==
            Number(idUtilisateur)
        ) {

            return req.session.destroy((error) => {

                if (error) return next(error);

                res.clearCookie('gestion_incidents.sid', {
                    path: '/'
                });

                return res.redirect('/connexion');

            });

        }

        // Mettre a jour la session uniquement si necessaire

        if (
            JSON.stringify(req.session.utilisateur) !==
            JSON.stringify(utilisateur)
        ) {

            req.session.utilisateur = utilisateur;

        }

        res.locals.utilisateur = utilisateur;

        next();

    } catch (error) {

        next(error);

    }

};

// Exiger une authentification

export const estAuthentifie = (req, res, next) => {

    if (
        !req.session?.utilisateur ||
        !res.locals.utilisateur
    ) {

        return res.redirect('/connexion');

    }

    next();

};

// Reserver certaines pages aux visiteurs

export const estVisiteur = (req, res, next) => {

    if (
        req.session?.utilisateur &&
        res.locals.utilisateur
    ) {

        return res.redirect('/dashboard');

    }

    next();

};
