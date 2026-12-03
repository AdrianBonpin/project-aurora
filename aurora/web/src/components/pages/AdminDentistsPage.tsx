import { useState, type SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Dentist } from '../../lib/types';
import { Page, useApiMutation } from '../Page';
import { DataTable } from '../ui';

export default function AdminDentistsPage() {
  return (
    <Page roles={['admin']}>
      <AdminDentists />
    </Page>
  );
}

const EMPTY = { name: '', specialization: '', email: '', phone: '', password: '' };

function AdminDentists() {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { data = [], isPending, error } = useQuery({
    queryKey: ['dentists'],
    queryFn: () => api<Dentist[]>('GET', '/dentists'),
  });

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(d: Dentist) {
    setEditingId(d.dentist_id);
    setForm({ name: d.name, specialization: d.specialization, email: d.email, phone: d.phone ?? '', password: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const save = useApiMutation(
    ({ id, body }: { id: number | null; body: typeof form }) => {
      const payload = { ...body, password: body.password || undefined };
      return id ? api('PUT', `/dentists/${id}`, payload) : api('POST', '/dentists', payload);
    },
    { success: (_d, v) => (v.id ? 'Dentist updated.' : 'Dentist added.'), onSuccess: resetForm, refresh: [['dentists']] },
  );
  const remove = useApiMutation((id: number) => api('DELETE', `/dentists/${id}`), {
    success: 'Dentist deleted.',
    onSuccess: (_d, id) => editingId === id && resetForm(),
    refresh: [['dentists'], ['schedule']],
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    save.mutate({ id: editingId, body: form });
  }
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <div className="card">
        <h2>{editingId ? 'Edit dentist' : 'Add dentist'}</h2>
        <form onSubmit={submit}>
          <div className="row">
            <div className="field">
              <label>Full name</label>
              <input placeholder="Dr. Maria Santos" required value={form.name} onChange={set('name')} />
            </div>
            <div className="field">
              <label>Specialization</label>
              <input placeholder="General Dentistry" value={form.specialization} onChange={set('specialization')} />
            </div>
            <div className="field">
              <label>Email (login)</label>
              <input type="email" required value={form.email} onChange={set('email')} />
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <div className="field">
              <label>Phone</label>
              <input value={form.phone} onChange={set('phone')} />
            </div>
            <div className="field">
              <label>{editingId ? 'New password (leave empty to keep)' : 'Password'}</label>
              <input type="password" minLength={6} required={!editingId} value={form.password} onChange={set('password')} />
            </div>
            <div className="field" style={{ flex: '2 1 260px', flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <button className="btn btn-primary" disabled={save.isPending}>
                {editingId ? 'Save changes' : 'Add dentist'}
              </button>
              {editingId && (
                <button type="button" className="btn" onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>
          </div>
        </form>
      </div>

      <div className="card">
        <DataTable
          head={['Name', 'Specialization', 'Email', 'Phone', '']}
          isPending={isPending}
          error={error}
          empty="No dentists yet."
          rows={data.map((d) => (
            <tr key={d.dentist_id}>
              <td>{d.name}</td>
              <td>{d.specialization}</td>
              <td>{d.email}</td>
              <td>{d.phone || '-'}</td>
              <td className="actions">
                <button className="btn btn-sm" onClick={() => startEdit(d)}>
                  Edit
                </button>{' '}
                <button
                  className="btn btn-sm btn-danger"
                  disabled={remove.isPending}
                  onClick={() => confirm('Delete this dentist and all of their slots?') && remove.mutate(d.dentist_id)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        />
      </div>
    </>
  );
}
