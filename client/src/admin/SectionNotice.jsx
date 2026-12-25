import { useEffect, useState } from 'react';
import { Card, Switch, friendlyError, useAdminUI } from './ui';
import { loadSections, saveSections } from './helpers';

// "Is this section visible on the site?" switch at the top of a content page
export default function SectionNotice({ id, name }) {
    const { toast } = useAdminUI();
    const [sections, setSections] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => { loadSections().then(setSections).catch(() => { }); }, []);
    if (!sections) return null;

    const active = sections.find((s) => s.id === id).active;
    const toggle = async (next) => {
        setBusy(true);
        const updated = sections.map((s) => (s.id === id ? { ...s, active: next } : s));
        try {
            await saveSections(updated);
            setSections(updated);
            toast(next ? `${name} is now visible on your site.` : `${name} is now hidden from your site.`);
        } catch (err) {
            toast(friendlyError(err), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card className={`flex items-center justify-between gap-4 mb-5 !py-3 ${active ? '' : '!border-amber-500/50'}`}>
            <p className="text-sm text-gray-300">
                {active
                    ? <>The {name} section is <strong className="text-emerald-300">visible</strong> on your site.</>
                    : <>The {name} section is <strong className="text-amber-300">hidden</strong>, so visitors can't see anything here. Turn it on when you're ready.</>}
            </p>
            <Switch checked={active} onChange={toggle} disabled={busy} label={`Show ${name} section on site`} />
        </Card>
    );
}
