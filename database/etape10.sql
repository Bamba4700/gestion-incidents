BEGIN;
CREATE INDEX IF NOT EXISTS idx_notifications_dest_lue ON notifications(id_destinataire,lue,date_creation DESC);
CREATE INDEX IF NOT EXISTS idx_commentaires_ticket ON commentaires(id_ticket,date_creation);
-- Les destinataires sont limités aux participants et administrateurs habilités.
CREATE OR REPLACE FUNCTION notifier_ticket(p_ticket integer,p_auteur integer,p_titre text,p_message text)
RETURNS void LANGUAGE sql AS $$
 INSERT INTO notifications(titre,message,id_destinataire,id_ticket)
 SELECT p_titre,p_message,u.id_utilisateur,t.id_ticket
 FROM tickets t JOIN categories c USING(id_categorie) JOIN services s ON s.id_service=c.id_service
 CROSS JOIN utilisateurs u JOIN roles r ON r.id_role=u.id_role
 WHERE t.id_ticket=p_ticket AND u.actif AND u.id_utilisateur<>p_auteur AND (
 u.id_utilisateur=t.id_declarant OR
 (r.nom='ADMINISTRATEUR' AND (s.code<>'RH' OR c.circuit='TECHNIQUE' OR u.autorise_rh)) OR
 EXISTS (SELECT 1 FROM affectations a WHERE a.id_ticket=t.id_ticket AND (a.date_fin IS NULL OR (t.statut='CLOTURE' AND a.id_affectation=(SELECT max(z.id_affectation) FROM affectations z WHERE z.id_ticket=t.id_ticket))) AND (
 (r.nom='TECHNICIEN' AND c.circuit='TECHNIQUE' AND a.id_technicien=u.id_utilisateur) OR
 (r.nom='SUPERVISEUR' AND a.id_superviseur=u.id_utilisateur AND (s.code<>'RH' OR c.circuit='TECHNIQUE' OR EXISTS(SELECT 1 FROM services rh WHERE rh.id_service=u.id_service AND rh.code='RH'))))))
$$;
CREATE OR REPLACE FUNCTION notification_statut() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 -- L'affectation est notifiée séparément, y compris la réaffectation.
 IF NEW.nouveau_statut <> 'AFFECTE' THEN
 PERFORM notifier_ticket(NEW.id_ticket,NEW.id_utilisateur,'Suivi du ticket', CASE NEW.nouveau_statut WHEN 'RESOLU' THEN 'Travaux terminés : validation attendue.' WHEN 'CLOTURE' THEN 'Ticket validé et terminé.' ELSE 'Nouveau statut : '||NEW.nouveau_statut END);
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION notification_affectation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM notifier_ticket(NEW.id_ticket,NEW.id_responsable,'Affectation','Une équipe a été désignée pour le ticket.'); RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION notification_commentaire() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM notifier_ticket(NEW.id_ticket,NEW.id_auteur,'Nouveau commentaire','Un commentaire a été ajouté au ticket.'); RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_notification_statut ON historique_statuts;
CREATE TRIGGER trg_notification_statut AFTER INSERT ON historique_statuts FOR EACH ROW EXECUTE FUNCTION notification_statut();
DROP TRIGGER IF EXISTS trg_notification_affectation ON affectations;
CREATE TRIGGER trg_notification_affectation AFTER INSERT ON affectations FOR EACH ROW EXECUTE FUNCTION notification_affectation();
DROP TRIGGER IF EXISTS trg_notification_commentaire ON commentaires;
CREATE TRIGGER trg_notification_commentaire AFTER INSERT ON commentaires FOR EACH ROW EXECUTE FUNCTION notification_commentaire();
COMMIT;
