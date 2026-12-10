import express from 'express';
import pool from '../config/database.js';
import {estAuthentifie} from '../middlewares/auth.middleware.js';
import {autoriserRoles} from '../middlewares/role.middleware.js';
const router=express.Router();
router.use(estAuthentifie,autoriserRoles('ADMINISTRATEUR'));
const id=v=>{const n=Number(v);return typeof v==='string'&&/^\d+$/.test(v)&&Number.isInteger(n)&&n>0&&n<=2147483647?n:null;};
const fail=m=>{throw Object.assign(new Error(m),{metier:true});};
async function tx(fn){const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(902026)');await fn(c);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}}
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.metier){req.session.erreur=e.message;return res.redirect(303,'/admin/competences');}next(e);}};
router.get('/competences',wrap(async(req,res)=>{
 const [tech,skills,cats]=await Promise.all([
 pool.query(`SELECT u.id_utilisateur,u.nom,u.prenom,u.matricule,u.actif,ARRAY(SELECT id_specialite FROM technicien_specialites WHERE id_utilisateur=u.id_utilisateur) AS specialites FROM utilisateurs u JOIN roles r USING(id_role) WHERE r.nom='TECHNICIEN' ORDER BY u.nom,u.prenom`),
 pool.query('SELECT * FROM specialites ORDER BY code'),
 pool.query(`SELECT c.*,s.nom AS service FROM categories c JOIN services s USING(id_service) ORDER BY c.nom`)]);
 const message=req.session.message||null,erreur=req.session.erreur||null;delete req.session.message;delete req.session.erreur;
 res.render('competences/index',{titre:'Compétences et catégories',techniciens:tech.rows,specialites:skills.rows,categories:cats.rows,message,erreur});
}));
router.post('/competences/technicien/:id',wrap(async(req,res)=>{
 const uid=id(req.params.id);const raw=req.body.specialites??[];const ids=(Array.isArray(raw)?raw:[raw]).map(id);if(!uid||ids.includes(null)||new Set(ids).size!==ids.length||ids.length>100)fail('Compétences invalides.');
 await tx(async c=>{
 const u=await c.query(`SELECT u.id_utilisateur FROM utilisateurs u JOIN roles r USING(id_role) WHERE u.id_utilisateur=$1 AND r.nom='TECHNICIEN' FOR UPDATE OF u`,[uid]);if(!u.rowCount)fail('Technicien introuvable.');
 const sp=await c.query('SELECT id_specialite FROM specialites WHERE actif AND id_specialite=ANY($1::int[])',[ids]);if(sp.rowCount!==ids.length)fail('Compétence indisponible.');
 const a=await c.query(`SELECT 1 FROM affectations a JOIN tickets t USING(id_ticket) JOIN categories c USING(id_categorie) WHERE a.id_technicien=$1 AND a.date_fin IS NULL AND (c.id_specialite IS NULL OR NOT(c.id_specialite=ANY($2::int[])))`,[uid,ids]);if(a.rowCount)fail('Une affectation active exige une compétence que vous retirez.');
 await c.query('DELETE FROM technicien_specialites WHERE id_utilisateur=$1',[uid]);await c.query('INSERT INTO technicien_specialites SELECT $1, unnest($2::int[])',[uid,ids]);
 });req.session.message='Compétences enregistrées.';res.redirect(303,'/admin/competences');
}));
router.post('/competences/categorie/:id',wrap(async(req,res)=>{
 const cid=id(req.params.id),circuit=req.body.circuit,sp=circuit==='TECHNIQUE'?id(req.body.idSpecialite):null;
 if(!cid||!['TECHNIQUE','ADMINISTRATIF'].includes(circuit)||(circuit==='TECHNIQUE'&&!sp))fail('Configuration invalide.');
 await tx(async c=>{
 const cat=(await c.query('SELECT * FROM categories WHERE id_categorie=$1 FOR UPDATE',[cid])).rows[0];if(!cat)fail('Catégorie introuvable.');
 if(cat.circuit===circuit&&cat.id_specialite===sp)return;
 const a=await c.query('SELECT 1 FROM tickets WHERE id_categorie=$1 AND ($2::boolean OR statut NOT IN (\'NOUVEAU\',\'REJETE\'))',[cid,cat.circuit!==null]);if(a.rowCount)fail('Catégorie déjà utilisée dans un traitement : créez une nouvelle catégorie pour modifier son circuit.');
 if(sp&&!(await c.query('SELECT 1 FROM specialites WHERE id_specialite=$1 AND actif',[sp])).rowCount)fail('Compétence indisponible.');
 await c.query('UPDATE categories SET circuit=$2,id_specialite=$3 WHERE id_categorie=$1',[cid,circuit,sp]);
 });req.session.message='Catégorie configurée.';res.redirect(303,'/admin/competences');
}));
// Remplacer les actions de configuration des comptes, sans modifier la liste existante.
const compteSQL=`SELECT u.id_utilisateur,u.nom,u.prenom,u.email,u.id_role,u.id_service,u.actif,r.nom AS role,
 ARRAY(SELECT id_specialite FROM technicien_specialites WHERE id_utilisateur=u.id_utilisateur) AS specialites
 FROM utilisateurs u JOIN roles r USING(id_role) WHERE u.id_utilisateur=$1`;
