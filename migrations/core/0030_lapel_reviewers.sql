-- One row is one owner's individual grant to review. It counts only while its
-- operator is an active member; grant_id is new for every grant, so work shared
-- under an earlier grant never comes back with a later one.
CREATE TABLE lapel_reviewers (
 operator_id TEXT PRIMARY KEY REFERENCES oa_operators(id),
 granted_at INTEGER NOT NULL,
 grant_id TEXT UNIQUE NOT NULL
);
-- Accepting an invitation is the only change of status a grant survives. Every
-- other one ends it, whoever makes it: the reviewer list, the accounts routes,
-- the Business team, a scheduled policy or a restore.
CREATE TRIGGER lapel_end_reviewer_grant AFTER UPDATE OF status,role ON oa_operators
 WHEN OLD.role != NEW.role
  OR (OLD.status != NEW.status AND NOT (OLD.status='invited' AND NEW.status='active'))
 BEGIN DELETE FROM lapel_reviewers WHERE operator_id=NEW.id; END;
CREATE TRIGGER lapel_forget_reviewer_grant BEFORE DELETE ON oa_operators
 BEGIN DELETE FROM lapel_reviewers WHERE operator_id=OLD.id; END;
