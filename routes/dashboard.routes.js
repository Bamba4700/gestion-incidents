import express from 'express';
import { estAuthentifie } from '../middlewares/auth.middleware.js';
import { statistiques } from '../models/dashboard.model.js';
const router=express.Router();
router.get('/',estAuthentifie,async(req,res,next)=>{
 try {const stats=await statistiques(res.locals.utilisateur);res.render('dashboard',{titre:'Tableau de bord',stats});}catch(e){next(e);}
});
export default router;
