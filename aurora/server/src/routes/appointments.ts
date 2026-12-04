import { Router } from 'express';
import { and, desc, eq, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { createCalendarEvent, deleteCalendarEvent } from '../calendar.ts';
import { db } from '../db/index.ts';
import { appointmentStatus, appointments, dentists, schedules, services, users, type AppointmentStatus } from '../db/schema.ts';
import { auth, me, role } from '../middleware/auth.ts';
import { httpError, isFuture, toId } from '../utils.ts';

const router = Router();

// users appears twice: once as the patient, once as the dentist's login account
const patient = alias(users, 'p');
const doctor = alias(users, 'du');

// Shared SELECT that returns appointments with patient, dentist, service and time.
function findAppointments(where?: SQL) {
  return db
    .select({
      appointment_id: appointments.appointment_id,
      status: appointments.status,
      created_at: appointments.created_at,
      patient_id: appointments.patient_id,
      patient_name: patient.name,
      patient_phone: patient.phone,
      schedule_id: schedules.schedule_id,
      schedule_date: schedules.schedule_date,
      start_time: schedules.start_time,
      end_time: schedules.end_time,
      dentist_id: dentists.dentist_id,
      doctor_name: doctor.name,
      service_id: services.service_id,
      service_name: services.name,
      price: services.price,
    })
    .from(appointments)
    .innerJoin(patient, eq(patient.user_id, appointments.patient_id))
    .innerJoin(schedules, eq(schedules.schedule_id, appointments.schedule_id))
    .innerJoin(dentists, eq(dentists.dentist_id, schedules.dentist_id))
    .innerJoin(doctor, eq(doctor.user_id, dentists.user_id))
    .innerJoin(services, eq(services.service_id, appointments.service_id))
    .where(where)
    .orderBy(desc(schedules.schedule_date), desc(schedules.start_time));
}

// POST /api/appointments  (patient or admin) -> book a slot
// body: { schedule_id, service_id, patient_id (admin only) }
router.post('/', auth, role('patient', 'admin'), async (req, res) => {
  const scheduleId = Number(req.body.schedule_id);
  const serviceId = Number(req.body.service_id);
  if (!scheduleId || !serviceId) throw httpError(400, 'schedule_id and service_id are required');

  const patientId = me(req).role === 'patient' ? me(req).user_id : Number(req.body.patient_id);
  if (!patientId) throw httpError(400, 'patient_id is required');

  const appointmentId = await db.transaction(async (tx) => {
    // lock the slot row so two people cannot book it at the same time
    const [slot] = await tx
      .select()
      .from(schedules)
      .where(eq(schedules.schedule_id, toId(scheduleId, 'Slot')))
      .for('update');
    if (!slot) throw httpError(404, 'Slot not found');
    if (slot.status !== 'Open') throw httpError(409, 'This slot is no longer available');
    if (!isFuture(slot.schedule_date, slot.start_time)) throw httpError(400, 'This slot is already in the past');

    const [svc] = await tx
      .select({ service_id: services.service_id })
      .from(services)
      .where(eq(services.service_id, toId(serviceId, 'Service')));
    if (!svc) throw httpError(404, 'Service not found');

    const [pat] = await tx
      .select({ user_id: users.user_id })
      .from(users)
      .where(and(eq(users.user_id, toId(patientId, 'Patient')), eq(users.role, 'patient')));
    if (!pat) throw httpError(404, 'Patient not found');

    const [appt] = await tx
      .insert(appointments)
      .values({ patient_id: patientId, schedule_id: scheduleId, service_id: serviceId, status: 'Pending' })
      .returning({ appointment_id: appointments.appointment_id });
    await tx.update(schedules).set({ status: 'Booked' }).where(eq(schedules.schedule_id, scheduleId));
    return appt.appointment_id;
  });

  // The booking is saved. Now add it to Google Calendar (never blocks or breaks the booking).
  const [booked] = await findAppointments(eq(appointments.appointment_id, appointmentId));
  if (booked) {
    const eventId = await createCalendarEvent({
      appointmentId,
      date: booked.schedule_date,
      startTime: booked.start_time,
      endTime: booked.end_time,
      patientName: booked.patient_name,
      patientPhone: booked.patient_phone,
      doctorName: booked.doctor_name,
      serviceName: booked.service_name,
    });
    if (eventId) {
      await db.update(appointments).set({ google_event_id: eventId }).where(eq(appointments.appointment_id, appointmentId));
    }
  }

  res.status(201).json({ appointment_id: appointmentId, status: 'Pending', message: 'Appointment booked' });
});

// GET /api/appointments/me  (patient) -> my appointments
router.get('/me', auth, role('patient'), async (req, res) => {
  res.json(await findAppointments(eq(appointments.patient_id, me(req).user_id)));
});

// GET /api/appointments?status=  (admin: all, dentist: only their own)
router.get('/', auth, role('admin', 'dentist'), async (req, res) => {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !appointmentStatus.enumValues.includes(status as AppointmentStatus)) {
    throw httpError(400, `Status must be one of: ${appointmentStatus.enumValues.join(', ')}`);
  }
  const user = me(req);
  res.json(
    await findAppointments(
      and(
        user.role === 'dentist' ? eq(schedules.dentist_id, Number(user.dentist_id)) : undefined,
        status ? eq(appointments.status, status as AppointmentStatus) : undefined,
      ),
    ),
  );
});

