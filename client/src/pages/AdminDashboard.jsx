import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
    FaBars, FaBlog, FaCalendarAlt, FaCertificate, FaCogs, FaDownload, FaEnvelope, FaExternalLinkAlt, FaHome,
    FaKey, FaPalette, FaProjectDiagram, FaShieldAlt, FaSignOutAlt, FaTimes, FaToggleOn, FaUser,
} from 'react-icons/fa';
import { isAuthenticated, logout } from '../utils/auth';
import { authAPI, contactAPI } from '../utils/api';
import { SITE_URL } from '../utils/site';
import { AdminUIProvider, Button, FormModal, Loading, TextField, friendlyError, useAdminUI } from '../admin/ui';
import Dashboard from '../admin/Dashboard';
import ManageProjects from '../admin/ManageProjects';
import ManageBlogs from '../admin/ManageBlogs';
import ManageSkills from '../admin/ManageSkills';
import ManageCertifications from '../admin/ManageCertifications';
import ManageContent from '../admin/ManageContent';
import ManageTheme from '../admin/ManageTheme';
import ManageFeatures from '../admin/ManageFeatures';
import ManageSecurity from '../admin/ManageSecurity';
import ManageEvents from '../admin/ManageEvents';
import Messages from '../admin/Messages';

const ManageAnalytics = lazy(() => import('../admin/ManageAnalytics')); // pulls in the chart library

const MENU = [
    ['', [
        ['/dashboard', 'Home', FaHome],
        ['/messages', 'Messages', FaEnvelope],
    ]],
    ['Your content', [
        ['/content', 'Profile & contact', FaUser],
        ['/projects', 'Projects', FaProjectDiagram],
        ['/blogs', 'Blog posts', FaBlog],
        ['/skills', 'Skills', FaCogs],
        ['/certifications', 'Certifications', FaCertificate],
        ['/events', 'Events', FaCalendarAlt],
    ]],
    ['Your website', [
        ['/features', 'Sections & features', FaToggleOn],
        ['/theme', 'Colours & fonts', FaPalette],
        ['/analytics', 'Resume downloads', FaDownload],
    ]],
    ['Your account', [
        ['/security', 'Two-step login', FaShieldAlt],
    ]],
];

function PasswordModal({ onClose }) {
    const { toast } = useAdminUI();
    const empty = { password: '', repeat: '' };
    const [form, setForm] = useState(empty);
    const [busy, setBusy] = useState(false);

    const save = async () => {
        if (form.password.length < 10) return toast('Use at least 10 characters.', 'error');
        if (form.password !== form.repeat) return toast('The two passwords do not match.', 'error');
        setBusy(true);
        try {
            await authAPI.updatePassword(form.password);
            toast('Password changed. Use it the next time you log in.');
            onClose();
        } catch (err) { toast(friendlyError(err), 'error'); } finally { setBusy(false); }
    };
    return (
        <FormModal size="sm" title="Change password" form={form} initial={empty} onClose={onClose} onSubmit={save} footer={<Button type="submit" busy={busy}>Change password</Button>}>
            <TextField label="New password" type="password" autoComplete="new-password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} hint="At least 10 characters. Don't reuse one from another site." />
            <TextField label="New password again" type="password" autoComplete="new-password" value={form.repeat} onChange={(v) => setForm({ ...form, repeat: v })} />
        </FormModal>
    );
}

