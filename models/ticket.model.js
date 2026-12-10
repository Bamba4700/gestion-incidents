import pool from '../config/database.js';

export const TYPES = ['INCIDENT','RECLAMATION'];
export const STATUTS = ['NOUVEAU','AFFECTE','EN_COURS','EN_ATTENTE','RESOLU','CLOTURE','REJETE'];
export const PRIORITES = ['FAIBLE','NORMALE','HAUTE','CRITIQUE'];
// Les paramètres $1, $2, $3 représentent toujours le compte courant.
const identite = u => [u.id_utilisateur,u.role,u.id_service];
const jointures = `FROM tickets t JOIN categories c ON c.id_categorie=t.id_categorie
 JOIN services s ON s.id_service=c.id_service JOIN services lieu ON lieu.id_service=t.id_service_concerne
 JOIN utilisateurs d ON d.id_utilisateur=t.id_declarant`;
const sensible = `(s.code='RH' AND c.circuit IS DISTINCT FROM 'TECHNIQUE')`;
const acces = `(t.id_declarant=$1
 OR ($2='ADMINISTRATEUR' AND (NOT ${sensible} OR EXISTS (SELECT 1 FROM utilisateurs x WHERE x.id_utilisateur=$1 AND x.autorise_rh)))
 OR ($2='SUPERVISEUR' AND (NOT ${sensible} OR EXISTS (SELECT 1 FROM services rh WHERE rh.id_service=$3 AND rh.code='RH')) AND EXISTS (SELECT 1 FROM affectations a WHERE a.id_ticket=t.id_ticket AND a.id_superviseur=$1 AND (a.date_fin IS NULL OR (t.statut='CLOTURE' AND a.id_affectation=(SELECT max(z.id_affectation) FROM affectations z WHERE z.id_ticket=t.id_ticket)))))
 OR ($2='TECHNICIEN' AND c.circuit='TECHNIQUE' AND EXISTS (SELECT 1 FROM affectations a WHERE a.id_ticket=t.id_ticket AND a.id_technicien=$1 AND (a.date_fin IS NULL OR (t.statut='CLOTURE' AND a.id_affectation=(SELECT max(z.id_affectation) FROM affectations z WHERE z.id_ticket=t.id_ticket))))))`;
