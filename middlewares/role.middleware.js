
export const autoriserRoles = (...rolesAutorises) => {
    return (req, res, next) => {

        const utilisateur = req.session.utilisateur;

        if (!utilisateur) {
            return res.redirect('/connexion');
        }

        if (!rolesAutorises.includes(utilisateur.role)) {
            return res.status(403).send(
                'Accès interdit : permissions insuffisantes.'
            );
        }

        next();
    };
};
