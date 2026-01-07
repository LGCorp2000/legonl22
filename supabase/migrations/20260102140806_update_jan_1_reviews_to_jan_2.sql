/*
  # Update January 1st Reviews to January 2nd

  Updates all reviews with created_at date of January 1, 2026 to January 2, 2026
  while preserving the original time component.
*/

UPDATE product_reviews
SET created_at = created_at + INTERVAL '1 day'
WHERE DATE(created_at) = '2026-01-01';