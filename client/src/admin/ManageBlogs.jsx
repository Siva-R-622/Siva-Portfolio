import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaExternalLinkAlt, FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import { blogsAPI } from '../utils/api';
import { SITE_URL } from '../utils/site';
import BlogEditor from './BlogEditor';
import SectionNotice from './SectionNotice';
import { Badge, Button, Card, EmptyState, Field, FormModal, ListState, PageHeader, SearchBox, Switch, TagField, TextField, buttonClass, friendlyError, useAdminUI, useList } from './ui';
import { formatDate, plainText } from './helpers';

const EMPTY = { title: '', slug: '', content: '', excerpt: '', tags: [], published: false, coverImage: '' };
const TAGS = ['CTF', 'Writeup', 'Blue Team', 'Pentesting'];
const toSlug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export default function ManageBlogs() {
    const { toast, confirm } = useAdminUI();
    const { state } = useLocation();
    const list = useList(blogsAPI.getAllAdmin);
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [busy, setBusy] = useState(false);

    const open = (p) => {
        const initial = p ? {
            title: p.title, slug: p.slug, content: p.content, excerpt: p.excerpt || '',
            tags: p.tags || [], published: p.published, coverImage: p.coverImage || '',
        } : EMPTY;
        setForm(initial);
        setEditing({ id: p?.id, initial });
    };
    useEffect(() => { if (state?.openNew) open(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const save = async (published) => {
        const slug = toSlug(form.slug || form.title);
        if (!form.title.trim()) return toast('Please add a title.', 'error');
        if (!slug) return toast('Please add a web address using letters or numbers.', 'error');
        if (!plainText(form.content) && !form.content.includes('<img')) return toast('Please write something in the post first.', 'error');
        setBusy(true);
        try {
            const data = { ...form, slug, published };
            if (editing.id) await blogsAPI.update(editing.id, data);
            else await blogsAPI.create(data);
            toast(published ? 'Saved. The post is published.' : 'Saved as a draft. Visitors cannot see it.');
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
            await blogsAPI.update(p.id, { published });
            toast(published ? `"${p.title}" is published.` : `"${p.title}" is now a hidden draft.`);
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const remove = async (p) => {
        if (!await confirm({ title: 'Delete this post?', message: `"${p.title}" will be deleted for good. To hide it instead, switch it off.` })) return;
        try {
            await blogsAPI.delete(p.id);
            toast('Post deleted.');
            list.reload();
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
    const shown = list.items.filter((p) => `${p.title} ${(p.tags || []).join(' ')}`.toLowerCase().includes(search.toLowerCase()));

    return (
        <div>
            <PageHeader title="Blog posts" description="Articles and CTF write-ups. Drafts stay private until you publish them.">
                <Button onClick={() => open(null)}><FaPlus /> Write a post</Button>
            </PageHeader>
            <SectionNotice id="Blog" name="Blog" />

            <ListState {...list}>
                {list.items.length > 5 && <SearchBox value={search} onChange={setSearch} placeholder="Search posts" />}
                <div className="space-y-3">
                    {shown.map((p) => (
                        <Card key={p.id} className="flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-white font-semibold">{p.title}</h3>
                                    {p.published ? <Badge color="green">Published</Badge> : <Badge color="yellow">Draft</Badge>}
                                </div>
                                <p className="text-gray-400 text-sm truncate mt-1">{p.excerpt || plainText(p.content).slice(0, 120)}</p>
                                <p className="text-gray-400 text-xs mt-1">{[formatDate(p.createdAt), ...(p.tags || [])].join(' · ')}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Switch checked={!!p.published} onChange={(v) => togglePublished(p, v)} label={`Publish ${p.title}`} />
                                {p.published && <a href={`${SITE_URL}/blog/${p.slug}`} target="_blank" rel="noreferrer" className={buttonClass('ghost')} aria-label={`View ${p.title}`}><FaExternalLinkAlt /></a>}
                                <Button variant="secondary" onClick={() => open(p)}><FaPen /> Edit</Button>
                                <Button variant="dangerGhost" aria-label={`Delete ${p.title}`} onClick={() => remove(p)}><FaTrash /></Button>
                            </div>
                        </Card>
                    ))}
                    {list.items.length === 0 && <EmptyState title="No posts yet" message="Write about a CTF you solved or something you learned."><Button onClick={() => open(null)}><FaPlus /> Write a post</Button></EmptyState>}
                    {list.items.length > 0 && shown.length === 0 && <p className="text-gray-400 text-sm py-6 text-center">Nothing matches "{search}".</p>}
                </div>
            </ListState>

            {editing && (
                <FormModal size="lg" title={editing.id ? 'Edit post' : 'Write a post'} form={form} initial={editing.initial} onClose={() => setEditing(null)} onSubmit={() => save(form.published)}
                    footer={<>
                        <Button variant="secondary" busy={busy} onClick={() => save(false)}>Save as draft</Button>
                        <Button busy={busy} onClick={() => save(true)}>{editing.id && editing.initial.published ? 'Save changes' : 'Publish'}</Button>
                    </>}>
                    <TextField label="Title" value={form.title} onChange={set('title')} placeholder="How I solved the Blue room on TryHackMe" />
                    <Field label="Post">
                        <BlogEditor content={form.content} setContent={set('content')} />
                    </Field>
                    <TextField label="Short summary" value={form.excerpt} onChange={set('excerpt')} rows={2} optional hint="One or two sentences shown in the post list and in search results." />
                    <TagField label="Topics" value={form.tags} onChange={set('tags')} suggestions={TAGS} placeholder="CTF" optional />
                    <TextField label="Web address" value={form.slug} onChange={set('slug')} placeholder={toSlug(form.title) || 'my-post'} optional
                        hint={`Leave empty to create it from the title. ${SITE_URL}/blog/${toSlug(form.slug || form.title) || 'my-post'}${editing.initial.published ? ' (changing it breaks links people already have)' : ''}`} />
                </FormModal>
            )}
        </div>
    );
}