function Shell() {
    const { confirmLeave } = useAdminUI();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [unread, setUnread] = useState(0);
    const [changingPassword, setChangingPassword] = useState(false);

    const refreshUnread = useCallback(() => {
        contactAPI.getAll().then((r) => setUnread(r.data.filter((m) => !m.read).length)).catch(() => { });
    }, []);
    useEffect(() => { refreshUnread(); }, [refreshUnread]);
    useEffect(() => { setMenuOpen(false); }, [location]);

    // Ask before leaving a page with unsaved changes
    const go = async (e, to) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (await confirmLeave()) navigate(to);
    };
    const item = 'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors';
    const idle = 'text-gray-300 hover:text-white hover:bg-white/5';

    return (
        <div className="min-h-screen bg-[#0b0f14] flex font-sans">
            {menuOpen && <div onClick={() => setMenuOpen(false)} className="fixed inset-0 bg-black/60 z-40 md:hidden" />}

            <aside className={`fixed md:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 flex flex-col bg-[#11161d] border-r border-[#28303b] transition-transform ${menuOpen ? 'translate-x-0' : 'max-md:-translate-x-full max-md:invisible'}`}>
                <div className="flex items-center justify-between px-5 h-14 border-b border-[#28303b] shrink-0">
                    <span className="font-bold text-white"><span className="font-mono text-emerald-400">{'<SR/>'}</span> Admin</span>
                    <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="md:hidden p-2 text-gray-400"><FaTimes /></button>
                </div>
                <nav className="flex-1 overflow-y-auto p-3">
                    {MENU.map(([group, links]) => (
                        <div key={group} className="mb-4">
                            {group && <p className="px-3 mb-1 text-xs font-semibold text-gray-400">{group}</p>}
                            {links.map(([to, label, Icon]) => (
                                <NavLink key={to} to={to} onClick={(e) => go(e, to)} className={({ isActive }) => `${item} ${isActive ? 'bg-emerald-500/15 text-emerald-300 font-medium' : idle}`}>
                                    <Icon className="shrink-0" /> <span className="flex-1">{label}</span>
                                    {to === '/messages' && unread > 0 && <span className="bg-emerald-500 text-black text-xs font-bold rounded-full px-2" aria-label={`${unread} unread`}>{unread}</span>}
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>
                <div className="p-3 border-t border-[#28303b]">
                    <a href={SITE_URL} target="_blank" rel="noreferrer" className={`${item} ${idle}`}><FaExternalLinkAlt /> View my site</a>
                    <button type="button" onClick={() => { setMenuOpen(false); setChangingPassword(true); }} className={`${item} ${idle}`}><FaKey /> Change password</button>
                    <button type="button" onClick={async () => { if (await confirmLeave()) logout(); }} className={`${item} text-red-400 hover:bg-red-500/10`}><FaSignOutAlt /> Log out</button>
                </div>
            </aside>

            <main className="flex-1 min-w-0">
                <div className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-14 bg-[#11161d] border-b border-[#28303b]">
                    <span className="font-bold text-white"><span className="font-mono text-emerald-400">{'<SR/>'}</span> Admin</span>
                    <button type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)} className="relative p-2 text-gray-200 text-xl">
                        <FaBars />{unread > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-500" />}
                    </button>
                </div>
                <div className="p-4 md:p-8 max-w-5xl mx-auto">
                    <Suspense fallback={<Loading />}>
                        <Routes>
                            <Route path="dashboard" element={<Dashboard />} />
                            <Route path="messages" element={<Messages onChange={refreshUnread} />} />
                            <Route path="content" element={<ManageContent />} />
                            <Route path="projects" element={<ManageProjects />} />
                            <Route path="blogs" element={<ManageBlogs />} />
                            <Route path="skills" element={<ManageSkills />} />
                            <Route path="certifications" element={<ManageCertifications />} />
                            <Route path="events" element={<ManageEvents />} />
                            <Route path="features" element={<ManageFeatures />} />
                            <Route path="theme" element={<ManageTheme />} />
                            <Route path="analytics" element={<ManageAnalytics />} />
                            <Route path="security" element={<ManageSecurity />} />
                            <Route path="*" element={<Navigate to="/dashboard" replace />} />
                        </Routes>
                    </Suspense>
                </div>
            </main>
            {changingPassword && <PasswordModal onClose={() => setChangingPassword(false)} />}
        </div>
    );
}

export default function AdminDashboard() {
    if (!isAuthenticated()) return <Navigate to="/login" replace />;
    return <AdminUIProvider><Shell /></AdminUIProvider>;
}
