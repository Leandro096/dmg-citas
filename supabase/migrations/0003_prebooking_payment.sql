-- 0003: flujo de pre-reserva (el personal agenda -> la paciente completa datos -> paga la reserva),
-- catálogo de cuentas bancarias, citas de 1 hora.

-- 1. CITAS: nuevos estados + datos de la reserva
ALTER TABLE appointments DROP CONSTRAINT appointments_status_check;
ALTER TABLE appointments
    ADD CONSTRAINT appointments_status_check
    CHECK (status IN ('PENDING_INFO', 'PENDING_PAYMENT', 'CONFIRMED', 'CANCELLED', 'COMPLETED'));

ALTER TABLE appointments
    ADD COLUMN channel VARCHAR(10) NOT NULL DEFAULT 'WHATSAPP' CHECK (channel IN ('WHATSAPP', 'EMAIL')),
    ADD COLUMN reservation_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN payment_status VARCHAR(10) NOT NULL DEFAULT 'NONE' CHECK (payment_status IN ('NONE', 'SUBMITTED', 'VERIFIED')),
    ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE NULL;

-- Las citas ya existentes se consideran pagadas/confirmadas.
UPDATE appointments SET payment_status = 'VERIFIED' WHERE status IN ('CONFIRMED', 'COMPLETED');

-- 2. PACIENTES: el correo es opcional (se puede contactar solo por WhatsApp)
ALTER TABLE patients ALTER COLUMN email DROP NOT NULL;

-- 3. DOCUMENTOS: analíticas vs. comprobante de pago
ALTER TABLE appointment_documents
    ADD COLUMN kind VARCHAR(20) NOT NULL DEFAULT 'LAB' CHECK (kind IN ('LAB', 'PAYMENT_RECEIPT'));

-- 4. CATÁLOGO DE CUENTAS BANCARIAS
CREATE TABLE bank_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bank_name VARCHAR(100) NOT NULL,
    holder_name VARCHAR(150) NOT NULL,
    id_number VARCHAR(30) NOT NULL,          -- cédula o RNC del titular
    account_number VARCHAR(40) NOT NULL,
    account_type VARCHAR(10) NOT NULL CHECK (account_type IN ('AHORROS', 'CORRIENTE')),
    currency VARCHAR(3) NOT NULL DEFAULT 'DOP' CHECK (currency IN ('DOP', 'USD')),
    notes TEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    sort_order INT NOT NULL DEFAULT 0,
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;

-- 5. CITAS DE 1 HORA
UPDATE doctor_profile SET slot_duration_min = 60;

-- 6. RESERVA ATÓMICA (pre-reserva): paciente existente (por id) o nueva + cita pendiente.
DROP FUNCTION IF EXISTS book_appointment(BOOLEAN, TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT,
    TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE, TEXT, TEXT);

CREATE OR REPLACE FUNCTION book_appointment(
    p_patient_id UUID,
    p_full_name TEXT,
    p_email TEXT,
    p_phone TEXT,
    p_type TEXT,
    p_start TIMESTAMP WITH TIME ZONE,
    p_end TIMESTAMP WITH TIME ZONE,
    p_channel TEXT,
    p_amount DECIMAL,
    p_expires TIMESTAMP WITH TIME ZONE
) RETURNS TABLE (appointment_id UUID, patient_id UUID, upload_token UUID, patient_name TEXT, patient_email TEXT, patient_phone TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
    v_patient patients%ROWTYPE;
    v_appt appointments%ROWTYPE;
BEGIN
    -- Libera los horarios de pre-reservas vencidas (la paciente no completó el pago a tiempo).
    UPDATE appointments SET status = 'CANCELLED'
     WHERE status IN ('PENDING_INFO', 'PENDING_PAYMENT') AND expires_at IS NOT NULL AND expires_at < now();

    IF p_patient_id IS NOT NULL THEN
        SELECT * INTO v_patient FROM patients WHERE id = p_patient_id AND deleted_at IS NULL FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'PATIENT_NOT_FOUND' USING ERRCODE = 'P0002';
        END IF;
    ELSE
        IF p_email IS NOT NULL THEN
            SELECT * INTO v_patient FROM patients WHERE lower(email) = lower(p_email) AND deleted_at IS NULL FOR UPDATE;
        END IF;
        IF v_patient.id IS NULL THEN
            INSERT INTO patients (full_name, email, phone) VALUES (p_full_name, p_email, p_phone)
            RETURNING * INTO v_patient;
        END IF;
    END IF;

    -- El EXCLUDE constraint lanza 23P01 si el horario ya está tomado.
    INSERT INTO appointments (patient_id, appointment_type, start_time, end_time, status, channel, reservation_amount, expires_at)
    VALUES (v_patient.id, p_type, p_start, p_end, 'PENDING_INFO', p_channel, p_amount, p_expires)
    RETURNING * INTO v_appt;

    RETURN QUERY SELECT v_appt.id, v_patient.id, v_appt.upload_token, v_patient.full_name, v_patient.email, v_patient.phone;
END;
$$;

REVOKE ALL ON FUNCTION book_appointment FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION book_appointment TO service_role;
