import pool from '../config/database.js';
import {PRIORITES} from './ticket.model.js';
const fail=m=>{throw Object.assign(new Error(m),{metier:true});};
const ouverts=['AFFECTE','EN_COURS','EN_ATTENTE'];
function droits(u,t,a){
 const sensible=t.code==='RH'&&t.circuit!=='TECHNIQUE';
 const responsable=u.role==='ADMINISTRATEUR'&&(!sensible||t.admin_rh);
 const superviseur=u.role==='SUPERVISEUR'&&a?.id_superviseur===u.id_utilisateur&&(!sensible||t.superviseur_rh);
 const technicien=u.role==='TECHNICIEN'&&t.circuit==='TECHNIQUE'&&a?.id_technicien===u.id_utilisateur;
 return {responsable,superviseur,technicien,traitant:technicien||(superviseur&&t.circuit==='ADMINISTRATIF'),declarant:t.id_declarant===u.id_utilisateur};
}
const contexteSQL=`SELECT t.*,c.id_service,c.nom AS categorie,c.circuit,c.id_specialite,s.code,sp.nom AS specialite,
 EXISTS(SELECT 1 FROM utilisateurs x WHERE x.id_utilisateur=$2 AND x.autorise_rh) AS admin_rh,
 EXISTS(SELECT 1 FROM utilisateurs x JOIN services y USING(id_service) WHERE x.id_utilisateur=$2 AND y.code='RH') AS superviseur_rh
 FROM tickets t JOIN categories c USING(id_categorie) JOIN services s ON s.id_service=c.id_service LEFT JOIN specialites sp USING(id_specialite) WHERE t.id_ticket=$1`;
