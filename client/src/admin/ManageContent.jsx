import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { FaFilePdf, FaPlus, FaTrash } from 'react-icons/fa';
import { settingsAPI } from '../utils/api';
import { DEFAULT_OG_IMAGE, DEFAULT_SOCIALS } from '../utils/defaults';
import { Badge, Button, Card, Field, FileButton, ListState, PageHeader, SwitchRow, TagField, TextField, friendlyError, inputClass, useAdminUI } from './ui';
import { deleteUploaded, formatDate, uploadFile } from './helpers';

const DEFAULTS = {
    hero_content: { name: 'Siva R', titles: [], description: '' },
    hero_profile: { enabled: false, url: '', position: 'left' },
    social_links: { ...DEFAULT_SOCIALS, showEmail: true, phone: '', showPhone: false, location: '', showLocation: true },
    about_content: { objective: '', location: '', education: [], hobbies: [], platforms: [] },
    seo_settings: { title: 'Siva R | Cybersecurity Portfolio', description: '', keywords: '', ogImage: DEFAULT_OG_IMAGE },
};

const TABS = [
    { id: 'intro', label: 'Intro', keys: ['hero_content', 'hero_profile'] },
    { id: 'about', label: 'About me', keys: ['about_content'] },
    { id: 'contact', label: 'Contact & links', keys: ['social_links'] },
    { id: 'resume', label: 'Resume', keys: [] },
    { id: 'search', label: 'Google & sharing', keys: ['seo_settings'] },
];

