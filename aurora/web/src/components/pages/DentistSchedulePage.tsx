import { useState, type SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, dateStr, fmtDate, fmtRange } from '../../lib/api';
import type { Message, MySlot } from '../../lib/types';
import { Page, useApiMutation } from '../Page';
import { Badge, DataTable } from '../ui';

export default function DentistSchedulePage() {
  return (
    <Page roles={['dentist']}>
      <DentistSchedule />
    </Page>
  );
}

function DentistSchedule() {
  const [form, setForm] = useState({ schedule_date: dateStr(1), start_time: '09:00', end_time: '12:00', slot_minutes: '30' });

  const { data = [], isPending, error } = useQuery({
    queryKey: ['schedules', 'me'],
    queryFn: () => api<MySlot[]>('GET', '/schedules/me'),
  });

  const add = useApiMutation((body: typeof form) => api<Message>('POST', '/schedules', { ...body, slot_minutes: body.slot_minutes || undefined }), {
    success: (res) => res.message,
    refresh: [['schedules'], ['schedule']],
  });
  const remove = useApiMutation((id: number) => api('DELETE', `/schedules/${id}`), {
    success: 'Slot removed.',
    refresh: [['schedules'], ['schedule']],
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    add.mutate(form);
  }
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <div className="card">
        <h2>Add available slots</h2>
        <form className="row" onSubmit={submit}>
          <div className="field">
            <label>Date</label>
            <input type="date" min={dateStr(0)} required value={form.schedule_date} onChange={set('schedule_date')} />
          </div>
          <div className="field">
            <label>From</label>
            <input type="time" required value={form.start_time} onChange={set('start_time')} />
          </div>
          <div className="field">
            <label>To</label>
            <input type="time" required value={form.end_time} onChange={set('end_time')} />
          </div>
          <div className="field">
            <label>Slot length</label>
            <select value={form.slot_minutes} onChange={set('slot_minutes')}>
              <option value="30">30 minutes</option>
              <option value="45">45 minutes</option>
              <option value="60">1 hour</option>
              <option value="">One slot (whole range)</option>
            </select>
          </div>
          <button className="btn btn-primary" disabled={add.isPending}>
            Add slots
          </button>
        </form>
        <p className="hint" style={{ margin: '10px 0 0' }}>
          Example: 09:00 to 12:00 with 30-minute slots creates 6 slots.
        </p>
      </div>

      <div className="card">
        <h2>My upcoming slots</h2>
        <DataTable
          head={['Date', 'Time', 'Status', 'Patient', '']}
          isPending={isPending}
          error={error}
          empty="You have no upcoming slots. Add some above."
          rows={data.map((s) => (
            <tr key={s.schedule_id}>
              <td>{fmtDate(s.schedule_date)}</td>
              <td>{fmtRange(s.start_time, s.end_time)}</td>
              <td>
                <Badge status={s.status} />
              </td>
              <td>{s.patient_name ?? '-'}</td>
              <td className="actions">
                {s.status === 'Open' && (
                  <button className="btn btn-sm btn-danger" disabled={remove.isPending} onClick={() => remove.mutate(s.schedule_id)}>
                    Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        />
      </div>
    </>
  );
}
