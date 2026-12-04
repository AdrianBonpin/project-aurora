import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, dateStr, fmtDate, fmtRange, peso } from '../../lib/api';
import type { Dentist, Message, Patient, Service, Slot } from '../../lib/types';
import { Page, useApiMutation, useUser } from '../Page';

export default function BookPage() {
  return (
    <Page roles={['patient', 'admin']}>
      <Book />
    </Page>
  );
}

function Book() {
  const user = useUser();
  const isAdmin = user.role === 'admin';

  // What the user picked. An empty value means "use the first one in the list".
  // ?dentist=2 in the address preselects a dentist.
  const [patientId, setPatientId] = useState('');
  const [dentistId, setDentistId] = useState(() => new URLSearchParams(location.search).get('dentist') ?? '');
  const [serviceId, setServiceId] = useState('');
  const [date, setDate] = useState<string | null>(null); // null = first date with open slots
  const [slotId, setSlotId] = useState<number | null>(null);

  const patients = useQuery({
    queryKey: ['patients'],
    queryFn: () => api<Patient[]>('GET', '/patients'),
    enabled: isAdmin,
  });
  const dentists = useQuery({ queryKey: ['dentists'], queryFn: () => api<Dentist[]>('GET', '/dentists') });
  const services = useQuery({ queryKey: ['services'], queryFn: () => api<Service[]>('GET', '/services') });

  const patient = patientId || String(patients.data?.[0]?.user_id ?? '');
  const dentist = dentistId || String(dentists.data?.[0]?.dentist_id ?? '');
  const service = services.data?.find((s) => String(s.service_id) === serviceId) ?? services.data?.[0];

  // all open slots of this dentist -> the dates that still have open slots
  const allSlots = useQuery({
    queryKey: ['schedule', dentist],
    queryFn: () => api<Slot[]>('GET', `/dentists/${dentist}/schedule`),
    enabled: !!dentist,
  });
  const dates = [...new Set((allSlots.data ?? []).map((s) => s.schedule_date))].slice(0, 10);
  const day = date ?? dates[0] ?? '';

  // the open slots for the chosen dentist and date
  const daySlots = useQuery({
    queryKey: ['schedule', dentist, day],
    queryFn: () => api<Slot[]>('GET', `/dentists/${dentist}/schedule?date=${day}&include_booked=1`),
    enabled: !!dentist && !!day,
  });
  const slot = daySlots.data?.find((s) => s.schedule_id === slotId) ?? null;

  const book = useApiMutation(
    (body: { schedule_id: number; service_id: number; patient_id?: number }) => api<Message>('POST', '/appointments', body),
    {
      success: 'Appointment booked! Status: Pending until the dentist confirms.',
      onSuccess: () => setSlotId(null),
      // refresh either way: the slot is taken now, or somebody else took it first
      refresh: [['schedule'], ['appointments']],
    },
  );

  function pickDentist(id: string) {
    setDentistId(id);
    setDate(null);
    setSlotId(null);
  }
  function pickDate(d: string) {
    setDate(d);
    setSlotId(null);
  }

  const loadError = patients.error || dentists.error || services.error || allSlots.error || daySlots.error;
  const canBook = !!slot && !!service && (!isAdmin || !!patient) && !book.isPending;

  return (
    <>
      <h1>{isAdmin ? 'Book for a Patient' : 'Book an Appointment'}</h1>
      <p className="subtitle">Pick a dentist, choose a date, then pick one of the open time slots.</p>
      {loadError && <div className="msg err">{loadError.message}</div>}

      <div className="card">
        <h2>1. Choose dentist and service</h2>
        <div className="row" style={{ alignItems: 'flex-start' }}>
          {isAdmin && (
            <div className="field">
              <label>Patient</label>
              <select value={patient} onChange={(e) => setPatientId(e.target.value)}>
                {patients.data?.length === 0 && <option value="">No patients yet</option>}
                {patients.data?.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.name} ({p.email})
                  </option>
                ))}
              </select>
              <span className="hint">
                New patient? <a href="/admin-patients">Add one here</a>.
              </span>
            </div>
          )}
          <div className="field">
            <label>Dentist</label>
            <select value={dentist} onChange={(e) => pickDentist(e.target.value)}>
              {dentists.data?.map((d) => (
                <option key={d.dentist_id} value={d.dentist_id}>
                  {d.name} - {d.specialization}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Service</label>
            <select value={service?.service_id ?? ''} onChange={(e) => setServiceId(e.target.value)}>
              {services.data?.map((s) => (
                <option key={s.service_id} value={s.service_id}>
                  {s.name} ({peso(s.price)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>2. Choose a date</h2>
        <div className="field" style={{ maxWidth: 240 }}>
          <label>Date</label>
          <input type="date" min={dateStr(0)} value={day} onChange={(e) => pickDate(e.target.value)} />
        </div>
        <div className="hint" style={{ marginBottom: 6 }}>
          Dates with open slots (click one):
        </div>
        <div className="chips">
          {allSlots.isSuccess && dates.length === 0 ? (
            <span className="hint">This dentist has no open slots right now.</span>
          ) : (
            dates.map((d) => (
              <button key={d} type="button" className={`chip ${d === day ? 'selected' : ''}`} onClick={() => pickDate(d)}>
                {fmtDate(d)}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h2>3. Choose a time</h2>
        <div className="slots">
          {!dentist || !day ? (
            <span className="hint">Pick a dentist and a date to see the open times.</span>
          ) : daySlots.isPending ? (
            <span className="hint">Loading...</span>
          ) : daySlots.data?.length === 0 ? (
            <span className="hint">No open slots on this date. Try another date.</span>
          ) : (
            daySlots.data?.map((s) => {
              const taken = s.status === 'Booked';
              return (
                <button
                  key={s.schedule_id}
                  type="button"
                  disabled={taken}
                  title={taken ? 'Already booked' : undefined}
                  className={`slot ${s.schedule_id === slotId ? 'selected' : ''} ${taken ? 'booked' : ''}`}
                  onClick={() => setSlotId(s.schedule_id)}
                >
                  {fmtRange(s.start_time, s.end_time)}
                </button>
              );
            })
          )}
        </div>
        {slot && (
          <div className="summary">
            <strong>{slot.doctor_name}</strong> on {fmtDate(slot.schedule_date)}, {fmtRange(slot.start_time, slot.end_time)}
            {service && ` · ${service.name} (${peso(service.price)})`}
          </div>
        )}
        <button
          className="btn btn-primary"
          style={{ marginTop: 20 }}
          disabled={!canBook}
          onClick={() =>
            slot &&
            service &&
            book.mutate({
              schedule_id: slot.schedule_id,
              service_id: service.service_id,
              ...(isAdmin ? { patient_id: Number(patient) } : {}),
            })
          }
        >
          Book appointment
        </button>
      </div>
    </>
  );
}
