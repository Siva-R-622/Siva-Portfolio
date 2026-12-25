import { useState } from 'react';
import { FaPen, FaPlus, FaTimes } from 'react-icons/fa';
import { skillsAPI } from '../utils/api';
import { Button, Card, Field, FormModal, ListState, PageHeader, SearchBox, TextField, friendlyError, inputClass, useAdminUI, useList } from './ui';

const DEFAULT_CATEGORIES = ['Programming', 'Operating Systems', 'Cybersecurity Tools', 'Security Knowledge'];

function AddSkill({ category, onAdd }) {
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const submit = async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        if (await onAdd(name.trim(), category)) setName('');
        setBusy(false);
    };
    return (
        <form onSubmit={submit} className="flex gap-2 mt-4 max-w-sm">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a skill..." aria-label={`Add a skill to ${category}`} className={inputClass} />
            <Button type="submit" variant="secondary" busy={busy} disabled={!name.trim()}><FaPlus /> Add</Button>
        </form>
    );
}

export default function ManageSkills() {
    const { toast, confirm } = useAdminUI();
    const list = useList(skillsAPI.getAll);
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState(null); // { kind: 'skill' | 'group' | 'newGroup', initial, ... }
    const [form, setForm] = useState({});
    const [busy, setBusy] = useState(false);

    const categories = [...new Set([...DEFAULT_CATEGORIES, ...list.items.map((s) => s.category)])];

    const add = async (name, category) => {
        if (list.items.some((s) => s.category === category && s.name.toLowerCase() === name.toLowerCase())) {
            toast(`"${name}" is already in ${category}.`, 'error');
            return false;
        }
        try {
            await skillsAPI.create({ name, category });
            toast(`Added "${name}".`);
            await list.reload();
            return true;
        } catch (err) { toast(friendlyError(err), 'error'); return false; }
    };

    const remove = async (s) => {
        if (!await confirm({ title: 'Delete this skill?', message: `"${s.name}" will be removed from your site.` })) return;
        try {
            await skillsAPI.delete(s.id);
            toast(`Deleted "${s.name}".`);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const open = (kind, initial, extra) => { setForm(initial); setEditing({ kind, initial, ...extra }); };

    const save = async () => {
        const name = form.name?.trim();
        const group = form.category?.trim();
        if (editing.kind === 'newGroup') {
            if (!name || !group) return toast('Please fill in both boxes.', 'error');
            setBusy(true);
            if (await add(name, group)) setEditing(null);
            setBusy(false);
            return;
        }
        if (!name) return toast('Please enter a name.', 'error');
        setBusy(true);
        try {
            if (editing.kind === 'skill') await skillsAPI.update(editing.id, { name, category: group });
            else if (name !== editing.initial.name) await skillsAPI.renameCategory(editing.initial.name, name);
            toast('Saved.');
            setEditing(null);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };

    const matches = (s) => s.name.toLowerCase().includes(search.toLowerCase());

    return (
        <div>
            <PageHeader title="Skills" description="Click a skill to rename or move it. Changes appear straight away in your Skills section and in the About me terminal.">
                <Button variant="secondary" onClick={() => open('newGroup', { category: '', name: '' })}><FaPlus /> New group</Button>
            </PageHeader>
            <ListState {...list}>
                {list.items.length > 10 && <SearchBox value={search} onChange={setSearch} placeholder="Search skills" />}
                <div className="space-y-4">
                    {categories.map((category) => {
                        const all = list.items.filter((s) => s.category === category);
                        const items = all.filter(matches);
                        if (search && !items.length) return null;
                        return (
                            <Card key={category}>
                                <div className="flex items-center gap-2 mb-3">
                                    <h2 className="text-white font-semibold">{category}</h2>
                                    <span className="text-gray-400 text-sm">{all.length}</span>
                                    {all.length > 0 && <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => open('group', { name: category })}><FaPen size={10} /> Rename group</Button>}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {items.map((s) => (
                                        <span key={s.id} className="inline-flex items-center rounded-lg bg-[#1d2530] border border-[#364150] text-sm">
                                            <button type="button" title="Click to edit" onClick={() => open('skill', { name: s.name, category: s.category }, { id: s.id })} className="pl-3 pr-1 py-1.5 text-gray-100 hover:text-emerald-300">{s.name}</button>
                                            <button type="button" aria-label={`Delete ${s.name}`} onClick={() => remove(s)} className="p-2 text-gray-400 hover:text-red-400"><FaTimes size={11} /></button>
                                        </span>
                                    ))}
                                    {all.length === 0 && <p className="text-gray-400 text-sm">Nothing here yet, so this group isn't shown on your site.</p>}
                                </div>
                                {!search && <AddSkill category={category} onAdd={add} />}
                            </Card>
                        );
                    })}
                    {search && !list.items.some(matches) && <p className="text-gray-400 text-sm py-6 text-center">Nothing matches "{search}".</p>}
                </div>
            </ListState>

            {editing && (
                <FormModal size="sm" title={{ skill: 'Edit skill', group: 'Rename group', newGroup: 'New group' }[editing.kind]} form={form} initial={editing.initial}
                    onClose={() => setEditing(null)} onSubmit={save} footer={<Button type="submit" busy={busy}>Save</Button>}>
                    {editing.kind === 'newGroup' && <TextField label="Group name" value={form.category} onChange={(v) => setForm({ ...form, category: v })} placeholder="Cloud" />}
                    <TextField label={{ skill: 'Skill', group: 'Group name', newGroup: 'First skill in it' }[editing.kind]} value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
                    {editing.kind === 'skill' && (
                        <Field label="Group" htmlFor="skill-group">
                            <select id="skill-group" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass}>
                                {categories.map((c) => <option key={c}>{c}</option>)}
                            </select>
                        </Field>
                    )}
                </FormModal>
            )}
        </div>
    );
}
