
import express from 'express';
import { afficherAccueil } from '../controllers/home.controller.js';

const router = express.Router();

router.get('/', afficherAccueil);

export default router;
