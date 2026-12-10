import {commentaires} from '../models/communication.model.js';
import { validationResult } from 'express-validator';
import {contexteIntervention} from '../models/intervention.model.js';
import * as Ticket from '../models/ticket.model.js';
import { stockerPieces,supprimerPieces,dossierUploads } from '../middlewares/upload.middleware.js';
const user=req=>req.session.utilisateur;
const options={types:Ticket.TYPES,statuts:Ticket.STATUTS,priorites:Ticket.PRIORITES};
const entier=v=>typeof v==='string' && /^\d{1,10}$/.test(v) && Number(v)>0 && Number(v)<=2147483647 ? Number(v):null;
const texte=v=>typeof v==='string'?v.trim().slice(0,150):'';
const choix=(v,arr)=>arr.includes(v)?v:'';
export async function liste(req,res,next){try{
 const f={espace:req.query.espace==='archives'?'archives':'actifs',recherche:texte(req.query.recherche),type:choix(req.query.type,Ticket.TYPES),statut:choix(req.query.statut,Ticket.STATUTS),priorite:choix(req.query.priorite,Ticket.PRIORITES),categorie:entier(req.query.categorie)||''};
 const [resultat,categories]=await Promise.all([Ticket.listerTickets(user(req),f,entier(req.query.page)||1),Ticket.categoriesActives()]);
 res.render('tickets/index',{titre:f.espace==='archives'?'Archives des tickets':'Incidents et réclamations',...resultat,categories,f,...options});
}catch(e){next(e);}}
async function formulaire(req,res,id,donnees,erreurs=[],status=200){const [categories,services]=await Promise.all([Ticket.categoriesActives(),Ticket.servicesActifs()]);return res.status(status).render('tickets/formulaire',{titre:id?'Modifier le ticket':'Nouveau ticket',id,donnees,categories,services,erreurs,...options});}
export async function nouveau(req,res,next){try{await formulaire(req,res,null,{idServiceConcerne:user(req).id_service});}catch(e){next(e);}}
export async function modifier(req,res,next){try{const id=entier(req.params.id);const t=id&&await Ticket.trouverTicket(user(req),id);if(!t)return res.status(404).send('Ticket introuvable.');if(t.id_declarant!==user(req).id_utilisateur||t.statut!=='NOUVEAU')return res.status(403).send('Modification interdite.');await formulaire(req,res,id,{...t,idCategorie:t.id_categorie,idServiceConcerne:t.id_service_concerne});}catch(e){next(e);}}
export async function enregistrer(req,res,next){let fichiers=[];let valide=false;const id=req.params.id?entier(req.params.id):null;try{
 if(req.params.id&&!id)return res.status(404).send('Ticket introuvable.');
 if(id){const t=await Ticket.trouverTicket(user(req),id);if(!t)return res.status(404).send('Ticket introuvable.');if(t.id_declarant!==user(req).id_utilisateur||t.statut!=='NOUVEAU')return res.status(403).send('Modification interdite.');}
 const d={type:req.body.type,titre:req.body.titre,description:req.body.description,localisation:req.body.localisation,idCategorie:req.body.idCategorie,idServiceConcerne:req.body.idServiceConcerne};
 const erreurs=validationResult(req);if(!erreurs.isEmpty())return await formulaire(req,res,id,d,erreurs.array().map(e=>e.msg),400);
 fichiers=await stockerPieces(req.files);
 const t=id?(await Ticket.modifierTicket(user(req),id,d,fichiers),{id_ticket:id}):await Ticket.creerTicket(user(req),d,fichiers);
 valide=true;res.redirect(303,`/tickets/${t.id_ticket}`);
}catch(e){if(!valide)await supprimerPieces(fichiers);if(e.metier){try{return await formulaire(req,res,id,req.body,[e.message],400);}catch(err){return next(err);}}next(e);}}
export async function detail(req,res,next){try{const id=entier(req.params.id);const d=id&&await Ticket.detailsTicket(user(req),id);if(!d)return res.status(404).send('Ticket introuvable.');const suivi=await contexteIntervention(user(req),id);if(!suivi)return res.status(404).send('Ticket introuvable.');const message=req.session.messageIntervention||null, erreur=req.session.erreurIntervention||null;delete req.session.messageIntervention;delete req.session.erreurIntervention;res.render('tickets/detail',{titre:d.ticket.reference,...d,suivi,message,erreur,commentaires:await commentaires(user(req),id)});}catch(e){next(e);}}
export async function telecharger(req,res,next){try{const id=entier(req.params.id);const p=id&&await Ticket.trouverPiece(user(req),id);if(!p||! /^[a-f0-9-]{36}\.(png|jpg|pdf)$/.test(p.nom_stockage))return res.status(404).send('Fichier introuvable.');res.set('X-Content-Type-Options','nosniff');res.set('Cache-Control','private, no-store');res.download(p.nom_stockage,p.nom_original,{root:dossierUploads,dotfiles:'deny'},e=>{if(e){if(res.headersSent)return next(e);res.status(e.code==='ENOENT'?404:500).send('Fichier indisponible.');}});}catch(e){next(e);}}