// Editable list of small rows, such as education
function Rows({ label, hint, items, onChange, fields, addLabel }) {
    const edit = (i, key, value) => onChange(items.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
    return (
        <Field label={label} hint={hint}>
            <div className="space-y-3">
                {items.map((row, i) => (
                    <div key={i} className="flex gap-2 items-start bg-[#0b0f14] border border-[#28303b] rounded-lg p-3">
                        <div className="flex-1 grid sm:grid-cols-2 gap-2">
                            {fields.map(([key, name]) => (
                                <input key={key} value={row[key] || ''} placeholder={name} aria-label={`${name}, row ${i + 1}`} onChange={(e) => edit(i, key, e.target.value)} className={inputClass} />
                            ))}
                        </div>
                        <Button variant="dangerGhost" className="!px-2" aria-label={`Remove row ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><FaTrash /></Button>
                    </div>
                ))}
                <Button variant="secondary" onClick={() => onChange([...items, Object.fromEntries(fields.map(([key]) => [key, '']))])}><FaPlus /> {addLabel}</Button>
            </div>
        </Field>
    );
}

function Resume() {
    const { toast, confirm } = useAdminUI();
    const [versions, setVersions] = useState(null);
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);

    const load = () => settingsAPI.get('resumeVersions').then((r) => { setVersions(r.data || []); setError(''); }).catch((err) => setError(friendlyError(err)));
    useEffect(() => { load(); }, []);

    const store = async (next, message) => {
        await settingsAPI.set('resumeVersions', next);
        setVersions(next);
        toast(message);
    };
    const upload = async (file) => {
        setUploading(true);
        try {
            const { path, url } = await uploadFile('resumes', file);
            const entry = { id: Date.now().toString(), filename: file.name, url, storagePath: path, uploadedAt: new Date().toISOString(), active: true };
            await store([entry, ...versions.map((v) => ({ ...v, active: false }))], 'Uploaded. Visitors now download this resume.');
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setUploading(false); }
    };
    const use = async (id) => {
        try { await store(versions.map((v) => ({ ...v, active: v.id === id })), 'Visitors now download this resume.'); } catch (err) { toast(friendlyError(err), 'error'); }
    };
    const remove = async (v) => {
        const last = versions.length === 1;
        if (!await confirm({ title: 'Delete this resume?', message: last ? 'This is your only resume, so the download button will disappear from your site.' : `"${v.filename}" will be deleted for good.` })) return;
        try {
            const rest = versions.filter((x) => x.id !== v.id);
            if (v.active && rest.length) rest[0] = { ...rest[0], active: true };
            await store(rest, 'Resume deleted.');
            await deleteUploaded(v.url);
        } catch (err) { toast(friendlyError(err), 'error'); }
    };

    return (
        <ListState loading={!versions && !error} error={error} reload={load}>
            {versions && (
                <Card>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <p className="text-gray-300 text-sm max-w-xl">
                            {versions.some((v) => v.active)
                                ? 'Your site shows a "Download Resume" button with the resume marked In use.'
                                : 'Upload your resume to show a "Download Resume" button on your site.'}
                        </p>
                        <FileButton accept="application/pdf" maxMB={5} busy={uploading} disabled={versions.length >= 5} onFile={upload}>Upload new resume (PDF)</FileButton>
                    </div>
                    {versions.length >= 5 && <p className="text-amber-300 text-sm mb-3">You have 5 resumes, the most you can keep. Delete one to upload another.</p>}
                    <div className="divide-y divide-[#28303b]">
                        {versions.map((v) => (
                            <div key={v.id} className="flex flex-wrap items-center gap-3 py-3">
                                <FaFilePdf className="text-red-400" />
                                <a href={v.url} target="_blank" rel="noreferrer" className="text-white text-sm hover:underline truncate max-w-xs">{v.filename}</a>
                                <span className="text-gray-400 text-xs">{formatDate(v.uploadedAt)}</span>
                                {v.active && <Badge color="green">In use</Badge>}
                                <span className="ml-auto flex gap-2">
                                    {!v.active && <Button variant="secondary" onClick={() => use(v.id)}>Use this one</Button>}
                                    <Button variant="dangerGhost" aria-label={`Delete ${v.filename}`} onClick={() => remove(v)}><FaTrash /></Button>
                                </span>
                            </div>
                        ))}
                    </div>
                </Card>
            )}
        </ListState>
    );
}

export default function ManageContent() {
    const { toast, setDirty } = useAdminUI();
    const { state } = useLocation();
    const [tab, setTab] = useState(state?.tab || 'intro');
    const [saved, setSaved] = useState(null);
    const [draft, setDraft] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);

    const load = async () => {
        try {
            const keys = Object.keys(DEFAULTS);
            const values = await Promise.all(keys.map((k) => settingsAPI.get(k)));
            const data = Object.fromEntries(keys.map((k, i) => [k, { ...DEFAULTS[k], ...values[i].data }]));
            setSaved(data);
            setDraft(data);
            setError('');
        } catch (err) { setError(friendlyError(err)); }
    };
    useEffect(() => { load(); }, []);

    const changed = useMemo(
        () => (saved ? Object.keys(DEFAULTS).filter((k) => JSON.stringify(saved[k]) !== JSON.stringify(draft[k])) : []),
        [saved, draft],
    );
    useEffect(() => { setDirty(changed.length > 0); return () => setDirty(false); }, [changed.length, setDirty]);

    const edit = (key, patch) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } }));

    const save = async () => {
        setBusy(true);
        try {
            for (const key of changed) {
                await settingsAPI.set(key, draft[key]);
                setSaved((s) => ({ ...s, [key]: draft[key] }));
            }
            toast('Saved. Your site is updated.');
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };

    const uploadPhoto = async (file) => {
        setUploading(true);
        try {
            const { url } = await uploadFile('profile', file);
            edit('hero_profile', { url, enabled: true });
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setUploading(false); }
    };

    const hero = draft?.hero_content;
    const photo = draft?.hero_profile;
    const about = draft?.about_content;
    const social = draft?.social_links;
    const seo = draft?.seo_settings;

    return (
        <div className="pb-20">
            <PageHeader title="Profile & contact" description="The text about you on your site. Edit anything, then press Save changes." />

            <div className="flex gap-1 overflow-x-auto border-b border-[#28303b] mb-6" role="tablist">
                {TABS.map((t) => (
                    <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                        className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px ${tab === t.id ? 'border-emerald-400 text-white font-semibold' : 'border-transparent text-gray-400 hover:text-white'}`}>
                        {t.label}{t.keys.some((k) => changed.includes(k)) && <span className="text-amber-300" title="Not saved yet"> •</span>}
                    </button>
                ))}
            </div>

            <ListState loading={!draft && !error} error={error} reload={load}>
                {draft && tab === 'intro' && (
                    <div className="space-y-5">
                        <Card className="space-y-5">
                            <TextField label="Your name" value={hero.name} onChange={(v) => edit('hero_content', { name: v })} />
                            <TagField label="Job titles" value={hero.titles || []} onChange={(v) => edit('hero_content', { titles: v })} placeholder="SOC Analyst" hint="Typed out one after another under your name. Press Enter after each one." />
                            <TextField label="Short intro" rows={4} value={hero.description} onChange={(v) => edit('hero_content', { description: v })} hint="Two or three sentences work best." />
                        </Card>
                        <Card>
                            <SwitchRow title="Show my photo" description="Displays your photo next to the intro." checked={!!photo.enabled} onChange={(v) => edit('hero_profile', { enabled: v })} />
                            {photo.enabled && (
                                <div className="flex flex-wrap items-center gap-5 pt-3 border-t border-[#28303b]">
                                    {photo.url && <img src={photo.url} alt="Your profile" className="w-20 h-20 rounded-full object-cover border border-[#364150]" />}
                                    <FileButton accept="image/*" maxMB={2} busy={uploading} onFile={uploadPhoto}>{photo.url ? 'Change photo' : 'Upload photo'}</FileButton>
                                    <div className="flex gap-2" role="group" aria-label="Photo position">
                                        {['left', 'right'].map((p) => (
                                            <Button key={p} variant={photo.position === p ? 'secondary' : 'ghost'} aria-pressed={photo.position === p} onClick={() => edit('hero_profile', { position: p })}>On the {p}</Button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </Card>
                    </div>
                )}

                {draft && tab === 'about' && (
                    <Card className="space-y-6">
                        <TextField label="Career objective" rows={5} value={about.objective} onChange={(v) => edit('about_content', { objective: v })} />
                        <TextField label="Home town" value={about.location} onChange={(v) => edit('about_content', { location: v })} optional
                            hint={about.location !== social.location ? `Shown in About me. The Contact section shows "${social.location || 'nothing'}".` : 'Shown in About me.'} />
                        <Rows label="Education" hint="Newest first." items={about.education || []} onChange={(v) => edit('about_content', { education: v })} addLabel="Add education"
                            fields={[['degree', 'Degree or course'], ['school', 'School or university'], ['year', 'Years, such as 2021 - 2024'], ['score', 'Score (optional)']]} />
                        <Rows label="Practice platforms" hint="Sites where you practise, such as TryHackMe." items={about.platforms || []} onChange={(v) => edit('about_content', { platforms: v })} addLabel="Add platform"
                            fields={[['name', 'Name'], ['tag', 'Short label, such as THM'], ['link', 'Link to your profile (optional)']]} />
                        <TagField label="Hobbies" value={about.hobbies || []} onChange={(v) => edit('about_content', { hobbies: v })} placeholder="Gym" optional />
                    </Card>
                )}

                {draft && tab === 'contact' && (
                    <div className="space-y-5">
                        <Card>
                            {[['email', 'Email', 'showEmail', 'email'], ['phone', 'Phone', 'showPhone', 'tel'], ['location', 'Location', 'showLocation', 'text']].map(([key, label, flag, type]) => (
                                <div key={key} className="py-3 border-b border-[#28303b] last:border-0">
                                    <TextField label={label} type={type} value={social[key]} onChange={(v) => edit('social_links', { [key]: v })} />
                                    <SwitchRow title={`Show my ${label.toLowerCase()} on the site`} checked={social[flag] !== false} onChange={(v) => edit('social_links', { [flag]: v })} />
                                </div>
                            ))}
                            {social.phone && social.showPhone === false && (
                                <p className="text-amber-300 text-sm mt-2">Hiding your phone number removes it from the page, but technical visitors can still find it. To keep it private, clear the box.</p>
                            )}
                        </Card>
                        <Card className="space-y-5">
                            {[['github', 'GitHub'], ['linkedin', 'LinkedIn'], ['tryhackme', 'TryHackMe']].map(([key, label]) => (
                                <TextField key={key} label={`${label} link`} type="url" value={social[key]} onChange={(v) => edit('social_links', { [key]: v })} placeholder="https://..." optional hint={key === 'github' ? 'Leave a link empty to hide its icon.' : undefined} />
                            ))}
                        </Card>
                    </div>
                )}

                {tab === 'resume' && <Resume />}

                {draft && tab === 'search' && (
                    <Card className="space-y-5">
                        <div className="bg-white rounded-lg p-4">
                            <p className="text-xs text-gray-400 mb-1">Roughly how you look in Google</p>
                            <p className="text-[#1a0dab] text-lg leading-snug">{seo.title}</p>
                            <p className="text-[#006621] text-sm">www.sivaramachandran.com</p>
                            <p className="text-gray-700 text-sm">{(seo.description || '').slice(0, 160)}{seo.description?.length > 160 && '...'}</p>
                        </div>
                        <TextField label="Page title" value={seo.title} onChange={(v) => edit('seo_settings', { title: v })} hint={`${(seo.title || '').length} characters. Aim for under 60.`} />
                        <TextField label="Description" rows={3} value={seo.description} onChange={(v) => edit('seo_settings', { description: v })} hint={`${(seo.description || '').length} characters. Aim for under 160.`} />
                        <TagField label="Keywords" value={(seo.keywords || '').split(',').map((s) => s.trim()).filter(Boolean)} onChange={(v) => edit('seo_settings', { keywords: v.join(', ') })} optional />
                        <p className="text-gray-400 text-xs">Google picks these up. Previews on LinkedIn and WhatsApp use a fixed title and image built into the site.</p>
                    </Card>
                )}
            </ListState>

            {changed.length > 0 && (
                <div className="fixed bottom-0 inset-x-0 md:left-64 z-30 bg-[#151b23] border-t border-amber-500/50 px-4 py-3 flex items-center justify-between gap-3">
                    <p className="text-amber-200 text-sm">You have unsaved changes</p>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={() => setDraft(saved)} disabled={busy}>Undo</Button>
                        <Button onClick={save} busy={busy} disabled={uploading}>Save changes</Button>
                    </div>
                </div>
            )}
        </div>
    );
}
