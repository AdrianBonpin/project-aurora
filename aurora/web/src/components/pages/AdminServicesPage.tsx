import { useState, type SubmitEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, peso } from '../../lib/api';
import type { Service } from '../../lib/types';
import { Page, useApiMutation } from '../Page';
import { DataTable } from '../ui';

export default function AdminServicesPage() {
  return (
    <Page roles={['admin']}>
      <AdminServices />
    </Page>
  );
}

const EMPTY = { name: '', duration_minutes: '30', price: '' };

function AdminServices() {
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);

  const { data = [], isPending, error } = useQuery({
    queryKey: ['services'],
    queryFn: () => api<Service[]>('GET', '/services'),
  });

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function startEdit(s: Service) {
    setEditingId(s.service_id);
    setForm({ name: s.name, duration_minutes: String(s.duration_minutes), price: String(s.price) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const save = useApiMutation(
    ({ id, body }: { id: number | null; body: typeof form }) => {
      const payload = { name: body.name, duration_minutes: Number(body.duration_minutes), price: Number(body.price) };
      return id ? api('PUT', `/services/${id}`, payload) : api('POST', '/services', payload);
    },
    { success: (_d, v) => (v.id ? 'Service updated.' : 'Service added.'), onSuccess: resetForm, refresh: [['services']] },
  );
  const remove = useApiMutation((id: number) => api('DELETE', `/services/${id}`), {
    success: 'Service deleted.',
    onSuccess: (_d, id) => editingId === id && resetForm(),
    refresh: [['services']],
  });

  function submit(e: SubmitEvent) {
    e.preventDefault();
    save.mutate({ id: editingId, body: form });
  }
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  return (
    <>
      <div className="card">
        <h2>{editingId ? 'Edit service' : 'Add service'}</h2>
        <form className="row" onSubmit={submit}>
          <div className="field">
            <label>Service name</label>
            <input required value={form.name} onChange={set('name')} />
          </div>
          <div className="field">
            <label>Duration (minutes)</label>
            <input type="number" min={5} max={480} required value={form.duration_minutes} onChange={set('duration_minutes')} />
          </div>
          <div className="field">
            <label>Price (PHP)</label>
            <input type="number" min={0} step={0.01} required value={form.price} onChange={set('price')} />
          </div>
          <button className="btn btn-primary" disabled={save.isPending}>
            {editingId ? 'Save changes' : 'Add service'}
          </button>
          {editingId && (
            <button type="button" className="btn" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </form>
      </div>

      <div className="card">
        <DataTable
          head={['Service', 'Duration', 'Price', '']}
          isPending={isPending}
          error={error}
          empty="No services yet."
          rows={data.map((s) => (
            <tr key={s.service_id}>
              <td>{s.name}</td>
              <td>{s.duration_minutes} min</td>
              <td>{peso(s.price)}</td>
              <td className="actions">
                <button className="btn btn-sm" onClick={() => startEdit(s)}>
                  Edit
                </button>{' '}
                <button
                  className="btn btn-sm btn-danger"
                  disabled={remove.isPending}
                  onClick={() => confirm('Delete this service?') && remove.mutate(s.service_id)}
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
