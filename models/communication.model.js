import pool from '../config/database.js';
import {identite,jointures,acces} from './ticket.model.js';
export async function commentaires(u,id){
 return (await pool.query(`SELECT co.*,a.nom,a.prenom ${jointures} JOIN commentaires co ON co.id_ticket=t.id_ticket JOIN utilisateurs a ON a.id_utilisateur=co.id_auteur WHERE ${acces} AND t.id_ticket=$4 ORDER BY co.date_creation,co.id_commentaire`,[...identite(u),id])).rows;
}
export async function commenter(u,id,contenu){
 const client=await pool.connect();try{await client.query('BEGIN');
 await client.query('SELECT pg_advisory_xact_lock(902026)');
 const r=await client.query(`SELECT t.id_ticket ${jointures} WHERE ${acces} AND t.id_ticket=$4 AND t.statut NOT IN ('CLOTURE','REJETE') FOR UPDATE OF t`,[...identite(u),id]);
 if(!r.rowCount){await client.query('ROLLBACK');return false;}
 await client.query('INSERT INTO commentaires(contenu,id_ticket,id_auteur) VALUES($1,$2,$3)',[contenu,id,u.id_utilisateur]);await client.query('COMMIT');return true;
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}
const visible=`FROM notifications n JOIN (SELECT t.id_ticket,t.reference ${jointures} WHERE ${acces}) v ON v.id_ticket=n.id_ticket WHERE n.id_destinataire=$1`;
export async function nonLues(u){return (await pool.query(`SELECT count(*)::int AS n ${visible} AND NOT n.lue`,identite(u))).rows[0].n;}
export async function notifications(u,page){const total=(await pool.query(`SELECT count(*)::int AS n ${visible}`,identite(u))).rows[0].n;const pages=Math.max(1,Math.ceil(total/30));page=Math.min(page,pages);const rows=(await pool.query(`SELECT n.*,v.reference ${visible} ORDER BY n.date_creation DESC,n.id_notification DESC LIMIT 30 OFFSET $4`,[...identite(u),(page-1)*30])).rows;return {notifications:rows,page,pages};}
export async function lire(u,id){const r=await pool.query(`UPDATE notifications SET lue=true,date_lecture=COALESCE(date_lecture,NOW()) WHERE id_notification IN (SELECT n.id_notification ${visible} AND n.id_notification=$4) RETURNING id_ticket`,[...identite(u),id]);return r.rows[0];}
export async function toutLire(u){await pool.query(`UPDATE notifications SET lue=true,date_lecture=COALESCE(date_lecture,NOW()) WHERE id_notification IN (SELECT n.id_notification ${visible} AND NOT n.lue)`,identite(u));}
