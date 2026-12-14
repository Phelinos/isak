ALTER TABLE poems ADD COLUMN category TEXT NOT NULL DEFAULT 'poems' CHECK (category IN ('poems','fiction'));
