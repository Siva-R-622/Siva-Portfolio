import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaCalendarAlt, FaPen, FaPlus, FaTimes, FaTrash } from 'react-icons/fa';
import { eventsAPI } from '../utils/api';
import SectionNotice from './SectionNotice';
import { Button, Card, EmptyState, Field, FileButton, FormModal, ListState, PageHeader, TextField, friendlyError, useAdminUI, useList } from './ui';
import { deleteUploaded, formatDateTime, uploadFile } from './helpers';

const EMPTY = { title: '', date: '', description: '', location: '', link: '', images: [] };

// datetime-local inputs need local time, not UTC
const toLocalInput = (value) => {
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function ManageEvents() {
    const { toast, confirm } = useAdminUI();
    const { state } = useLocation();
    const list = useList(eventsAPI.getAll);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);

    const open = (e) => {
        const initial = e ? {
            title: e.title, date: e.date ? toLocalInput(e.date) : '', description: e.description,
            location: e.location || '', link: e.link || '', images: e.images || [],
        } : EMPTY;
        setForm(initial);
        setEditing({ id: e?.id, initial });
    };
    useEffect(() => { if (state?.openNew) open(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const upload = async (file) => {
        setUploading(true);
        try {
            const { url } = await uploadFile('events', file);
            setForm((f) => ({ ...f, images: [...f.images, url] }));
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setUploading(false); }
    };

    const save = async () => {
        if (!form.title.trim() || !form.date || !form.description.trim()) return toast('Please fill in the title, date and description.', 'error');
        setBusy(true);
        try {
            const payload = { ...form, date: new Date(form.date).toISOString() };
            if (editing.id) await eventsAPI.update(editing.id, payload);
            else await eventsAPI.create(payload);
            // Only delete removed photos once the event is safely stored
            await Promise.all(editing.initial.images.filter((url) => !form.images.includes(url)).map(deleteUploaded));
            toast('Event saved.');
            setEditing(null);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };

    const remove = async (e) => {
        if (!await confirm({ title: 'Delete this event?', message: `"${e.title}" and its photos will be deleted for good.` })) return;
        try {
            await eventsAPI.delete(e.id);
            await Promise.all((e.images || []).map(deleteUploaded));
            toast('Event deleted.');
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
    const now = new Date();
    const groups = [
        ['Upcoming', list.items.filter((e) => new Date(e.date) >= now).reverse()],
        ['Past', list.items.filter((e) => new Date(e.date) < now)],
    ];

    return (
        <div>
            <PageHeader title="Events" description="Talks, CTFs and meetups. Events move to Past by themselves once their date has gone.">
                <Button onClick={() => open(null)}><FaPlus /> Add event</Button>
            </PageHeader>
            <SectionNotice id="Events" name="Events" />
            <ListState {...list}>
                {list.items.length === 0 && <EmptyState title="No events yet" message="Add an event you attended or plan to attend."><Button onClick={() => open(null)}><FaPlus /> Add event</Button></EmptyState>}
                {list.items.length > 0 && groups.map(([name, items]) => (
                    <section key={name} className="mb-8">
                        <h2 className="text-white font-semibold mb-3">{name} <span className="text-gray-400 font-normal">{items.length}</span></h2>
                        <div className="space-y-3">
                            {items.map((e) => (
                                <Card key={e.id} className="flex flex-col sm:flex-row sm:items-center gap-4">
                                    <div className="w-14 h-14 rounded-lg bg-[#1d2530] flex items-center justify-center overflow-hidden shrink-0">
                                        {e.images?.[0] ? <img src={e.images[0]} alt="" className="w-full h-full object-cover" /> : <FaCalendarAlt className="text-gray-400" />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-white font-semibold">{e.title}</h3>
                                        <p className="text-gray-400 text-sm">{[formatDateTime(e.date), e.location].filter(Boolean).join(' · ')}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button variant="secondary" onClick={() => open(e)}><FaPen /> Edit</Button>
                                        <Button variant="dangerGhost" aria-label={`Delete ${e.title}`} onClick={() => remove(e)}><FaTrash /></Button>
                                    </div>
                                </Card>
                            ))}
                            {items.length === 0 && <p className="text-gray-400 text-sm">None.</p>}
                        </div>
                    </section>
                ))}
            </ListState>

            {editing && (
                <FormModal title={editing.id ? 'Edit event' : 'Add event'} form={form} initial={editing.initial} onClose={() => setEditing(null)} onSubmit={save}
                    footer={<Button type="submit" busy={busy} disabled={uploading}>Save event</Button>}>
                    <TextField label="Title" value={form.title} onChange={set('title')} placeholder="BSides Chennai" />
                    <div className="grid sm:grid-cols-2 gap-4">
                        <TextField label="Date and time" type="datetime-local" value={form.date} onChange={set('date')} />
                        <TextField label="Place" value={form.location} onChange={set('location')} placeholder="Coimbatore, or Online" optional />
                    </div>
                    <TextField label="Description" rows={4} value={form.description} onChange={set('description')} />
                    <TextField label="Event link" type="url" value={form.link} onChange={set('link')} placeholder="https://..." optional />
                    <Field label={`Photos (${form.images.length} of 3)`} optional hint="Up to 2 MB each.">
                        <div className="flex flex-wrap items-center gap-3">
                            {form.images.map((url) => (
                                <div key={url} className="relative">
                                    <img src={url} alt="Event" className="h-20 w-28 object-cover rounded-lg border border-[#364150]" />
                                    <button type="button" aria-label="Remove photo" onClick={() => set('images')(form.images.filter((i) => i !== url))} className="absolute -top-2 -right-2 p-1.5 rounded-full bg-red-600 text-white"><FaTimes size={10} /></button>
                                </div>
                            ))}
                            {form.images.length < 3 && <FileButton accept="image/*" maxMB={2} busy={uploading} onFile={upload}>Add photo</FileButton>}
                        </div>
                    </Field>
                </FormModal>
            )}
        </div>
    );
}
