-- Búsqueda sin importar tildes: unaccent('Poesía') = 'Poesia'.
-- unaccent es una extensión "trusted" desde PostgreSQL 13, así que el dueño
-- de la base (no hace falta superusuario) puede instalarla.
CREATE EXTENSION IF NOT EXISTS unaccent;
