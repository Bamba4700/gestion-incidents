
export const afficherAccueil = (req, res) => {
    res.render('index', {
        titre: 'Gestion des incidents et réclamations',
        nomEntreprise: 'Entreprise multiservice'
    });
};
