-- The one reviewer a draft was shared with, by the grant they held when it arrived.
-- NULL means owner only, or everyone active then. It stays after that grant ends,
-- so the choice remains on record without reaching anyone new.
ALTER TABLE lapel_reviews ADD COLUMN reviewer_grant TEXT CHECK(reviewer_grant IS NULL OR sharing='reviewers');

CREATE TRIGGER lapel_review_grant_fixed
  BEFORE UPDATE OF reviewer_grant ON lapel_reviews
  BEGIN SELECT RAISE(ABORT,'review_text_fixed'); END;
