// Shared building blocks for the admin panel
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { FaCheckCircle, FaExclamationCircle, FaSearch, FaSpinner, FaTimes, FaUpload } from 'react-icons/fa';

/* ---------- Toasts, confirmation dialogs and unsaved-change warnings ---------- */

const AdminUIContext = createContext(null);
export const useAdminUI = () => useContext(AdminUIContext);

export const friendlyError = (err) => {
    const text = err?.message || '';
    if (/jwt|row-level security|permission denied|not authenticated|session/i.test(text)) {
        return 'Your login has expired or does not have permission. Log out, log in again and retry.';
    }
    if (/failed to fetch|network/i.test(text)) return 'Could not reach the server. Check your internet connection.';
    if (/duplicate key/i.test(text)) return 'That web address is already used. Choose a different one.';
    return text || 'Something went wrong. Please try again.';
};

export function AdminUIProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const [dialog, setDialog] = useState(null);
    const dirty = useRef(false);

    const toast = useCallback((message, type = 'success') => {
        const id = Math.random();
        setToasts((all) => [...all.slice(-2), { id, message, type }]);
        setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), type === 'error' ? 8000 : 3500);
    }, []);

    const confirm = useCallback((options) => new Promise((resolve) => setDialog({ ...options, resolve })), []);

    const setDirty = useCallback((value) => { dirty.current = value; }, []);
    const confirmLeave = useCallback(async () => {
        if (!dirty.current) return true;
        const leave = await confirm({
            title: 'Leave without saving?',
            message: 'You have changes that are not saved yet. They will be lost.',
            confirmLabel: 'Leave without saving',
            cancelLabel: 'Keep editing',
        });
        if (leave) dirty.current = false;
        return leave;
    }, [confirm]);

    useEffect(() => {
        const warn = (e) => { if (dirty.current) e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    const value = useMemo(() => ({ toast, confirm, setDirty, confirmLeave }), [toast, confirm, setDirty, confirmLeave]);
    const answer = (result) => { dialog.resolve(result); setDialog(null); };

    return (
        <AdminUIContext.Provider value={value}>
            {children}

            {dialog && (
                <Modal title={dialog.title} onClose={() => answer(false)} size="sm" layer="z-[70]">
                    <p className="text-gray-300 text-sm leading-relaxed">{dialog.message}</p>
                    <div className="flex justify-end gap-3 mt-6">
                        <Button variant="ghost" onClick={() => answer(false)}>{dialog.cancelLabel || 'Cancel'}</Button>
                        <Button variant="danger" onClick={() => answer(true)}>{dialog.confirmLabel || 'Delete'}</Button>
                    </div>
                </Modal>
            )}

            <div className="fixed bottom-20 right-4 left-4 sm:left-auto z-[80] space-y-2 sm:w-96" role="status" aria-live="polite">
                {toasts.map((t) => (
                    <div key={t.id} className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-xl bg-[#151b23] text-white ${t.type === 'error' ? 'border-red-500' : 'border-emerald-500'}`}>
                        {t.type === 'error'
                            ? <FaExclamationCircle className="text-red-400 mt-0.5 shrink-0" />
                            : <FaCheckCircle className="text-emerald-400 mt-0.5 shrink-0" />}
                        <span>{t.message}</span>
                    </div>
                ))}
            </div>
        </AdminUIContext.Provider>
    );
}

/* ---------- Loading a list, with a visible error instead of an empty page ---------- */

export function useList(fetcher) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const fetch = useRef(fetcher);

    const reload = useCallback(async () => {
        try {
            const res = await fetch.current();
            setItems(res.data || []);
            setError('');
        } catch (err) {
            setError(friendlyError(err));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { reload(); }, [reload]);
    return { items, setItems, loading, error, reload };
}

export function ListState({ loading, error, reload, children }) {
    if (loading) return <Loading />;
    if (error) {
        return (
            <Card className="text-center py-10">
                <p className="text-white font-semibold mb-1">This page could not be loaded</p>
                <p className="text-gray-400 text-sm mb-4">{error}</p>
                <Button onClick={reload}>Try again</Button>
            </Card>
        );
    }
    return children;
}

/* ---------- Layout ---------- */

export const Loading = () => (
    <div className="flex items-center justify-center gap-3 h-48 text-gray-400 text-sm">
        <FaSpinner className="animate-spin" /> Loading...
    </div>
);

export const Card = ({ className = '', ...props }) => (
    <div className={`bg-[#11161d] border border-[#28303b] rounded-xl p-5 ${className}`} {...props} />
);

export const PageHeader = ({ title, description, children }) => (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
            <h1 className="text-2xl font-bold text-white">{title}</h1>
            {description && <p className="text-gray-400 text-sm mt-1 max-w-2xl">{description}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2 shrink-0">{children}</div>}
    </div>
);

export const EmptyState = ({ title, message, children }) => (
    <Card className="text-center py-12 border-dashed">
        <p className="text-white font-semibold">{title}</p>
        <p className="text-gray-400 text-sm mt-1 mb-4">{message}</p>
        {children}
    </Card>
);

const BADGES = {
    green: 'bg-emerald-500/15 text-emerald-300',
    gray: 'bg-gray-500/20 text-gray-300',
    yellow: 'bg-amber-500/15 text-amber-300',
};
export const Badge = ({ color = 'gray', children }) => (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${BADGES[color]}`}>{children}</span>
);

const BUTTONS = {
    primary: 'bg-emerald-500 text-black hover:bg-emerald-400 font-semibold',
    secondary: 'bg-[#1d2530] text-gray-100 border border-[#364150] hover:bg-[#273140]',
    ghost: 'text-gray-300 hover:text-white hover:bg-white/5',
    danger: 'bg-red-600 text-white hover:bg-red-500 font-semibold',
    dangerGhost: 'text-red-400 hover:bg-red-500/10',
};
export const buttonClass = (variant = 'primary') =>
    `inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed ${BUTTONS[variant]}`;

export const Button = ({ variant = 'primary', busy, className = '', children, disabled, type = 'button', ...props }) => (
    <button type={type} disabled={disabled || busy} className={`${buttonClass(variant)} ${className}`} {...props}>
        {busy && <FaSpinner className="animate-spin" />}
        {children}
    </button>
);

export function Modal({ title, onClose, size = 'md', layer = 'z-50', children }) {
    const width = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-5xl' }[size];
    const box = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;

    useEffect(() => {
        const previous = document.activeElement;
        (box.current.querySelector('input:not([type=file]), textarea, select') || box.current).focus();
        const onKey = (e) => {
            const dialogs = document.querySelectorAll('[role=dialog]');
            const isTop = dialogs[dialogs.length - 1] === box.current;
            if (!isTop) return;
            if (e.key === 'Escape') close.current();
            if (e.key === 'Tab') {
                // Keep keyboard focus inside the dialog
                const all = [...box.current.querySelectorAll('button, a[href], input, textarea, select, [tabindex="0"], [contenteditable=true]')]
                    .filter((el) => !el.disabled && el.offsetParent);
                const edge = e.shiftKey ? all[0] : all[all.length - 1];
                if (document.activeElement === edge) {
                    e.preventDefault();
                    (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
                }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
    }, []);

    return (
        <div className={`fixed inset-0 ${layer} flex items-start sm:items-center justify-center bg-black/75 p-3 sm:p-6`}>
            <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
                className={`w-full ${width} max-h-full overflow-y-auto bg-[#11161d] border border-[#364150] rounded-xl shadow-2xl outline-none`}>
                <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#11161d] border-b border-[#28303b]">
                    <h2 className="text-lg font-bold text-white">{title}</h2>
                    <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/5"><FaTimes /></button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

// A dialog holding a form. Asks before throwing away changes.
export function FormModal({ title, form, initial, onClose, onSubmit, size, footer, children }) {
    const { confirm } = useAdminUI();
    const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
    const tryClose = async () => {
        if (!isDirty || await confirm({
            title: 'Close without saving?',
            message: 'Your changes will be lost.',
            confirmLabel: 'Close without saving',
            cancelLabel: 'Keep editing',
        })) onClose();
    };
    return (
        <Modal title={title} onClose={tryClose} size={size}>
            <form onSubmit={(e) => { e.preventDefault(); onSubmit(e); }} className="space-y-5">
                {children}
                <div className="sticky bottom-0 -mx-5 -mb-5 px-5 py-4 bg-[#11161d] border-t border-[#28303b] flex flex-wrap justify-end gap-3">
                    <Button variant="ghost" onClick={tryClose}>Cancel</Button>
                    {footer}
                </div>
            </form>
        </Modal>
    );
}

/* ---------- Form controls ---------- */

export const inputClass = 'w-full bg-[#0b0f14] border border-[#364150] rounded-lg px-3 py-2 text-white text-sm placeholder-gray-400 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400';

export const Field = ({ label, hint, htmlFor, optional, children }) => (
    <div>
        <label htmlFor={htmlFor} className="block text-gray-200 text-sm font-medium mb-1">
            {label}{optional && <span className="text-gray-400 font-normal"> (optional)</span>}
        </label>
        {children}
        {hint && <p className="text-gray-400 text-xs mt-1">{hint}</p>}
    </div>
);

export function TextField({ label, hint, optional, value, onChange, rows, ...props }) {
    const id = useId();
    const Tag = rows ? 'textarea' : 'input';
    return (
        <Field label={label} hint={hint} htmlFor={id} optional={optional}>
            <Tag id={id} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputClass} {...props} />
        </Field>
    );
}

// A list of short values: type one and press Enter or comma
export function TagField({ label, hint, optional, value = [], onChange, placeholder, suggestions = [] }) {
    const id = useId();
    const [text, setText] = useState('');
    const add = (raw) => {
        const next = raw.split(',').map((s) => s.trim()).filter((s) => s && !value.includes(s));
        if (next.length) onChange([...value, ...new Set(next)]);
        setText('');
    };
    const unused = suggestions.filter((s) => !value.includes(s));
    return (
        <Field label={label} hint={hint || 'Type one and press Enter. Click × to remove.'} htmlFor={id} optional={optional}>
            <div className="flex flex-wrap gap-2 bg-[#0b0f14] border border-[#364150] rounded-lg p-2 focus-within:border-emerald-400">
                {value.map((tag, i) => (
                    <span key={`${tag}-${i}`} className="inline-flex items-center gap-1 bg-[#1d2530] text-gray-100 text-sm rounded-md pl-2 pr-1 py-0.5">
                        {tag}
                        <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="p-1 text-gray-400 hover:text-red-400"><FaTimes size={10} /></button>
                    </span>
                ))}
                <input id={id} value={text} placeholder={value.length ? 'Add another...' : placeholder}
                    onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); add(text); }
                        if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
                    }}
                    onBlur={() => add(text)}
                    className="flex-1 min-w-[140px] bg-transparent text-white text-sm px-1 py-0.5 placeholder-gray-400 focus:outline-none" />
            </div>
            {unused.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-400">
                    Suggestions:
                    {unused.map((s) => (
                        <button key={s} type="button" onClick={() => add(s)} className="px-2 py-0.5 rounded-md border border-[#364150] text-gray-300 hover:border-emerald-400 hover:text-white">+ {s}</button>
                    ))}
                </div>
            )}
        </Field>
    );
}

export const Switch = ({ checked, onChange, label, disabled }) => (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:opacity-50 ${checked ? 'bg-emerald-500' : 'bg-gray-600'}`}>
        <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
);

export const SwitchRow = ({ title, description, checked, onChange, disabled }) => (
    <div className="flex items-center justify-between gap-4 py-3">
        <div>
            <p className="text-white text-sm font-medium">{title}</p>
            {description && <p className="text-gray-400 text-sm">{description}</p>}
        </div>
        <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
);

export const SearchBox = ({ value, onChange, placeholder }) => (
    <div className="relative mb-4 max-w-md">
        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={`${inputClass} pl-9`} />
    </div>
);

export function FileButton({ children, accept, maxMB, onFile, busy, disabled }) {
    const { toast } = useAdminUI();
    const input = useRef(null);
    const pick = (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const allowed = accept.split(',').some((a) => (a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a));
        if (!allowed) return toast('That file type is not supported here.', 'error');
        if (file.size > maxMB * 1024 * 1024) return toast(`That file is too big. The limit is ${maxMB} MB.`, 'error');
        onFile(file);
    };
    return (
        <>
            <input ref={input} type="file" accept={accept} className="hidden" onChange={pick} />
            <Button variant="secondary" busy={busy} disabled={disabled} onClick={() => input.current.click()}>
                {!busy && <FaUpload />} {busy ? 'Uploading...' : children}
            </Button>
        </>
    );
}
