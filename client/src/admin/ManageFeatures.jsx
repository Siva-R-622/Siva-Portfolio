import { useEffect, useRef, useState } from 'react';
import { Reorder } from 'framer-motion';
import { FaArrowDown, FaArrowUp, FaGripVertical } from 'react-icons/fa';
import { settingsAPI } from '../utils/api';
import { Button, Card, ListState, PageHeader, Switch, SwitchRow, friendlyError, useAdminUI } from './ui';
import { SECTION_LABELS, loadSections, saveSections } from './helpers';

const DEFAULT_FLAGS = {
    showLiveIntegrations: false, showAdvancedTerminal: false, showHackerModeToggle: false, showProjectFilters: false,
    showHireMeModal: false, enableResumeTracking: false, showSecurityLab: true, showEventsSection: true,
    showUpcomingEvents: true, showPastEvents: true,
};

const GROUPS = [
    ['Pages and forms', [
        ['showSecurityLab', 'Security Lab page', 'Adds "Labs" to the menu, with your password, header, DNS, hash and JWT tools.'],
        ['showHireMeModal', '"Hire Me" button', 'A floating button that opens a freelance enquiry form. Enquiries arrive in Messages.'],
    ]],
    ['Extras', [
        ['showProjectFilters', 'Topic filters', 'Lets visitors filter projects and blog posts by technology or topic.'],
        ['showLiveIntegrations', 'Live GitHub and TryHackMe stats', 'Shows your GitHub activity chart and TryHackMe badge in About me.'],
        ['showAdvancedTerminal', 'Extra terminal commands', 'Adds ls, cd and cat to the terminal in About me.'],
        ['showHackerModeToggle', 'Hacker mode button', 'A button that switches the site to a green terminal look.'],
    ]],
    ['Events', [
        ['showUpcomingEvents', 'Show upcoming events', 'Only matters while the Events section is on.'],
        ['showPastEvents', 'Show past events', 'Only matters while the Events section is on.'],
    ]],
    ['Statistics', [
        ['enableResumeTracking', 'Count resume downloads', 'See the numbers under Resume downloads.'],
    ]],
];

export default function ManageFeatures() {
    const { toast } = useAdminUI();
    const [flags, setFlags] = useState(DEFAULT_FLAGS);
    const [sections, setSections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const latest = useRef([]);
    latest.current = sections;

    const load = async () => {
        setLoading(true);
        try {
            const [f, s] = await Promise.all([settingsAPI.get('feature_flags'), loadSections()]);
            setFlags({ ...DEFAULT_FLAGS, ...f.data });
            setSections(s);
            setError('');
        } catch (err) { setError(friendlyError(err)); } finally { setLoading(false); }
    };
    useEffect(() => { load(); }, []);

    const store = async (next, message) => {
        setSections(next);
        setBusy(true);
        try {
            await saveSections(next);
            setFlags((f) => ({ ...f, showEventsSection: next.find((s) => s.id === 'Events').active }));
            toast(message);
        } catch (err) { toast(friendlyError(err), 'error'); load(); } finally { setBusy(false); }
    };
    const move = (i, by) => {
        const next = [...sections];
        next.splice(i + by, 0, next.splice(i, 1)[0]);
        store(next, 'Order saved.');
    };
    const toggleFlag = async (key, title, value) => {
        const next = { ...flags, [key]: value };
        setFlags(next);
        setBusy(true);
        try {
            await settingsAPI.set('feature_flags', next);
            toast(`${title}: ${value ? 'on' : 'off'}.`);
        } catch (err) { setFlags(flags); toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };

    return (
        <div>
            <PageHeader title="Sections & features" description="Choose what visitors see. Every switch saves by itself and takes effect straight away." />
            <ListState loading={loading} error={error} reload={load}>
                <h2 className="text-white font-semibold mb-1">Homepage sections</h2>
                <p className="text-gray-400 text-sm mb-3">Drag a row, or use the arrows, to change the order. Switch a section off to hide it.</p>
                <Reorder.Group axis="y" values={sections} onReorder={setSections} className="space-y-2 mb-8">
                    {sections.map((s, i) => (
                        <Reorder.Item key={s.id} value={s} onDragEnd={() => store(latest.current, 'Order saved.')} className="flex items-center gap-3 bg-[#11161d] border border-[#28303b] rounded-xl px-4 py-2.5 cursor-grab active:cursor-grabbing">
                            <FaGripVertical className="text-gray-400 shrink-0 hidden sm:block" />
                            <span className={`flex-1 text-sm font-medium ${s.active ? 'text-white' : 'text-gray-400'}`}>{SECTION_LABELS[s.id]}{!s.active && ' (hidden)'}</span>
                            <Button variant="ghost" className="!px-2" aria-label={`Move ${s.id} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}><FaArrowUp /></Button>
                            <Button variant="ghost" className="!px-2" aria-label={`Move ${s.id} down`} disabled={busy || i === sections.length - 1} onClick={() => move(i, 1)}><FaArrowDown /></Button>
                            <Switch checked={s.active} disabled={busy} label={`Show ${s.id} section`}
                                onChange={(v) => store(sections.map((x) => (x.id === s.id ? { ...x, active: v } : x)), `${SECTION_LABELS[s.id]} is now ${v ? 'visible' : 'hidden'}.`)} />
                        </Reorder.Item>
                    ))}
                </Reorder.Group>

                {GROUPS.map(([name, items]) => (
                    <section key={name} className="mb-6">
                        <h2 className="text-white font-semibold mb-2">{name}</h2>
                        <Card className="!py-1 divide-y divide-[#28303b]">
                            {items.map(([key, title, description]) => (
                                <SwitchRow key={key} title={title} description={description} checked={!!flags[key]} disabled={busy} onChange={(v) => toggleFlag(key, title, v)} />
                            ))}
                        </Card>
                    </section>
                ))}
            </ListState>
        </div>
    );
}
