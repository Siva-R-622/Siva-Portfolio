import { useEffect, useState } from 'react';
import { settingsAPI } from '../utils/api';
import { DEFAULT_THEME, THEMES } from '../hooks/useTheme';
import { Badge, Button, Card, Field, ListState, PageHeader, friendlyError, useAdminUI } from './ui';

const FONTS = [['Inter', 'Clean (Inter)'], ['JetBrains Mono', 'Code (JetBrains Mono)'], ['System', "Visitor's own font"]];
const SIZES = [['small', 'Small'], ['base', 'Medium'], ['large', 'Large']];
const SLIDERS = [['brightness', 'Brightness', 0.5, 1.5], ['contrast', 'Contrast', 0.5, 1.5], ['saturation', 'Colour strength', 0.2, 2]];

export default function ManageTheme() {
    const { toast, setDirty } = useAdminUI();
    const [saved, setSaved] = useState(null);
    const [theme, setTheme] = useState(DEFAULT_THEME);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = () => settingsAPI.get('siteTheme').then((r) => {
        const value = { ...DEFAULT_THEME, ...r.data };
        setSaved(value);
        setTheme(value);
        setError('');
    }).catch((err) => setError(friendlyError(err)));
    useEffect(() => { load(); }, []);

    const changed = saved && JSON.stringify(saved) !== JSON.stringify(theme);
    useEffect(() => { setDirty(!!changed); return () => setDirty(false); }, [changed, setDirty]);

    const save = async () => {
        setBusy(true);
        try {
            await settingsAPI.set('siteTheme', theme);
            setSaved(theme);
            toast('Saved. Your site has the new look.');
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };
    const edit = (patch) => setTheme((t) => ({ ...t, ...patch }));
    const current = THEMES.find((t) => t.id === theme.themeId) || THEMES[0];
    const choice = (on) => `px-3 py-2 rounded-lg border text-sm text-left ${on ? 'border-emerald-400 text-white bg-emerald-500/10' : 'border-[#364150] text-gray-300 hover:border-gray-400'}`;

    return (
        <div>
            <PageHeader title="Colours & fonts" description="The preview shows your changes. Your site changes only when you save.">
                <Button variant="ghost" onClick={() => setTheme(DEFAULT_THEME)}>Reset to default</Button>
                <Button onClick={save} busy={busy} disabled={!changed}>{changed ? 'Save changes' : 'Saved'}</Button>
            </PageHeader>
            <ListState loading={!saved && !error} error={error} reload={load}>
                <div className="grid lg:grid-cols-2 gap-5 items-start">
                    <Card className="lg:sticky lg:top-0 lg:order-2">
                        <h2 className="text-white font-semibold mb-3">Preview</h2>
                        <div className="rounded-lg overflow-hidden border border-[#364150]" style={{ filter: `hue-rotate(${current.hue}deg) brightness(${theme.brightness}) contrast(${theme.contrast}) saturate(${theme.saturation})` }}>
                            <div style={{ background: '#0a0a0f', padding: 24, fontFamily: theme.fontFamily === 'System' ? 'system-ui' : `'${theme.fontFamily}', system-ui`, zoom: { small: 0.875, base: 1, large: 1.125 }[theme.fontSize] }}>
                                <p style={{ color: '#00ff41', fontFamily: 'monospace', fontWeight: 700, fontSize: 20 }}>{'<SR/>'}</p>
                                <p style={{ color: '#fff', fontSize: 28, fontWeight: 800, marginTop: 12 }}>I'm Siva R</p>
                                <p style={{ color: '#00d4ff', fontSize: 15 }}>Cybersecurity Enthusiast</p>
                                <p style={{ color: '#9ca3af', fontSize: 14, margin: '10px 0 16px' }}>This is how normal text looks on your site.</p>
                                <span style={{ background: 'linear-gradient(135deg,#00ff41,#00d4ff)', color: '#0a0a0f', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600 }}>View Projects</span>
                                <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 7, background: '#bd00ff', marginLeft: 16, verticalAlign: 'middle' }} />
                            </div>
                        </div>
                    </Card>
                    <div className="space-y-5">
                        <Card>
                            <h2 className="text-white font-semibold mb-3">Colours</h2>
                            <div className="grid grid-cols-2 gap-2">
                                {THEMES.map((t) => (
                                    <button key={t.id} type="button" aria-pressed={theme.themeId === t.id} onClick={() => edit({ themeId: t.id, hue: t.hue })} className={choice(theme.themeId === t.id)}>
                                        <span className="flex gap-1.5 mb-1">{t.preview.map((c) => <span key={c} className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: c }} />)}</span>
                                        {t.name} {saved?.themeId === t.id && <Badge color="green">On site</Badge>}
                                    </button>
                                ))}
                            </div>
                        </Card>
                        <Card className="space-y-4">
                            <h2 className="text-white font-semibold">Text</h2>
                            <Field label="Font"><div className="grid gap-2">{FONTS.map(([id, name]) => <button key={id} type="button" aria-pressed={theme.fontFamily === id} onClick={() => edit({ fontFamily: id })} className={choice(theme.fontFamily === id)}>{name}</button>)}</div></Field>
                            <Field label="Size"><div className="grid grid-cols-3 gap-2">{SIZES.map(([id, name]) => <button key={id} type="button" aria-pressed={theme.fontSize === id} onClick={() => edit({ fontSize: id })} className={choice(theme.fontSize === id)}>{name}</button>)}</div></Field>
                        </Card>
                        <Card className="space-y-4">
                            <h2 className="text-white font-semibold">Fine tuning</h2>
                            {SLIDERS.map(([key, name, min, max]) => (
                                <Field key={key} label={`${name}: ${Math.round(theme[key] * 100)}%`} htmlFor={`theme-${key}`}>
                                    <input id={`theme-${key}`} type="range" min={min} max={max} step={0.05} value={theme[key]} onChange={(e) => edit({ [key]: parseFloat(e.target.value) })} className="w-full accent-emerald-500" />
                                </Field>
                            ))}
                        </Card>
                    </div>
                </div>
            </ListState>
        </div>
    );
}
