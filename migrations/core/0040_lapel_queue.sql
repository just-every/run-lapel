-- Lapel's review queue (src/lapel/queue). One row is one immutable revision of
-- one prepared text; a changed text is a new row naming the row it replaces.
-- All timestamps are epoch milliseconds. Expiry is read from expires_at, never stored.
CREATE TABLE lapel_reviews (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  source_id TEXT NOT NULL,
  revision TEXT NOT NULL,
  -- UNIQUE: a review is replaced at most once, so a chain never forks.
  previous_id TEXT UNIQUE REFERENCES lapel_reviews(id),
  channel TEXT NOT NULL CHECK(channel IN ('email','post','reply','dm')),
  venue TEXT NOT NULL,
  context TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  sharing TEXT NOT NULL CHECK(sharing IN ('owner','reviewers')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
  -- 1 when the source chose expires_at, 0 when it took the default.
  expiry_chosen INTEGER NOT NULL CHECK(expiry_chosen IN (0,1)),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','returned','superseded','withdrawn')),
  decision TEXT CHECK(decision IN ('approve','return')),
  decision_reason TEXT CHECK(decision_reason IN ('offensive','unprofessional')),
  decision_note TEXT,
  decided_at INTEGER,
  decided_by TEXT,
  decided_name TEXT,
  outcome TEXT CHECK(outcome IN ('used','held','unknown')),
  outcome_at INTEGER,
  outcome_reference TEXT,
  UNIQUE(source,source_id,revision),
  CHECK(channel!='email' OR subject IS NOT NULL),
  CHECK((decision IS NULL)=(decided_at IS NULL) AND (decision IS NULL)=(decided_by IS NULL) AND (decision IS NULL)=(decided_name IS NULL)),
  CHECK((decision_reason IS NOT NULL)=(decision IS 'return')),
  CHECK(state!='approved' OR decision IS 'approve'),
  CHECK(state!='returned' OR decision IS 'return'),
  CHECK((outcome IS NULL)=(outcome_at IS NULL))
);
-- Each source item starts one chain.
CREATE UNIQUE INDEX lapel_reviews_first ON lapel_reviews(source,source_id) WHERE previous_id IS NULL;
CREATE INDEX lapel_reviews_state ON lapel_reviews(state,seq);

CREATE TRIGGER lapel_review_text_fixed
  BEFORE UPDATE OF id,source,source_id,revision,previous_id,channel,venue,context,subject,body,sharing,created_at,expires_at,expiry_chosen ON lapel_reviews
  BEGIN SELECT RAISE(ABORT,'review_text_fixed'); END;
CREATE TRIGGER lapel_review_decided_once
  BEFORE UPDATE OF decision,decision_reason,decision_note,decided_at,decided_by,decided_name ON lapel_reviews
  WHEN OLD.decision IS NOT NULL
  BEGIN SELECT RAISE(ABORT,'review_decided_once'); END;

-- Who a shared review was shown to: the reviewers active when it arrived, each by
-- the grant held then. A removed reviewer's grant is gone, and a new invitation is
-- a new grant, so neither matches an old row. Owners need no row.
CREATE TABLE lapel_review_readers (
  review_id TEXT NOT NULL REFERENCES lapel_reviews(id) ON DELETE CASCADE,
  operator_id TEXT NOT NULL,
  grant_id TEXT NOT NULL,
  PRIMARY KEY(review_id,operator_id)
) WITHOUT ROWID;
