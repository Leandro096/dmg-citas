-- 0004: rechazar comprobante de pago (la paciente sube uno nuevo desde el mismo enlace).

ALTER TABLE appointments DROP CONSTRAINT appointments_payment_status_check;
ALTER TABLE appointments
    ADD CONSTRAINT appointments_payment_status_check
    CHECK (payment_status IN ('NONE', 'SUBMITTED', 'VERIFIED', 'REJECTED')),
    ADD COLUMN payment_note TEXT NULL; -- motivo del rechazo, visible para la paciente
