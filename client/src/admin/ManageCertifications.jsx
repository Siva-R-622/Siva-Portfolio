import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Reorder } from 'framer-motion';
import { FaArrowDown, FaArrowUp, FaCertificate, FaFilePdf, FaGripVertical, FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import { certificationsAPI } from '../utils/api';
import { Button, EmptyState, Field, FileButton, FormModal, ListState, PageHeader, TextField, friendlyError, useAdminUI, useList } from './ui';
import { deleteUploaded, uploadFile } from './helpers';

const EMPTY = { name: '', issuer: '', color: 'neon-blue', file_url: '' };
const COLORS = { 'neon-green': ['Green', '#00ff41'], 'neon-blue': ['Blue', '#00d4ff'], 'neon-purple': ['Purple', '#bd00ff'], 'neon-red': ['Red', '#ff0040'] };
const isPdf = (url) => url?.toLowerCase().endsWith('.pdf');

export default function ManageCertifications() {
    const { toast, confirm } = useAdminUI();
    const { state } = useLocation();
    const list = useList(certificationsAPI.getAll);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);
    const latest = useRef([]);
    latest.current = list.items;

    const open = (c) => {
        const initial = c ? { name: c.name, issuer: c.issuer, color: c.color, file_url: c.file_url || '' } : EMPTY;
        setForm(initial);
        setEditing({ id: c?.id, initial });
    };
    useEffect(() => { if (state?.openNew) open(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const upload = async (file) => {
        setUploading(true);
        try {
            const { url } = await uploadFile('certifications', file);
            setForm((f) => ({ ...f, file_url: url }));
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setUploading(false); }
    };

    const save = async () => {
        if (!form.name.trim() || !form.issuer.trim()) return toast('Please fill in the name and who issued it.', 'error');
        setBusy(true);
        try {
            if (editing.id) await certificationsAPI.update(editing.id, form);
            else await certificationsAPI.create({ ...form, order_index: Math.max(-1, ...list.items.map((c) => c.order_index || 0)) + 1 });
            // Only remove the old file once the new details are safely stored
            if (editing.initial.file_url && editing.initial.file_url !== form.file_url) await deleteUploaded(editing.initial.file_url);
            toast('Saved. Your site is updated.');
            setEditing(null);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };

    const remove = async (c) => {
        if (!await confirm({ title: 'Delete this certification?', message: `"${c.name}" and its file will be deleted for good.` })) return;
        try {
            await certificationsAPI.delete(c.id);
            await deleteUploaded(c.file_url);
            toast('Certification deleted.');
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const saveOrder = async (items) => {
        try { await certificationsAPI.updateOrder(items.map((c) => c.id)); toast('Order saved.'); } catch (err) { toast(friendlyError(err), 'error'); list.reload(); }
    };
    const move = (index, by) => {
        const next = [...list.items];
        next.splice(index + by, 0, next.splice(index, 1)[0]);
        list.setItems(next);
        saveOrder(next);
    };

    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

    return (
        <div>
            <PageHeader title="Certifications" description="Shown on your site in this order. Drag a row, or use the arrows, to change it.">
                <Button onClick={() => open(null)}><FaPlus /> Add certification</Button>
            </PageHeader>
            <ListState {...list}>
                <Reorder.Group axis="y" values={list.items} onReorder={list.setItems} className="space-y-2">
                    {list.items.map((c, i) => (
                        <Reorder.Item key={c.id} value={c} onDragEnd={() => saveOrder(latest.current)} className="flex items-center gap-3 bg-[#11161d] border border-[#28303b] rounded-xl p-3 cursor-grab active:cursor-grabbing">
                            <FaGripVertical className="text-gray-400 shrink-0 hidden sm:block" />
                            <div className="w-12 h-12 rounded-lg bg-[#1d2530] flex items-center justify-center overflow-hidden shrink-0">
                                {c.file_url && !isPdf(c.file_url)
                                    ? <img src={c.file_url} alt="" draggable={false} className="w-full h-full object-cover" />
                                    : c.file_url ? <FaFilePdf className="text-red-400" /> : <FaCertificate style={{ color: COLORS[c.color]?.[1] }} />}
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3 className="text-white font-semibold text-sm sm:text-base break-words">{c.name}</h3>
                                <p className="text-gray-400 text-sm truncate">{c.issuer}{!c.file_url && ' · no file attached'}</p>
                            </div>
                            <div className="flex items-center shrink-0">
                                <Button variant="ghost" className="!px-2" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><FaArrowUp /></Button>
                                <Button variant="ghost" className="!px-2" aria-label={`Move ${c.name} down`} disabled={i === list.items.length - 1} onClick={() => move(i, 1)}><FaArrowDown /></Button>
                                <Button variant="secondary" className="mx-1" aria-label={`Edit ${c.name}`} onClick={() => open(c)}><FaPen /> <span className="hidden sm:inline">Edit</span></Button>
                                <Button variant="dangerGhost" className="!px-2" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}><FaTrash /></Button>
                            </div>
                        </Reorder.Item>
                    ))}
                </Reorder.Group>
                {list.items.length === 0 && <EmptyState title="No certifications yet" message="Add the certificates you have earned."><Button onClick={() => open(null)}><FaPlus /> Add certification</Button></EmptyState>}
            </ListState>

            {editing && (
                <FormModal title={editing.id ? 'Edit certification' : 'Add certification'} form={form} initial={editing.initial} onClose={() => setEditing(null)} onSubmit={save}
                    footer={<Button type="submit" busy={busy} disabled={uploading}>Save</Button>}>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <TextField label="Name" value={form.name} onChange={set('name')} placeholder="Security+" />
                        <TextField label="Issued by" value={form.issuer} onChange={set('issuer')} placeholder="CompTIA" />
                    </div>
                    <Field label="Certificate file" optional hint="An image or PDF, up to 2 MB. Visitors can open it.">
                        <div className="flex flex-wrap items-center gap-3">
                            {form.file_url && (isPdf(form.file_url)
                                ? <a href={form.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-gray-200 underline"><FaFilePdf className="text-red-400" /> View PDF</a>
                                : <img src={form.file_url} alt="Certificate preview" className="h-24 rounded-lg border border-[#364150]" />)}
                            <FileButton accept="image/*,application/pdf" maxMB={2} busy={uploading} onFile={upload}>{form.file_url ? 'Replace file' : 'Upload file'}</FileButton>
                            {form.file_url && <Button variant="dangerGhost" onClick={() => set('file_url')('')}>Remove file</Button>}
                        </div>
                    </Field>
                    <Field label="Icon colour" hint="Used when there is no image.">
                        <div className="flex gap-2">
                            {Object.entries(COLORS).map(([key, [name, hex]]) => (
                                <button key={key} type="button" aria-pressed={form.color === key} onClick={() => set('color')(key)}
                                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm ${form.color === key ? 'border-white text-white' : 'border-[#364150] text-gray-400'}`}>
                                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: hex }} /> {name}
                                </button>
                            ))}
                        </div>
                    </Field>
                </FormModal>
            )}
        </div>
    );
}