// PATCH /api/appointments/:id/cancel  (patient: own only, admin: any)
// Cancelling frees the slot again.
router.patch('/:id/cancel', auth, role('patient', 'admin'), async (req, res) => {
  const id = toId(req.params.id, 'Appointment');
  const eventId = await db.transaction(async (tx) => {
    const [appt] = await tx.select().from(appointments).where(eq(appointments.appointment_id, id)).for('update');
    if (!appt) throw httpError(404, 'Appointment not found');
    if (me(req).role === 'patient' && appt.patient_id !== me(req).user_id) {
      throw httpError(403, 'This is not your appointment');
    }
    if (!['Pending', 'Confirmed'].includes(appt.status)) {
      throw httpError(409, `A ${appt.status} appointment cannot be cancelled`);
    }
    await tx.update(appointments).set({ status: 'Cancelled' }).where(eq(appointments.appointment_id, id));
    await tx.update(schedules).set({ status: 'Open' }).where(eq(schedules.schedule_id, appt.schedule_id));
    return appt.google_event_id;
  });

  if (eventId) await deleteCalendarEvent(eventId);
  res.json({ message: 'Appointment cancelled' });
});

// PATCH /api/appointments/:id/status  (dentist: own only, admin: any)
// body: { status: "Confirmed" | "Done" }
router.patch('/:id/status', auth, role('dentist', 'admin'), async (req, res) => {
  const { status } = req.body;
  if (status !== 'Confirmed' && status !== 'Done') throw httpError(400, 'Status must be Confirmed or Done');
  const id = toId(req.params.id, 'Appointment');

  const allowed: Partial<Record<AppointmentStatus, AppointmentStatus[]>> = {
    Pending: ['Confirmed', 'Done'],
    Confirmed: ['Done'],
  };

  const [appt] = await db
    .select({ status: appointments.status, dentist_id: schedules.dentist_id })
    .from(appointments)
    .innerJoin(schedules, eq(schedules.schedule_id, appointments.schedule_id))
    .where(eq(appointments.appointment_id, id));
  if (!appt) throw httpError(404, 'Appointment not found');
  if (me(req).role === 'dentist' && appt.dentist_id !== me(req).dentist_id) {
    throw httpError(403, 'This is not your appointment');
  }
  if (!(allowed[appt.status] || []).includes(status)) {
    throw httpError(409, `Cannot change a ${appt.status} appointment to ${status}`);
  }
  await db.update(appointments).set({ status }).where(eq(appointments.appointment_id, id));
  res.json({ message: `Appointment marked ${status}` });
});

export default router;
