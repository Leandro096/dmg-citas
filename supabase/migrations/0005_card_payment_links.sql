-- 0005: enlaces de pago con tarjeta (Billet) por cita.
-- Se crean a mano en Billet al agendar la cita y vencen a las 24 h, así que viven en la cita (no en la configuración).

ALTER TABLE appointments
    ADD COLUMN card_reservation_url TEXT NULL,
    ADD COLUMN card_full_url TEXT NULL;
