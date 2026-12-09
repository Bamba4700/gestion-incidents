
import bcrypt from 'bcrypt';
import { validationResult } from 'express-validator';

import {
    trouverParEmail,
    trouverParId,
    obtenirServices,
    creerUtilisateur,
    enregistrerConnexion
} from '../models/utilisateur.model.js';

// Afficher le formulaire d'inscription

export const afficherInscription = async (req, res, next) => {
    try {
        const services = await obtenirServices();

        res.render('auth/inscription', {
            titre: 'Inscription',
            services,
            erreurs: [],
            donnees: {}
        });

    } catch (error) {
        next(error);
    }
};

// Traiter l'inscription

export const inscription = async (req, res, next) => {
    try {
        const validation = validationResult(req);

       const donnees = {
            nom: req.body.nom,
            prenom: req.body.prenom,
            email: req.body.email,
            idService: req.body.idService
        };

        const services = await obtenirServices();

        const afficherErreur = (erreurs) => {
            return res.status(400).render('auth/inscription', {
                titre: 'Inscription',
                services,
                erreurs,
                donnees
            });
        };

        if (!validation.isEmpty()) {
            return afficherErreur(
                validation.array().map(e => e.msg)
            );
        }

        const compteExistant = await trouverParEmail(
            donnees.email
        );

        if (compteExistant) {
            return afficherErreur([
                'Impossible de créer ce compte avec ces informations.'
            ]);
        }

        const motDePasseHashe = await bcrypt.hash(
            req.body.motDePasse,
            12
        );

        try {
            const utilisateur = await creerUtilisateur({
                ...donnees,
                motDePasse: motDePasseHashe
            });

            if (!utilisateur) {
                return afficherErreur([
                    'Le service sélectionné est invalide.'
                ]);
            }

        } catch (error) {
            if (error.code === '23505') {
                return afficherErreur([
                    'Impossible de créer ce compte avec ces informations.'
                ]);
            }

            throw error;
        }

        req.session.message =
            'Inscription réussie. Votre compte doit être activé par un administrateur.';

        req.session.save((error) => {
            if (error) return next(error);

            res.redirect('/connexion');
        });

    } catch (error) {
        next(error);
    }
};

// Afficher le formulaire de connexion

export const afficherConnexion = (req, res) => {

    const message = req.session.message || null;

    delete req.session.message;

    res.render('auth/connexion', {
        titre: 'Connexion',
        erreurs: [],
        message,
        email: ''
    });
};

// Traiter la connexion

export const connexion = async (req, res, next) => {
    try {
        const validation = validationResult(req);

        const afficherErreur = (erreurs) => {
            return res.status(400).render('auth/connexion', {
                titre: 'Connexion',
                erreurs,
                message: null,
                email: req.body.email || ''
            });
        };

        if (!validation.isEmpty()) {
            return afficherErreur(
                validation.array().map(e => e.msg)
            );
        }

        const { email, motDePasse } = req.body;

        const utilisateur = await trouverParEmail(email);

        if (!utilisateur) {
            return afficherErreur([
                'Adresse électronique ou mot de passe incorrect.'
            ]);
        }

        const motDePasseValide = await bcrypt.compare(
            motDePasse,
            utilisateur.mot_de_passe
        );

        if (!motDePasseValide) {
            return afficherErreur([
                'Adresse électronique ou mot de passe incorrect.'
            ]);
        }

        if (!utilisateur.actif) {
            return afficherErreur([
                'Votre compte est désactivé ou en attente de validation.'
            ]);
        }

        await enregistrerConnexion(
            utilisateur.id_utilisateur
        );

        const profil = await trouverParId(
            utilisateur.id_utilisateur
        );

        if (!profil || !profil.actif) {
            return afficherErreur([
                'Ce compte ne peut pas se connecter.'
            ]);
        }

        // Renouvellement de la session apres connexion

        req.session.regenerate((error) => {
            if (error) return next(error);

            req.session.utilisateur = profil;

            req.session.save((error) => {
                if (error) return next(error);

                res.redirect('/dashboard');
            });
        });

    } catch (error) {
        next(error);
    }
};

// Deconnexion

export const deconnexion = (req, res, next) => {

    req.session.destroy((error) => {
        if (error) return next(error);

        res.clearCookie('gestion_incidents.sid', {
            path: '/'
        });

        res.redirect('/connexion');
    });
};

// Afficher le tableau de bord

export const afficherDashboard = (req, res) => {

    res.render('dashboard', {
        titre: 'Tableau de bord'
    });
};
