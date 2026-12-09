
import bcrypt from 'bcrypt';
import { validationResult } from 'express-validator';

import {
    obtenirProfil,
    modifierProfil,
    obtenirMotDePasse,
    modifierMotDePasse
} from '../models/profil.model.js';

// Afficher le profil personnel

export const afficherProfil = async (req, res, next) => {

    try {

        const id = req.session.utilisateur.id_utilisateur;

        const profil = await obtenirProfil(id);

        if (!profil) {
            return res.status(404).send(
                'Profil introuvable.'
            );
        }

        const message = req.session.message || null;
        const erreur = req.session.erreur || null;

        delete req.session.message;
        delete req.session.erreur;

        res.render('profil/index', {
            titre: 'Mon profil',
            profil,
            message,
            erreur
        });

    } catch (error) {
        next(error);
    }
};

// Modifier les informations personnelles

export const enregistrerProfil = async (req, res, next) => {

    try {

        const validation = validationResult(req);

        if (!validation.isEmpty()) {

            req.session.erreur = validation
                .array()
                .map(e => e.msg)
                .join(' ');

            return res.redirect('/profil');
        }

        const id = req.session.utilisateur.id_utilisateur;

        const { nom, prenom, telephone } = req.body;

        await modifierProfil(id, {
            nom,
            prenom,
            telephone
        });

        req.session.message =
            'Profil modifié avec succès.';

        res.redirect('/profil');

    } catch (error) {
        next(error);
    }
};

// Modifier le mot de passe

export const changerMotDePasse = async (req, res, next) => {

    try {

        const validation = validationResult(req);

        if (!validation.isEmpty()) {

            req.session.erreur = validation
                .array()
                .map(e => e.msg)
                .join(' ');

            return res.redirect('/profil');
        }

        const id = req.session.utilisateur.id_utilisateur;

        const {
            ancienMotDePasse,
            nouveauMotDePasse
        } = req.body;

        const hashActuel = await obtenirMotDePasse(id);

        if (!hashActuel) {
            return res.status(403).send(
                'Compte indisponible.'
            );
        }

        const motDePasseValide = await bcrypt.compare(
            ancienMotDePasse,
            hashActuel
        );

        if (!motDePasseValide) {

            req.session.erreur =
                'Le mot de passe actuel est incorrect.';

            return res.redirect('/profil');
        }

        const motDePasseIdentique = await bcrypt.compare(
            nouveauMotDePasse,
            hashActuel
        );

        if (motDePasseIdentique) {

            req.session.erreur =
                'Le nouveau mot de passe doit être différent de l’ancien.';

            return res.redirect('/profil');
        }

        const nouveauHash = await bcrypt.hash(
            nouveauMotDePasse,
            12
        );

        const modification = await modifierMotDePasse(
            id,
            hashActuel,
            nouveauHash
        );

        if (!modification) {

            req.session.erreur =
                'Modification impossible. Veuillez réessayer.';

            return res.redirect('/profil');
        }

        // Renouveler la session et exiger une nouvelle connexion

        req.session.regenerate((error) => {

            if (error) return next(error);

            req.session.message =
                'Mot de passe modifié. Veuillez vous reconnecter.';

            req.session.save((error) => {

                if (error) return next(error);

                res.redirect('/connexion');
            });
        });

    } catch (error) {
        next(error);
    }
};
