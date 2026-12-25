import { settingsAPI, storageAPI } from '../utils/api';

export const formatDate = (value) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (value) => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

// Rich text to a one-line plain preview
export const plainText = (html = '') => new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();

// Uploads a file under a unique name and returns its public address
export const uploadFile = async (folder, file) => {
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    await storageAPI.uploadFile('uploads', path, file);
    return { path, url: storageAPI.getPublicUrl('uploads', path).data };
};

// Deletes an uploaded file by its public address. Links to other sites are left
// alone, and a failure is only logged: a leftover file must not block an edit.
export const deleteUploaded = async (url) => {
    const path = url?.split('/public/uploads/')[1];
    if (!path) return;
    try {
        await storageAPI.deleteFile('uploads', decodeURIComponent(path));
    } catch (err) {
        console.error('Could not delete file', err);
    }
};

/* Homepage sections. Blog and Events also have an older on/off setting each, so
   both are read together and always saved together: one switch, one answer. */
export const SECTION_LABELS = {
    Hero: 'Intro (top of page)', About: 'About me', Skills: 'Skills', Projects: 'Projects',
    Certifications: 'Certifications', Events: 'Events', Blog: 'Blog', Contact: 'Contact',
};

export const loadSections = async () => {
    const [layout, flags, blog] = await Promise.all([
        settingsAPI.get('site_layout'), settingsAPI.get('feature_flags'), settingsAPI.get('showBlogSection'),
    ]);
    const saved = (Array.isArray(layout.data) ? layout.data : []).map((s) => (typeof s === 'string' ? { id: s, active: true } : s));
    const missing = Object.keys(SECTION_LABELS).filter((id) => !saved.some((s) => s.id === id)).map((id) => ({ id, active: true }));
    return [...saved, ...missing].filter((s) => SECTION_LABELS[s.id]).map((s) => ({
        ...s,
        active: s.active
            && !(s.id === 'Blog' && blog.data === false)
            && !(s.id === 'Events' && flags.data?.showEventsSection === false),
    }));
};

export const saveSections = async (sections) => {
    const isOn = (id) => sections.find((s) => s.id === id)?.active !== false;
    const flags = (await settingsAPI.get('feature_flags')).data || {};
    await settingsAPI.set('site_layout', sections);
    await settingsAPI.set('showBlogSection', isOn('Blog'));
    if ((flags.showEventsSection !== false) !== isOn('Events')) {
        await settingsAPI.set('feature_flags', { ...flags, showEventsSection: isOn('Events') });
    }
};