const occupation=async(c,uid)=>(await c.query('SELECT 1 FROM affectations WHERE date_fin IS NULL AND (id_technicien=$1 OR id_superviseur=$1)',[uid])).rowCount>0;
const wrapCompte=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){if(e.metier){req.session.erreur=e.message;return res.redirect(303,'/admin/utilisateurs');}next(e);}};
router.get('/utilisateurs/:id/modifier',wrapCompte(async(req,res)=>{
 const uid=id(req.params.id);if(!uid)return res.status(400).send('Identifiant invalide.');
 const [u,roles,services,sp]=await Promise.all([pool.query(compteSQL,[uid]),pool.query('SELECT id_role,nom FROM roles ORDER BY id_role'),pool.query('SELECT id_service,nom FROM services WHERE actif ORDER BY nom'),pool.query('SELECT * FROM specialites WHERE actif ORDER BY code')]);
 const compte=u.rows[0];if(!compte)return res.status(404).send('Compte introuvable.');if(compte.role==='ADMINISTRATEUR')return res.status(403).send('Compte protégé.');
 res.render('utilisateurs/modifier',{titre:'Modifier un utilisateur',compte,roles:roles.rows,services:services.rows,specialites:sp.rows});
}));
router.post('/utilisateurs/:id/modifier',wrapCompte(async(req,res)=>{
 const uid=id(req.params.id),rid=id(req.body.idRole),sid=id(req.body.idService);const raw=req.body.specialites??[];const ids=(Array.isArray(raw)?raw:[raw]).map(id);
 if(!uid||!rid||!sid||ids.includes(null)||new Set(ids).size!==ids.length||ids.length>100)fail('Configuration invalide.');
 await tx(async c=>{
 const u=(await c.query(compteSQL+' FOR UPDATE OF u',[uid])).rows[0];if(!u||u.role==='ADMINISTRATEUR')fail('Compte introuvable ou protégé.');
 const role=(await c.query('SELECT nom FROM roles WHERE id_role=$1',[rid])).rows[0];if(!role||!(await c.query('SELECT 1 FROM services WHERE id_service=$1 AND actif FOR SHARE',[sid])).rowCount)fail('Rôle ou service invalide.');
 const occ=await occupation(c,uid);if(occ&&(u.id_role!==rid||u.id_service!==sid))fail('Terminez ou réaffectez les tickets actifs avant de modifier ce compte.');
 const competences=role.nom==='TECHNICIEN'?ids:[];
 if(role.nom==='TECHNICIEN'&&!competences.length)fail('Sélectionnez au moins une compétence technique.');
 if((await c.query('SELECT 1 FROM specialites WHERE actif AND id_specialite=ANY($1::int[])',[competences])).rowCount!==competences.length)fail('Compétence invalide.');
 if(occ&&(await c.query(`SELECT 1 FROM affectations a JOIN tickets t USING(id_ticket) JOIN categories cat USING(id_categorie) WHERE a.id_technicien=$1 AND a.date_fin IS NULL AND (cat.id_specialite IS NULL OR NOT(cat.id_specialite=ANY($2::int[])))`,[uid,competences])).rowCount)fail('Une affectation active nécessite une compétence que vous retirez.');
 await c.query('UPDATE utilisateurs SET id_role=$2,id_service=$3 WHERE id_utilisateur=$1',[uid,rid,sid]);
 await c.query('DELETE FROM technicien_specialites WHERE id_utilisateur=$1',[uid]);
 await c.query('INSERT INTO technicien_specialites SELECT $1,unnest($2::int[])',[uid,competences]);
 });req.session.message='Compte et compétences modifiés avec succès.';res.redirect(303,'/admin/utilisateurs');
}));
router.post('/utilisateurs/:id/etat',wrapCompte(async(req,res)=>{
 const uid=id(req.params.id);if(!uid||!['true','false'].includes(req.body.actif))fail('État invalide.');const actif=req.body.actif==='true';
 await tx(async c=>{
 const u=(await c.query(compteSQL+' FOR UPDATE OF u',[uid])).rows[0];if(!u||u.role==='ADMINISTRATEUR')fail('Compte introuvable ou protégé.');
 if(!actif&&await occupation(c,uid))fail('Réaffectez les tickets actifs avant de désactiver ce compte.');
 if(actif&&!(await c.query('SELECT 1 FROM services WHERE id_service=$1 AND actif FOR SHARE',[u.id_service])).rowCount)fail('Service inactif.');
 if(actif&&u.role==='TECHNICIEN'&&!(await c.query('SELECT 1 FROM technicien_specialites ts JOIN specialites sp USING(id_specialite) WHERE ts.id_utilisateur=$1 AND sp.actif',[uid])).rowCount)fail('Attribuez au moins une compétence au technicien avant de l’activer.');
 await c.query('UPDATE utilisateurs SET actif=$2 WHERE id_utilisateur=$1',[uid,actif]);
 });req.session.message=actif?'Compte activé avec succès.':'Compte désactivé avec succès.';res.redirect(303,'/admin/utilisateurs');
}));
export default router;