const champs = `t.*, c.nom AS categorie, c.circuit, lieu.nom AS service, s.nom AS service_responsable, d.nom AS declarant_nom, d.prenom AS declarant_prenom`;
export const categoriesActives = async () => (await pool.query(`SELECT c.id_categorie,c.nom,c.circuit,s.nom AS service FROM categories c JOIN services s USING(id_service) LEFT JOIN specialites sp USING(id_specialite) WHERE c.actif AND ((c.circuit='TECHNIQUE' AND sp.actif) OR (c.circuit='ADMINISTRATIF' AND s.actif)) ORDER BY c.nom`)).rows;
export const servicesActifs = async () => (await pool.query('SELECT id_service,nom FROM services WHERE actif ORDER BY nom')).rows;
export async function listerTickets(u,f,page) {
 const valeurs=identite(u), conditions=[acces, f.espace==='archives'?"t.statut IN ('CLOTURE','REJETE')":"t.statut NOT IN ('CLOTURE','REJETE')"];
 for (const [cle,col] of [['type','type'],['statut','statut'],['priorite','priorite'],['categorie','id_categorie']]) {
  if(f[cle]) { valeurs.push(f[cle]); conditions.push(`t.${col}=$${valeurs.length}`); }
 }
 if(f.recherche){ valeurs.push('%'+f.recherche+'%'); conditions.push(`(t.reference ILIKE $${valeurs.length} OR t.titre ILIKE $${valeurs.length})`); }
 const where=' WHERE '+conditions.join(' AND ');
 const count=await pool.query('SELECT count(*)::int AS total '+jointures+where,valeurs);
 const total=count.rows[0].total, pages=Math.max(1,Math.ceil(total/15));
 page=Math.min(page,pages);
 valeurs.push(15,(page-1)*15);
 const {rows}=await pool.query(`SELECT ${champs} ${jointures}${where} ORDER BY t.date_creation DESC,t.id_ticket DESC LIMIT $${valeurs.length-1} OFFSET $${valeurs.length}`,valeurs);
 return {tickets:rows,total,pages,page};
}
export async function trouverTicket(u,id){
 const {rows}=await pool.query(`SELECT ${champs} ${jointures} WHERE ${acces} AND t.id_ticket=$4`,[...identite(u),id]);
 return rows[0];
}
export async function detailsTicket(u,id){
 const ticket=await trouverTicket(u,id); if(!ticket)return null;
 const [pieces,historique]=await Promise.all([
 pool.query('SELECT id_piece_jointe,nom_original,taille,type_mime FROM pieces_jointes WHERE id_ticket=$1 ORDER BY id_piece_jointe',[id]),
 pool.query(`SELECT h.*,u.nom,u.prenom FROM historique_statuts h JOIN utilisateurs u USING(id_utilisateur) WHERE h.id_ticket=$1 ORDER BY h.date_changement,h.id_historique`,[id])]);
 return {ticket,pieces:pieces.rows,historique:historique.rows};
}
export async function trouverPiece(u,id){
 const {rows}=await pool.query(`SELECT p.* ${jointures} JOIN pieces_jointes p ON p.id_ticket=t.id_ticket WHERE ${acces} AND p.id_piece_jointe=$4`,[...identite(u),id]); return rows[0];
}
const erreur = message => Object.assign(new Error(message),{metier:true});
async function transaction(fn){const client=await pool.connect();try{await client.query('BEGIN');const r=await fn(client);await client.query('COMMIT');return r;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}}
async function verifierCategorie(client,d){
 const r=await client.query(`SELECT c.circuit FROM categories c JOIN services s USING(id_service) LEFT JOIN specialites sp USING(id_specialite) WHERE c.id_categorie=$1 AND c.actif AND ((c.circuit='TECHNIQUE' AND sp.actif) OR (c.circuit='ADMINISTRATIF' AND s.actif)) FOR SHARE OF c,s`,[d.idCategorie]);
 if(!r.rowCount)throw erreur('Catégorie indisponible ou non configurée.');
 if(r.rows[0].circuit==='ADMINISTRATIF' && d.type!=='RECLAMATION')throw erreur('Cette catégorie est réservée aux réclamations administratives.');
 const lieu=await client.query('SELECT 1 FROM services WHERE id_service=$1 AND actif FOR SHARE',[d.idServiceConcerne]);if(!lieu.rowCount)throw erreur('Service concerné indisponible.');
}
async function ajouterPieces(client,id,u,fichiers){for(const f of fichiers){await client.query(`INSERT INTO pieces_jointes(nom_original,nom_stockage,chemin,type_mime,taille,id_ticket,id_utilisateur) VALUES($1,$2,$3,$4,$5,$6,$7)`,[f.nomOriginal,f.nomStockage,f.nomStockage,f.mime,f.taille,id,u.id_utilisateur]);}}
export async function creerTicket(u,d,fichiers){return transaction(async client=>{
 await verifierCategorie(client,d);
 const {rows}=await client.query(`INSERT INTO tickets(type,titre,description,localisation,id_declarant,id_categorie,id_service_concerne) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id_ticket,reference`,[d.type,d.titre,d.description,d.localisation||null,u.id_utilisateur,d.idCategorie,d.idServiceConcerne]);
 const t=rows[0]; await ajouterPieces(client,t.id_ticket,u,fichiers);
 await client.query(`INSERT INTO historique_statuts(nouveau_statut,id_ticket,id_utilisateur,motif) VALUES('NOUVEAU',$1,$2,'Création du ticket')`,[t.id_ticket,u.id_utilisateur]);return t;
});}
export async function modifierTicket(u,id,d,fichiers){return transaction(async client=>{
 const r=await client.query(`SELECT id_ticket FROM tickets WHERE id_ticket=$1 AND id_declarant=$2 AND statut='NOUVEAU' FOR UPDATE`,[id,u.id_utilisateur]);
 if(!r.rowCount)throw erreur('Ce ticket ne peut plus être modifié.');
 const a=await client.query('SELECT 1 FROM affectations WHERE id_ticket=$1',[id]);if(a.rowCount)throw erreur('Ce ticket a déjà été affecté.');
 await verifierCategorie(client,d);
 const n=await client.query('SELECT count(*)::int AS n FROM pieces_jointes WHERE id_ticket=$1',[id]);if(n.rows[0].n+fichiers.length>10)throw erreur('Maximum 10 pièces jointes par ticket.');
 await client.query(`UPDATE tickets SET type=$2,titre=$3,description=$4,localisation=$5,id_categorie=$6,id_service_concerne=$7,service_estime=false,date_modification=NOW() WHERE id_ticket=$1`,[id,d.type,d.titre,d.description,d.localisation||null,d.idCategorie,d.idServiceConcerne]);
 await ajouterPieces(client,id,u,fichiers);
});}

export { identite, jointures, acces };
