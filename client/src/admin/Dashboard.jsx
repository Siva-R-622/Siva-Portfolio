import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaBlog, FaCertificate, FaCheckCircle, FaExclamationTriangle, FaFileUpload, FaProjectDiagram } from 'react-icons/fa';
import { authAPI, blogsAPI, certificationsAPI, contactAPI, projectsAPI, settingsAPI, skillsAPI } from '../utils/api';
import { Card, Loading, PageHeader, buttonClass } from './ui';
import { formatDate } from './helpers';

const QUICK = [
    ['Add a project', '/projects', { openNew: true }, FaProjectDiagram],
    ['Write a post', '/blogs', { openNew: true }, FaBlog],
    ['Add a certification', '/certifications', { openNew: true }, FaCertificate],
    ['Update my resume', '/content', { tab: 'resume' }, FaFileUpload],
];

export default function Dashboard() {
    const [data, setData] = useState(null);

    useEffect(() => {
        const names = ['messages', 'projects', 'blogs', 'skills', 'certifications', 'resumes', 'factors'];
        Promise.allSettled([
            contactAPI.getAll(), projectsAPI.getAllAdmin(), blogsAPI.getAllAdmin(), skillsAPI.getAll(),
            certificationsAPI.getAll(), settingsAPI.get('resumeVersions'), authAPI.getUserFactors(),
        ]).then((results) => setData(Object.fromEntries(names.map((n, i) => [n, results[i].status === 'fulfilled' ? results[i].value.data || [] : null]))));
    }, []);

    if (!data) return <Loading />;

    const unread = data.messages?.filter((m) => !m.read) || [];
    const drafts = [...(data.projects || []).filter((p) => p.published === false), ...(data.blogs || []).filter((b) => !b.published)];
    const failed = Object.values(data).some((v) => v === null);
    const todo = [
        unread.length > 0 && [`${unread.length} new message${unread.length > 1 ? 's' : ''} to read`, 'Read', '/messages'],
        data.resumes?.some((r) => r.active) === false && ['No resume uploaded, so visitors cannot download one', 'Upload', '/content', { tab: 'resume' }],
        data.factors?.length === 0 && ['Two-step login is off for your account', 'Turn on', '/security'],
        drafts.length > 0 && [`${drafts.length} draft${drafts.length > 1 ? 's' : ''} not published: ${drafts.slice(0, 2).map((d) => d.title).join(', ')}`, 'Review', data.projects?.some((p) => p.published === false) ? '/projects' : '/blogs'],
    ].filter(Boolean);
    const counts = [['Projects', data.projects, '/projects'], ['Blog posts', data.blogs, '/blogs'], ['Skills', data.skills, '/skills'], ['Certifications', data.certifications, '/certifications']];

    return (
        <div className="space-y-6">
            <PageHeader title="Welcome back" description="What needs your attention, and shortcuts to the things you do most." />

            {failed && <Card className="!border-red-500/60 text-sm text-gray-200">Some information could not be loaded. If this keeps happening, log out and log in again.</Card>}

            <Card>
                <h2 className="text-white font-semibold mb-2">To do</h2>
                {todo.length === 0 && !failed && <p className="flex items-center gap-2 text-gray-300 text-sm"><FaCheckCircle className="text-emerald-400" /> All done. Nothing needs your attention.</p>}
                <ul className="divide-y divide-[#28303b]">
                    {todo.map(([text, action, to, state]) => (
                        <li key={to + text} className="flex items-center gap-3 py-2.5 text-sm">
                            <FaExclamationTriangle className="text-amber-400 shrink-0" />
                            <span className="text-gray-200 flex-1">{text}</span>
                            <Link to={to} state={state} className={buttonClass('secondary')}>{action}</Link>
                        </li>
                    ))}
                </ul>
            </Card>

            <div>
                <h2 className="text-white font-semibold mb-3">Quick actions</h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {QUICK.map(([label, to, state, Icon]) => (
                        <Link key={label} to={to} state={state} className="flex flex-col sm:flex-row items-center gap-3 bg-[#11161d] border border-[#28303b] rounded-xl p-4 text-sm text-center sm:text-left text-white hover:border-emerald-400">
                            <Icon className="text-emerald-400 text-xl shrink-0" /> {label}
                        </Link>
                    ))}
                </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
                <Card>
                    <div className="flex items-center justify-between mb-2">
                        <h2 className="text-white font-semibold">Latest messages</h2>
                        <Link to="/messages" className="text-emerald-300 text-sm inline-flex items-center gap-1">See all <FaArrowRight size={10} /></Link>
                    </div>
                    {!data.messages?.length && <p className="text-gray-400 text-sm">No messages yet.</p>}
                    {data.messages?.slice(0, 3).map((m) => (
                        <Link key={m.id} to="/messages" className="block py-2 border-t border-[#28303b] first-of-type:border-0">
                            <p className="flex justify-between gap-3 text-sm"><span className={m.read ? 'text-gray-300' : 'text-white font-semibold'}>{m.name}</span><span className="text-gray-400 text-xs shrink-0">{formatDate(m.created_at)}</span></p>
                            <p className="text-gray-400 text-sm truncate">{m.message}</p>
                        </Link>
                    ))}
                </Card>
                <Card>
                    <h2 className="text-white font-semibold mb-3">Your content</h2>
                    <div className="grid grid-cols-2 gap-3">
                        {counts.map(([label, items, to]) => (
                            <Link key={label} to={to} className="bg-[#0b0f14] border border-[#28303b] rounded-lg p-3 hover:border-emerald-400">
                                <p className="text-2xl font-bold text-white">{items ? items.length : '–'}</p>
                                <p className="text-gray-400 text-sm">{label}</p>
                            </Link>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    );
}
