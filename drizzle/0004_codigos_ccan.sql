-- El centro cultural pasó a llamarse Antu Newen: los códigos de ubicación
-- cambian de prefijo (CCVA-L-001 → CCAN-L-001, CCVA-Z-001 → CCAN-Z-001).
-- search_text es una columna generada y se recalcula sola.
UPDATE "items"
SET "location_code" = 'CCAN-' || substring("location_code" from 6),
    "updated_at" = now()
WHERE "location_code" LIKE 'CCVA-%';
