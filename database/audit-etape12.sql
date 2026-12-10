\pset pager off
BEGIN READ ONLY;
-- Tous les compteurs devraient être à zéro. Aucune donnée n'est modifiée.
SELECT 'Affectations multiples actives' AS controle, count(*) AS anomalies FROM (SELECT id_ticket FROM affectations WHERE date_fin IS NULL GROUP BY id_ticket HAVING count(*)>1) a
UNION ALL SELECT 'Ticket actif sans affectation',count(*) FROM tickets t WHERE t.statut IN ('AFFECTE','EN_COURS','EN_ATTENTE','RESOLU') AND NOT EXISTS(SELECT 1 FROM affectations a WHERE a.id_ticket=t.id_ticket AND a.date_fin IS NULL)
UNION ALL SELECT 'Ticket archive avec affectation active',count(*) FROM tickets t JOIN affectations a USING(id_ticket) WHERE t.statut IN ('CLOTURE','REJETE') AND a.date_fin IS NULL
UNION ALL SELECT 'Technicien actif affecte sans competence',count(*) FROM affectations a JOIN tickets t USING(id_ticket) JOIN categories c USING(id_categorie) LEFT JOIN utilisateurs u ON u.id_utilisateur=a.id_technicien LEFT JOIN roles r ON r.id_role=u.id_role WHERE a.date_fin IS NULL AND c.circuit='TECHNIQUE' AND (u.id_utilisateur IS NULL OR NOT u.actif OR r.nom<>'TECHNICIEN' OR NOT EXISTS(SELECT 1 FROM technicien_specialites ts JOIN specialites sp USING(id_specialite) WHERE ts.id_utilisateur=a.id_technicien AND ts.id_specialite=c.id_specialite AND sp.actif))
UNION ALL SELECT 'Superviseur actif manquant ou invalide',count(*) FROM affectations a LEFT JOIN utilisateurs u ON u.id_utilisateur=a.id_superviseur LEFT JOIN roles r ON r.id_role=u.id_role WHERE a.date_fin IS NULL AND (u.id_utilisateur IS NULL OR NOT u.actif OR r.nom<>'SUPERVISEUR')
UNION ALL SELECT 'Intervention ouverte sur ticket resolu ou archive',count(*) FROM interventions i JOIN affectations a USING(id_affectation) JOIN tickets t USING(id_ticket) WHERE i.date_fin IS NULL AND t.statut IN ('RESOLU','CLOTURE','REJETE')
UNION ALL SELECT 'Ticket termine sans solution ou date',count(*) FROM tickets WHERE statut='CLOTURE' AND (solution IS NULL OR btrim(solution)='' OR date_resolution IS NULL OR date_cloture IS NULL)
UNION ALL SELECT 'Notification incoherente',count(*) FROM notifications WHERE lue IS DISTINCT FROM (date_lecture IS NOT NULL)
UNION ALL SELECT 'Categorie active non configuree',count(*) FROM categories WHERE actif AND (circuit IS NULL OR (circuit='TECHNIQUE' AND id_specialite IS NULL));
ROLLBACK;
