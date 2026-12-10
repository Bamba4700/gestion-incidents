
import express from 'express';

const router = express.Router();

router.get('/', (req, res) => {

    if (req.session?.utilisateur) {
        return res.redirect('/dashboard');
    }

    return res.redirect('/connexion');

});

export default router;
