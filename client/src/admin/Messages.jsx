import { useState } from 'react';
import { FaReply, FaTrash } from 'react-icons/fa';
import { contactAPI } from '../utils/api';
import { Badge, Button, Card, EmptyState, ListState, PageHeader, SearchBox, buttonClass, friendlyError, useAdminUI, useList } from './ui';
import { formatDateTime } from './helpers';

export default function Messages({ onChange }) {
    const { toast, confirm } = useAdminUI();
    const list = useList(contactAPI.getAll);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('all');
    const unread = list.items.filter((m) => !m.read).length;

    const refresh = async () => { await list.reload(); onChange?.(); };

    const setRead = async (m, read) => {
        try { await contactAPI.markRead(m.id, read); refresh(); } catch (err) { toast(friendlyError(err), 'error'); }
    };
    const remove = async (m) => {
        if (!await confirm({ title: 'Delete this message?', message: `The message from ${m.name} will be deleted for good.` })) return;
        try { await contactAPI.delete(m.id); toast('Message deleted.'); refresh(); } catch (err) { toast(friendlyError(err), 'error'); }
    };

    const shown = list.items.filter((m) => (filter === 'all' || !m.read)
        && `${m.name} ${m.email} ${m.message}`.toLowerCase().includes(search.toLowerCase()));

    return (
        <div>
            <PageHeader title="Messages" description="Everything sent through the contact form on your site." />
            <ListState {...list}>
                {list.items.length > 0 && (
                    <div className="flex gap-2 mb-4">
                        {[['all', `All (${list.items.length})`], ['unread', `Unread (${unread})`]].map(([id, label]) => (
                            <Button key={id} variant={filter === id ? 'secondary' : 'ghost'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>
                        ))}
                    </div>
                )}
                {list.items.length > 5 && <SearchBox value={search} onChange={setSearch} placeholder="Search messages" />}
                <div className="space-y-3">
                    {shown.map((m) => (
                        <Card key={m.id} className={m.read ? '' : '!border-emerald-500/60'}>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
                                <h3 className="text-white font-semibold">{m.name}</h3>
                                {!m.read && <Badge color="green">New</Badge>}
                                <span className="text-gray-400 text-sm">{m.email}</span>
                                <span className="text-gray-400 text-xs sm:ml-auto">{formatDateTime(m.created_at)}</span>
                            </div>
                            <p className="text-gray-200 text-sm leading-relaxed whitespace-pre-wrap break-words">{m.message}</p>
                            <div className="flex flex-wrap gap-2 mt-4">
                                <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: your message on my portfolio')}`} onClick={() => !m.read && setRead(m, true)} className={buttonClass('secondary')}><FaReply /> Reply by email</a>
                                <Button variant="ghost" onClick={() => setRead(m, !m.read)}>{m.read ? 'Mark as unread' : 'Mark as read'}</Button>
                                <Button variant="dangerGhost" onClick={() => remove(m)}><FaTrash /> Delete</Button>
                            </div>
                        </Card>
                    ))}
                    {list.items.length === 0 && <EmptyState title="No messages yet" message="When someone uses your contact form, their message appears here." />}
                    {list.items.length > 0 && shown.length === 0 && <p className="text-gray-400 text-sm py-6 text-center">{search ? `Nothing matches "${search}".` : 'You have read everything.'}</p>}
                </div>
            </ListState>
        </div>
    );
}
