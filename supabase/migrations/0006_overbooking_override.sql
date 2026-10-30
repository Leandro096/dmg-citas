-- 0006: sobreturno. La doctora (permiso appointments:override) puede poner más de una cita en el mismo horario.
-- Las citas marcadas is_overbook quedan fuera de la restricción anti-solapamiento; el resto sigue protegido.

ALTER TABLE appointments ADD COLUMN is_overbook BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE appointments DROP CONSTRAINT appointments_no_overlap;
ALTER TABLE appointments
    ADD CONSTRAINT appointments_no_overlap
    EXCLUDE USING gist (tstzrange(start_time, end_time) WITH &&)
    WHERE (status <> 'CANCELLED' AND deleted_at IS NULL AND NOT is_overbook);

-- Permiso nuevo, solo para el rol DOCTOR.
INSERT INTO permissions (code, description) VALUES
('appointments:override', 'Permite agendar más de una cita en el mismo horario (sobreturno)');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'DOCTOR' AND p.code = 'appointments:override';

-- Reserva atómica con parámetro de sobreturno.
DROP FUNCTION IF EXISTS book_appointment(UUID, TEXT, TEXT, TEXT, TEXT, TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE, TEXT, DECIMAL, TIMESTAMP WITH TIME ZONE);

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
    p_expires TIMESTAMP WITH TIME ZONE,
    p_override BOOLEAN DEFAULT false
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

    -- Sin sobreturno, el EXCLUDE constraint lanza 23P01 si el horario ya está tomado.
    INSERT INTO appointments (patient_id, appointment_type, start_time, end_time, status, channel, reservation_amount, expires_at, is_overbook)
    VALUES (v_patient.id, p_type, p_start, p_end, 'PENDING_INFO', p_channel, p_amount, p_expires, COALESCE(p_override, false))
    RETURNING * INTO v_appt;

    RETURN QUERY SELECT v_appt.id, v_patient.id, v_appt.upload_token, v_patient.full_name, v_patient.email, v_patient.phone;
END;
$$;

REVOKE ALL ON FUNCTION book_appointment FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION book_appointment TO service_role;
