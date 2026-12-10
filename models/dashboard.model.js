import pool from '../config/database.js';
import { identite, jointures, acces } from './ticket.model.js';

// Réutilise exactement le périmètre de consultation des tickets de l'étape 10.
export async function statistiques(u) {
  const scope = `WITH visibles AS (SELECT t.*, lieu.nom AS service, c.nom AS categorie ${jointures} WHERE ${acces})`;
  const p = identite(u);
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const query = async sql => (await client.query(scope + ' ' + sql,p)).rows;
    const [bilan] = await query(`SELECT count(*)::int AS total,
      count(*) FILTER(WHERE statut='NOUVEAU')::int AS nouveau,
      count(*) FILTER(WHERE statut='AFFECTE')::int AS affecte,
      count(*) FILTER(WHERE statut='EN_COURS')::int AS en_cours,
      count(*) FILTER(WHERE statut='EN_ATTENTE')::int AS attente,
      count(*) FILTER(WHERE statut='RESOLU')::int AS validation,
      count(*) FILTER(WHERE statut='CLOTURE')::int AS termine,
      count(*) FILTER(WHERE statut='REJETE')::int AS rejete,
      count(*) FILTER(WHERE statut NOT IN ('CLOTURE','REJETE'))::int AS actifs,
      round(avg(extract(epoch FROM (date_resolution-date_creation))/3600) FILTER(WHERE statut='CLOTURE'),1)::float AS delai
      FROM visibles`);
    const types = await query('SELECT type AS nom,count(*)::int AS nombre FROM visibles GROUP BY type ORDER BY type');
    const priorites = await query("SELECT priorite AS nom,count(*)::int AS nombre FROM visibles WHERE statut NOT IN ('CLOTURE','REJETE') GROUP BY priorite ORDER BY CASE priorite WHEN 'CRITIQUE' THEN 1 WHEN 'HAUTE' THEN 2 WHEN 'NORMALE' THEN 3 ELSE 4 END");
    const mois = await query(`SELECT to_char(m.debut,'MM/YYYY') AS nom,count(v.id_ticket)::int AS nombre FROM generate_series(date_trunc('month',CURRENT_DATE)-interval '5 months',date_trunc('month',CURRENT_DATE),interval '1 month') m(debut) LEFT JOIN visibles v ON v.date_creation>=m.debut AND v.date_creation<m.debut+interval '1 month' GROUP BY m.debut ORDER BY m.debut`);
    const recents = await query(`SELECT id_ticket,reference,titre,statut,priorite,service,date_creation FROM visibles ORDER BY date_creation DESC,id_ticket DESC LIMIT 8`);
    const services = u.role==='ADMINISTRATEUR' ? await query('SELECT service AS nom,count(*)::int AS nombre FROM visibles GROUP BY service ORDER BY nombre DESC,nom') : [];
    const performances = ['ADMINISTRATEUR','SUPERVISEUR'].includes(u.role) ? await query(`SELECT tech.prenom || ' ' || tech.nom AS nom, count(*)::int AS total,
      count(*) FILTER(WHERE v.statut='CLOTURE')::int AS termines,
      count(*) FILTER(WHERE v.statut NOT IN ('CLOTURE','REJETE'))::int AS actifs,
      round(avg(extract(epoch FROM (v.date_resolution-a.date_affectation))/3600) FILTER(WHERE v.statut='CLOTURE' AND v.date_resolution>=a.date_affectation),1)::float AS delai
      FROM visibles v JOIN LATERAL (SELECT * FROM affectations a WHERE a.id_ticket=v.id_ticket ORDER BY a.id_affectation DESC LIMIT 1) a ON true
      JOIN utilisateurs tech ON tech.id_utilisateur=a.id_technicien
      WHERE ($2='ADMINISTRATEUR' OR a.id_superviseur=$1) GROUP BY tech.id_utilisateur,tech.prenom,tech.nom ORDER BY termines DESC,nom`) : [];
    const categories = await query('SELECT categorie AS nom,count(*)::int AS nombre FROM visibles GROUP BY categorie ORDER BY nombre DESC,nom LIMIT 8');
    await client.query('COMMIT');
    return {bilan,types,priorites,mois,recents,services,performances,categories};
  } catch(e) { await client.query('ROLLBACK'); throw e; } finally {client.release();}
}
