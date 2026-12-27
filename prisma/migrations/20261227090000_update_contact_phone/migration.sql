-- Update CHAP's storefront support & WhatsApp contact to the new official number.
UPDATE "Setting"
SET "value" = jsonb_set("value", '{whatsappNumber}', to_jsonb('254707485955'::text), true)
WHERE "key" = 'store';

UPDATE "Setting"
SET "value" = jsonb_set("value", '{supportPhone}', to_jsonb('+254 707 485 955'::text), true)
WHERE "key" = 'store';
