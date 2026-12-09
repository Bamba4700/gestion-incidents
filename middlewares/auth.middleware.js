
import { trouverParId } from '../models/utilisateur.model.js';

// Charger les informations actuelles de l'utilisateur

export const chargerUtilisateur = async (req, res, next) => {
    try {
        res.locals.utilisateur = null;

        if (!req.session.utilisateur) {
            return next();
        }

        const utilisateur = await trouverParId(
            req.session.utilisateur.id_utilisateur
        );

        if (!utilisateur || !utilisateur.actif) {
            return req.session.destroy((error) => {
                if (error) return next(error);

                res.clearCookie('gestion_incidents.sid', {
                    path: '/'
                });

                return res.redirect('/connexion');
            });
        }

        req.session.utilisateur = utilisateur;
        res.locals.utilisateur = utilisateur;

        next();

    } catch (error) {
        next(error);
    }
};

// Exiger une authentification

export const estAuthentifie = (req, res, next) => {
    if (!req.session.utilisateur) {
        return res.redirect('/connexion');
    }

    next();
};

// Reserver certaines pages aux visiteurs

export const estVisiteur = (req, res, next) => {
    if (req.session.utilisateur) {
        return res.redirect('/dashboard');
    }

    next();
};