const affectSQL=`SELECT a.*,u.nom,u.prenom,r.nom AS responsable_nom,r.prenom AS responsable_prenom, sup.nom AS superviseur_nom,sup.prenom AS superviseur_prenom FROM affectations a LEFT JOIN utilisateurs u ON u.id_utilisateur=a.id_technicien JOIN utilisateurs r ON r.id_utilisateur=a.id_responsable LEFT JOIN utilisateurs sup ON sup.id_utilisateur=a.id_superviseur WHERE a.id_ticket=$1 ORDER BY a.id_affectation DESC`;
const techSQL=`SELECT u.id_utilisateur,u.nom,u.prenom,u.matricule FROM utilisateurs u JOIN roles r USING(id_role) JOIN technicien_specialites ts USING(id_utilisateur) JOIN specialites sp USING(id_specialite) WHERE r.nom='TECHNICIEN' AND u.actif AND sp.actif AND ts.id_specialite=$1`;
const supSQL=`SELECT u.id_utilisateur,u.nom,u.prenom,u.matricule FROM utilisateurs u JOIN roles r USING(id_role) JOIN services s USING(id_service) WHERE r.nom='SUPERVISEUR' AND u.actif AND (NOT $1::boolean OR s.code='RH')`;
export async function contexteIntervention(u,id){
 const t=(await pool.query(contexteSQL,[id,u.id_utilisateur])).rows[0];if(!t)return null;
 const affectations=(await pool.query(affectSQL,[id])).rows;
 const active=affectations.find(a=>!a.date_fin), d=droits(u,t,active);
 if(!active&&t.statut==='CLOTURE'&&affectations.length){const ancien=droits(u,t,affectations[0]);d.superviseur=ancien.superviseur;d.technicien=ancien.technicien;}
 if(!d.responsable&&!d.superviseur&&!d.technicien&&!d.declarant)return null;
 const interventions=(await pool.query(`SELECT i.*,a.id_technicien,u.nom,u.prenom FROM interventions i JOIN affectations a USING(id_affectation) JOIN utilisateurs u ON u.id_utilisateur=a.id_technicien WHERE a.id_ticket=$1 ORDER BY i.id_intervention DESC`,[id])).rows;
 const techniciens=d.responsable&&t.circuit==='TECHNIQUE'?(await pool.query(techSQL+' ORDER BY u.nom,u.prenom',[t.id_specialite])).rows:[];
 const superviseurs=d.responsable?(await pool.query(supSQL+' ORDER BY u.nom,u.prenom',[t.code==='RH'&&t.circuit!=='TECHNIQUE'])).rows:[];
 return {droits:d,active,equipe:active||(t.statut==='CLOTURE'?affectations[0]:null),affectations,interventions,techniciens,superviseurs,specialite:t.specialite,circuit:t.circuit};
}
export async function agir(u,id,action,b){const client=await pool.connect();try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(902026)');
 const t=(await client.query(contexteSQL+' FOR UPDATE OF t',[id,u.id_utilisateur])).rows[0];if(!t)fail('Ticket introuvable.');
 const a=(await client.query('SELECT * FROM affectations WHERE id_ticket=$1 AND date_fin IS NULL FOR UPDATE',[id])).rows[0];
 const d=droits(u,t,a);if(!d.responsable&&!d.superviseur&&!d.technicien&&!d.declarant)fail('Action interdite.');
 const statut=t.statut;const motif=b.motif||null;
 const exiger=(condition,message='Action interdite pour ce rôle ou ce statut.')=>{if(!condition)fail(message);};
 const sansIntervention=async()=>{const r=await client.query(`SELECT 1 FROM interventions i JOIN affectations a USING(id_affectation) WHERE a.id_ticket=$1 AND i.date_fin IS NULL`,[id]);exiger(!r.rowCount,'Terminez les interventions ouvertes avant cette action.');};
 const fermerAffectation=async()=>{if(a)await client.query('UPDATE affectations SET date_fin=NOW() WHERE id_affectation=$1',[a.id_affectation]);};
 const changer=async(nouveau,raison,solution=null)=>{await client.query(`UPDATE tickets SET statut=$2::varchar,date_modification=NOW(),solution=CASE WHEN $2='RESOLU' THEN $3::text WHEN $2='CLOTURE' THEN solution ELSE NULL END,date_resolution=CASE WHEN $2='RESOLU' THEN NOW() WHEN $2='CLOTURE' THEN date_resolution ELSE NULL END,date_cloture=CASE WHEN $2='CLOTURE' THEN NOW() ELSE NULL END WHERE id_ticket=$1`,[id,nouveau,solution]);if(nouveau!==statut)await client.query('INSERT INTO historique_statuts(ancien_statut,nouveau_statut,motif,id_ticket,id_utilisateur) VALUES($1,$2,$3,$4,$5)',[statut,nouveau,raison,id,u.id_utilisateur]);};
 switch(action){
 case 'affecter':{
 exiger(d.responsable&&['NOUVEAU',...ouverts].includes(statut));await sansIntervention();exiger(['TECHNIQUE','ADMINISTRATIF'].includes(t.circuit),'Catégorie non configurée.');
 const sup=await client.query(supSQL+' AND u.id_utilisateur=$2 FOR SHARE OF u',[t.code==='RH'&&t.circuit!=='TECHNIQUE',b.idSuperviseur]);exiger(sup.rowCount,'Sélectionnez un superviseur actif et habilité.');
 let tech=null;
 if(t.circuit==='TECHNIQUE'){const r=await client.query(techSQL+' AND u.id_utilisateur=$2 FOR SHARE OF u,ts,sp',[t.id_specialite,b.idTechnicien]);exiger(r.rowCount,'Technicien indisponible ou compétence non adaptée.');tech=b.idTechnicien;}
 exiger(!a||a.id_technicien!==tech||a.id_superviseur!==b.idSuperviseur,'Cette équipe est déjà affectée.');
 await fermerAffectation();await client.query('INSERT INTO affectations(id_ticket,id_technicien,id_responsable,id_superviseur,motif) VALUES($1,$2,$3,$4,$5)',[id,tech,u.id_utilisateur,b.idSuperviseur,motif]);
 if(PRIORITES.includes(b.priorite))await client.query('UPDATE tickets SET priorite=$2 WHERE id_ticket=$1',[id,b.priorite]);await changer('AFFECTE',motif||'Affectation du ticket');break;}
 case 'priorite':exiger(d.responsable&&['NOUVEAU',...ouverts].includes(statut)&&PRIORITES.includes(b.priorite));await client.query('UPDATE tickets SET priorite=$2,date_modification=NOW() WHERE id_ticket=$1',[id,b.priorite]);break;
 case 'prendre':exiger(d.traitant&&statut==='AFFECTE');await changer('EN_COURS','Prise en charge');break;
 case 'attendre':exiger(d.traitant&&statut==='EN_COURS'&&motif);await changer('EN_ATTENTE',motif);break;
 case 'reprendre':exiger(d.traitant&&statut==='EN_ATTENTE');await changer('EN_COURS','Reprise du traitement');break;
 case 'intervention':exiger(d.technicien&&statut==='EN_COURS'&&b.titre&&b.description);await client.query('INSERT INTO interventions(titre,description,id_affectation) VALUES($1,$2,$3)',[b.titre,b.description,a.id_affectation]);break;
 case 'finaliser':{
 exiger(d.technicien&&statut==='EN_COURS'&&b.resultat,'Travaux ou résultat manquant.');
 const ouverts=await client.query('SELECT id_intervention FROM interventions WHERE id_affectation=$1 AND date_fin IS NULL',[a.id_affectation]);
 if(ouverts.rowCount){await client.query('UPDATE interventions SET resultat=$2,date_fin=NOW() WHERE id_affectation=$1 AND date_fin IS NULL',[a.id_affectation,b.resultat]);}
 else if(b.titre&&b.description){await client.query('INSERT INTO interventions(titre,description,resultat,date_fin,id_affectation) VALUES($1,$2,$3,NOW(),$4)',[b.titre,b.description,b.resultat,a.id_affectation]);}else{const ancien=await client.query('SELECT 1 FROM interventions WHERE id_affectation=$1 AND date_fin IS NOT NULL',[a.id_affectation]);exiger(ancien.rowCount,'Renseignez le titre et les travaux réalisés.');}
 await sansIntervention();await changer('RESOLU','Travaux terminés, transmis au superviseur',b.resultat);break;}
 case 'terminer':{exiger(d.technicien&&['EN_COURS','EN_ATTENTE'].includes(statut)&&b.resultat);const r=await client.query('UPDATE interventions SET resultat=$3,date_fin=NOW() WHERE id_intervention=$1 AND id_affectation=$2 AND date_fin IS NULL',[b.idIntervention,a.id_affectation,b.resultat]);exiger(r.rowCount,'Intervention introuvable ou déjà terminée.');const reste=await client.query('SELECT 1 FROM interventions WHERE id_affectation=$1 AND date_fin IS NULL',[a.id_affectation]);if(!reste.rowCount){await sansIntervention();await changer('RESOLU','Travaux terminés, transmis au superviseur',b.resultat);}break;}
 case 'resoudre':exiger(d.traitant&&t.circuit==='ADMINISTRATIF'&&statut==='EN_COURS'&&b.solution);await sansIntervention();await changer('RESOLU','Résolution proposée',b.solution);break;
 case 'cloturer':exiger(((d.superviseur&&t.circuit==='TECHNIQUE')||(d.responsable&&t.circuit==='ADMINISTRATIF'))&&statut==='RESOLU');await sansIntervention();await fermerAffectation();await changer('CLOTURE',motif||'Solution validée et dossier terminé');
 break;
 case 'rouvrir':exiger(((statut==='RESOLU'&&((d.superviseur&&t.circuit==='TECHNIQUE')||(d.responsable&&t.circuit==='ADMINISTRATIF')))||(statut==='CLOTURE'&&d.responsable))&&motif);await changer(a?'EN_COURS':'NOUVEAU',motif);break;
 case 'rejeter':exiger(d.responsable&&statut==='NOUVEAU'&&motif);await changer('REJETE',motif);break;
 case 'reexaminer':exiger(d.responsable&&statut==='REJETE'&&motif);await changer('NOUVEAU',motif);break;
 default:fail('Action inconnue.');
 }
 await client.query('UPDATE tickets SET date_modification=NOW() WHERE id_ticket=$1',[id]);await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}}
