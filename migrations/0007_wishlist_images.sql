-- newer steam games keep their art under a hashed path, so the image url
-- can't be guessed from the app id. store the one the store api gives us.
ALTER TABLE steam_wishlist ADD COLUMN image TEXT;
