-- Point storefront WhatsApp ordering and support links at CHAP's official number.
UPDATE "Setting"
SET "value" = jsonb_set("value", '{whatsappNumber}', to_jsonb('254729396174'::text), true)
WHERE "key" = 'store';

UPDATE "Setting"
SET "value" = jsonb_set("value", '{supportPhone}', to_jsonb('+254 729 396 174'::text), true)
WHERE "key" = 'store';
