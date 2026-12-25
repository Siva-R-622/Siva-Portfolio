import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { projectsAPI, settingsAPI } from '../utils/api';
import { Badge, Button, Card, EmptyState, Field, FormModal, ListState, PageHeader, SearchBox, Switch, SwitchRow, TagField, TextField, friendlyError, useAdminUI, useList } from './ui';
import { plainText } from './helpers';

const EMPTY = { title: '', description: '', techStack: [], githubLink: '', liveLink: '', featured: false, published: true };

export default function ManageProjects() {
    const { toast, confirm } = useAdminUI();
    const { state } = useLocation();
    const list = useList(projectsAPI.getAllAdmin);
    const [search, setSearch] = useState('');
    const [showRepos, setShowRepos] = useState(true);
    const [editing, setEditing] = useState(null); // { id, initial }
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);

    const open = (p) => {
        const initial = p ? {
            title: p.title, description: p.description, techStack: p.techStack || [], githubLink: p.githubLink || '',
            liveLink: p.liveLink || '', featured: p.featured || false, published: p.published !== false,
        } : EMPTY;
        setForm(initial);
        setEditing({ id: p?.id, initial });
    };

    useEffect(() => {
        settingsAPI.get('showGitHubRepos').then((r) => setShowRepos(r.data !== false)).catch(() => { });
        if (state?.openNew) open(null);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const save = async (published) => {
        if (!form.title.trim()) return toast('Please add a title.', 'error');
        if (!plainText(form.description)) return toast('Please add a description.', 'error');
        setBusy(true);
        try {
            const data = { ...form, published };
            if (editing.id) await projectsAPI.update(editing.id, data);
            else await projectsAPI.create(data);
            toast(published ? 'Saved. The project is on your site.' : 'Saved as a draft. Visitors cannot see it.');
            setEditing(null);
            list.reload();
        } catch (err) {
            toast(friendlyError(err), 'error');
        } finally {
            setBusy(false);
        }
    };

    const togglePublished = async (p, published) => {
        try {
            await projectsAPI.update(p.id, { published });
            toast(published ? `"${p.title}" is now on your site.` : `"${p.title}" is now a hidden draft.`);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const remove = async (p) => {
        if (!await confirm({ title: 'Delete this project?', message: `"${p.title}" will be deleted for good. To hide it instead, switch it off.` })) return;
        try {
            await projectsAPI.delete(p.id);
            toast('Project deleted.');
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const toggleRepos = async (next) => {
        setShowRepos(next);
        try {
            await settingsAPI.set('showGitHubRepos', next);
            toast(next ? 'GitHub repositories are shown on your site.' : 'GitHub repositories are hidden.');
        } catch (err) { setShowRepos(!next); toast(friendlyError(err), 'error'); }
    };

    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
    const shown = list.items.filter((p) => `${p.title} ${(p.techStack || []).join(' ')}`.toLowerCase().includes(search.toLowerCase()));

    return (
        <div>
            <PageHeader title="Projects" description="The work you show on your site. Switch a project off to hide it without deleting it.">
                <Button onClick={() => open(null)}><FaPlus /> Add project</Button>
            </PageHeader>

            <ListState {...list}>
                {list.items.length > 5 && <SearchBox value={search} onChange={setSearch} placeholder="Search projects" />}
                <div className="space-y-3">
                    {shown.map((p) => (
                        <Card key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-white font-semibold">{p.title}</h3>
                                    {p.published !== false ? <Badge color="green">On site</Badge> : <Badge color="yellow">Draft</Badge>}
                                </div>
                                <p className="text-gray-400 text-sm truncate mt-1">{plainText(p.description)}</p>
                                <p className="text-gray-400 text-xs mt-1">{(p.techStack || []).join(' · ')}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Switch checked={p.published !== false} onChange={(v) => togglePublished(p, v)} label={`Show ${p.title} on site`} />
                                <Button variant="secondary" onClick={() => open(p)}><FaPen /> Edit</Button>
                                <Button variant="dangerGhost" aria-label={`Delete ${p.title}`} onClick={() => remove(p)}><FaTrash /></Button>
                            </div>
                        </Card>
                    ))}
                    {list.items.length === 0 && <EmptyState title="No projects yet" message="Add your first project to show what you can do."><Button onClick={() => open(null)}><FaPlus /> Add project</Button></EmptyState>}
                    {list.items.length > 0 && shown.length === 0 && <p className="text-gray-400 text-sm py-6 text-center">Nothing matches "{search}".</p>}
                </div>
                <Card className="mt-6 !py-2">
                    <SwitchRow title="Also show my GitHub repositories" description="Lists your public GitHub repositories below your projects." checked={showRepos} onChange={toggleRepos} />
                </Card>
            </ListState>

            {editing && (
                <FormModal title={editing.id ? 'Edit project' : 'Add project'} form={form} initial={editing.initial} onClose={() => setEditing(null)} onSubmit={() => save(form.published)}
                    footer={<>
                        <Button variant="secondary" busy={busy} onClick={() => save(false)}>Save as draft</Button>
                        <Button busy={busy} onClick={() => save(true)}>{editing.id && editing.initial.published ? 'Save changes' : 'Save and publish'}</Button>
                    </>}>
                    <TextField label="Title" value={form.title} onChange={set('title')} placeholder="Malicious IP Intelligence System" />
                    <Field label="Description" hint="What it does, and what you did.">
                        <div className="bg-white text-black rounded-lg overflow-hidden">
                            <ReactQuill theme="snow" value={form.description} onChange={(v, _d, source) => {
                                if (source === 'user') set('description')(v);
                            }} className="admin-editor" />
                        </div>
                    </Field>
                    <TagField label="Tools and technologies" value={form.techStack} onChange={set('techStack')} placeholder="Python" optional />
                    <div className="grid sm:grid-cols-2 gap-4">
                        <TextField label="GitHub link" type="url" value={form.githubLink} onChange={set('githubLink')} placeholder="https://github.com/..." optional />
                        <TextField label="Live website link" type="url" value={form.liveLink} onChange={set('liveLink')} placeholder="https://..." optional />
                    </div>
                </FormModal>
            )}
        </div>
    );
}
