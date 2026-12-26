-- 0015: shed on dung sales (additive; existing sales keep NULL = not tied to a shed).
ALTER TABLE dung_sales ADD COLUMN IF NOT EXISTS shed TEXT;
