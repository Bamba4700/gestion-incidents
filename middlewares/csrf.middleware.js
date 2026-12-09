
import {
    randomBytes,
    timingSafeEqual
} from 'node:crypto';

export const protectionCSRF = (req, res, next) => {

    if (!req.session.csrfToken) {
        req.session.csrfToken =
            randomBytes(32).toString('hex');
    }

    res.locals.csrfToken = req.session.csrfToken;

    const methodesProtegees = [
        'POST',
        'PUT',
        'PATCH',
        'DELETE'
    ];

    if (!methodesProtegees.includes(req.method)) {
        return next();
    }

    const tokenRecu = req.body?._csrf;
    const tokenSession = req.session.csrfToken;

    if (typeof tokenRecu !== 'string') {
        return res.status(403).send(
            'Jeton de sécurité CSRF manquant.'
        );
    }

    const a = Buffer.from(tokenRecu);
    const b = Buffer.from(tokenSession);

    if (
        a.length !== b.length ||
        !timingSafeEqual(a, b)
    ) {
        return res.status(403).send(
            'Jeton de sécurité CSRF invalide.'
        );
    }

    next();
};
