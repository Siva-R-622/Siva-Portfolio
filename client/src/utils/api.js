import { supabase } from './supabase';
import { SITE_URL, isAdminHost } from './site';
import { DEFAULT_SOCIALS } from './defaults';

// The Supabase client stores and refreshes the admin session itself,
// so admin calls use the same client as public ones.
const withAuth = () => supabase;

const handleResponse = async (promise) => {
    const { data, error } = await promise;
    if (error) {
        console.error('Supabase Error:', error);
        throw new Error(error.message);
    }
    return { data };
};

// For edits and deletes. The access rules filter out rows a login may not change
// without raising an error, so "no rows changed" has to be treated as a failure.
const handleWrite = async (promise) => {
    const res = await handleResponse(promise);
    if (!res.data?.length) throw new Error('Nothing was changed: permission denied, or the item no longer exists.');
    return res;
};

export const authAPI = {
    login: async (credentials) => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: credentials.username, // UI uses 'username' but Supabase uses email
            password: credentials.password
        });
        if (error) throw new Error(error.message);

        // Check if MFA is required for this user
        const { data: mfaData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (mfaData && mfaData.nextLevel === 'aal2' && mfaData.currentLevel === 'aal1') {
            const factors = await supabase.auth.mfa.listFactors();
            const totpFactor = factors.data?.totp.find(f => f.status === 'verified');
            if (totpFactor) {
                return { data: { requireMfa: true, factorId: totpFactor.id } };
            }
        }

        return { data: { token: data.session.access_token, requireMfa: false } };
    },
    updatePassword: async (newPassword) => {
        const { data, error } = await withAuth().auth.updateUser({ password: newPassword });
        if (error) throw new Error(error.message);
        return { data };
    },
    // --- MFA (TOTP) Methods ---
    mfaEnroll: async () => {
        // Clear any orphan 'unverified' factors to prevent "already exists" collision errors
        // This happens if the user clicks setup, closes the window, and clicks setup again later
        const factorsRes = await withAuth().auth.mfa.listFactors();
        if (factorsRes.data && factorsRes.data.totp) {
            for (const f of factorsRes.data.totp) {
                if (f.status === 'unverified') {
                    await withAuth().auth.mfa.unenroll({ factorId: f.id });
                }
            }
        }

        const hashName = `Admin Access (${new Date().toISOString()})`;
        const { data, error } = await withAuth().auth.mfa.enroll({
            factorType: 'totp',
            friendlyName: hashName
        });
        if (error) throw new Error(error.message);
        return { data };
    },
    mfaChallenge: async (factorId) => {
        const { data, error } = await withAuth().auth.mfa.challenge({ factorId });
        if (error) throw new Error(error.message);
        return { data };
    },
    mfaVerify: async (factorId, challengeId, code) => {
        const { data, error } = await withAuth().auth.mfa.verify({ factorId, challengeId, code });
        if (error) throw new Error(error.message);

        // Grab the updated session which now contains AAL2 claims
        const session = await supabase.auth.getSession();
        return { data: { token: session.data.session?.access_token } };
    },
    mfaUnenroll: async (factorId) => {
        const { data, error } = await withAuth().auth.mfa.unenroll({ factorId });
        if (error) throw new Error(error.message);
        return { data };
    },
    getUserFactors: async () => {
        const { data, error } = await withAuth().auth.mfa.listFactors();
        if (error) throw new Error(error.message);
        // Only return verified TOTP factors
        return { data: data.totp.filter(f => f.status === 'verified') };
    }
};

export const projectsAPI = {
    getAll: async () => {
        const res = await handleResponse(supabase.from('projects').select('*').eq('published', true).order('created_at', { ascending: false }));
        return {
            data: res.data.map(p => ({
                ...p, techStack: p.tech_stack, githubLink: p.github_link, liveLink: p.live_link
            }))
        };
    },
    getAllAdmin: async () => {
        const res = await handleResponse(withAuth().from('projects').select('*').order('created_at', { ascending: false }));
        return {
            data: res.data.map(p => ({
                ...p, techStack: p.tech_stack, githubLink: p.github_link, liveLink: p.live_link
            }))
        };
    },
    getOne: async (id) => {
        const res = await handleResponse(supabase.from('projects').select('*').eq('id', id).single());
        return {
            data: { ...res.data, techStack: res.data.tech_stack, githubLink: res.data.github_link, liveLink: res.data.live_link }
        };
    },
    create: (data) => {
        const payload = {
            title: data.title,
            description: data.description,
            tech_stack: data.techStack,
            github_link: data.githubLink,
            live_link: data.liveLink,
            featured: data.featured,
            published: data.published
        };
        return handleResponse(withAuth().from('projects').insert([payload]).select());
    },
    update: (id, data) => {
        const payload = {
            title: data.title,
            description: data.description,
            tech_stack: data.techStack,
            github_link: data.githubLink,
            live_link: data.liveLink,
            featured: data.featured,
            published: data.published
        };
        return handleWrite(withAuth().from('projects').update(payload).eq('id', id).select());
    },
    delete: (id) => handleWrite(withAuth().from('projects').delete().eq('id', id).select('id')),
};

export const blogsAPI = {
    getAll: async (tag) => {
        let query = supabase.from('blogs').select('*').eq('published', true).order('created_at', { ascending: false });
        if (tag) {
            query = query.contains('tags', [tag]);
        }
        const res = await handleResponse(query);
        return { data: res.data.map(b => ({ ...b, coverImage: b.cover_image, createdAt: b.created_at })) };
    },
    getAllAdmin: async () => {
        const res = await handleResponse(withAuth().from('blogs').select('*').order('created_at', { ascending: false }));
        return { data: res.data.map(b => ({ ...b, coverImage: b.cover_image, createdAt: b.created_at })) };
    },
    getBySlug: async (slug) => {
        const res = await handleResponse(supabase.from('blogs').select('*').eq('slug', slug).single());
        return { data: { ...res.data, coverImage: res.data.cover_image, createdAt: res.data.created_at } };
    },
    create: (data) => {
        const payload = {
            title: data.title,
            slug: data.slug,
            content: data.content,
            tags: data.tags,
            excerpt: data.excerpt,
            cover_image: data.coverImage,
            published: data.published
        };
        return handleResponse(withAuth().from('blogs').insert([payload]).select());
    },
    update: (id, data) => {
        const payload = {
            title: data.title,
            slug: data.slug,
            content: data.content,
            tags: data.tags,
            excerpt: data.excerpt,
            cover_image: data.coverImage,
            published: data.published
        };
        return handleWrite(withAuth().from('blogs').update(payload).eq('id', id).select());
    },
    delete: (id) => handleWrite(withAuth().from('blogs').delete().eq('id', id).select('id')),
};

export const skillsAPI = {
    getAll: () => handleResponse(supabase.from('skills').select('*').order('created_at', { ascending: false })),
    create: (data) => handleResponse(withAuth().from('skills').insert([data]).select()),
    update: (id, data) => handleWrite(withAuth().from('skills').update(data).eq('id', id).select()),
    delete: (id) => handleWrite(withAuth().from('skills').delete().eq('id', id).select('id')),
    renameCategory: (oldName, newName) => handleWrite(withAuth().from('skills').update({ category: newName }).eq('category', oldName).select()),
};

export const certificationsAPI = {
    getAll: () => handleResponse(supabase.from('certifications').select('*').order('order_index', { ascending: true })),
    create: (data) => handleResponse(withAuth().from('certifications').insert([data]).select()),
    update: (id, data) => handleWrite(withAuth().from('certifications').update(data).eq('id', id).select()),
    delete: (id) => handleWrite(withAuth().from('certifications').delete().eq('id', id).select('id')),
    updateOrder: async (orderedIds) => {
        // Supabase bulk updates can be tricky from the client. 
        // We'll map over each ID and send an update request.
        const promises = orderedIds.map((id, index) =>
            handleWrite(withAuth().from('certifications').update({ order_index: index }).eq('id', id).select('id'))
        );
        await Promise.all(promises);
        return { data: 'success' };
    }
};

export const eventsAPI = {
    getAll: () => handleResponse(supabase.from('events').select('*').order('date', { ascending: false })),
    create: (data) => handleResponse(withAuth().from('events').insert([data]).select()),
    update: (id, data) => handleWrite(withAuth().from('events').update(data).eq('id', id).select()),
    delete: (id) => handleWrite(withAuth().from('events').delete().eq('id', id).select('id')),
};

// Email notification for new messages
const sendContactEmail = async ({ name, email, message }) => {
    const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
            access_key: '858d4dd1-d07f-4cee-9b41-8cac8e6dfa47',
            name,
            email,
            message: `${message}\n\n--- Sent locally at: ${new Date().toLocaleString()} ---`,
        }),
        signal: AbortSignal.timeout(10000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error('Email notification was not accepted');
};

export const contactAPI = {
    // Saves the message and emails it. One failing does not stop the other;
    // it only throws if the message got through neither way.
    submitForm: async (data) => {
        const results = await Promise.allSettled([contactAPI.send(data), sendContactEmail(data)]);
        const failed = results.filter((r) => r.status === 'rejected');
        failed.forEach((r) => console.error('Contact form:', r.reason));
        if (failed.length === results.length) {
            throw new Error('Your message could not be sent. Please try again or email me directly.');
        }
    },
    send: (data) => handleResponse(supabase.from('contact_messages').insert([data])),
    getAll: () => handleResponse(withAuth().from('contact_messages').select('*').order('created_at', { ascending: false })),
    markRead: (id, read = true) => handleWrite(withAuth().from('contact_messages').update({ read }).eq('id', id).select()),
    delete: (id) => handleWrite(withAuth().from('contact_messages').delete().eq('id', id).select('id')),
};

// The account in the GitHub link saved in the admin panel
export const getGithubUsername = async () => {
    const saved = await settingsAPI.get('social_links').catch(() => null);
    const link = saved?.data?.github || DEFAULT_SOCIALS.github;
    return link.match(/github\.com\/([A-Za-z0-9-]+)/i)?.[1] || DEFAULT_SOCIALS.github.split('/').pop();
};

export const githubAPI = {
    getRepos: async () => {
        const username = await getGithubUsername();
        const response = await fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=20&type=owner`);
        if (!response.ok) throw new Error('Failed to fetch GitHub repos');
        const data = await response.json();
        return { data };
    },
};

// The public site reads all settings in one request and shares the result.
let settingsPromise = null;
let loadedSettings = null;
const loadPublicSettings = () => {
    if (!settingsPromise) {
        settingsPromise = handleResponse(supabase.from('settings').select('key, value'))
            .then(({ data }) => {
                loadedSettings = new Map(data.map((row) => [row.key, row.value]));
                return loadedSettings;
            })
            .catch((err) => {
                settingsPromise = null; // let the next call try again
                throw err;
            });
    }
    return settingsPromise;
};

export const settingsAPI = {
    preload: loadPublicSettings,
    // The value if it has already loaded, for use as a component's starting state
    peek: (key) => loadedSettings?.get(key),
    get: async (key) => {
        if (!isAdminHost) {
            const settings = await loadPublicSettings();
            return { data: settings.get(key) ?? null };
        }
        // The admin panel always reads the latest value
        const { data, error } = await supabase.from('settings').select('value').eq('key', key).single();
        if (error) {
            if (error.code === 'PGRST116') {
                return { data: null }; // Return null gracefully if setting doesn't exist
            }
            throw new Error(error.message);
        }
        return { data: data ? data.value : null };
    },
    set: async (key, value) => {
        return handleResponse(withAuth().from('settings').upsert({ key, value, updated_at: new Date().toISOString() }).select());
    },
};

export const storageAPI = {
    // Upload a file to a specific path in a bucket
    uploadFile: async (bucket, path, file) => {
        const { data, error } = await withAuth().storage.from(bucket).upload(path, file, { upsert: true });
        if (error) throw new Error(error.message);
        return { data };
    },
    // Get the public URL for a file
    getPublicUrl: (bucket, path) => {
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        // Files uploaded from the admin site must still link to the public site
        return { data: data.publicUrl.replace(window.location.origin, SITE_URL) };
    },
    // Delete a file
    deleteFile: async (bucket, path) => {
        const { data, error } = await withAuth().storage.from(bucket).remove([path]);
        if (error) throw new Error(error.message);
        return { data };
    }
};

// We don't export the generic axios instance anymore.
// We just export the individual API route collections.
export { supabase };
export default { authAPI, projectsAPI, blogsAPI, skillsAPI, certificationsAPI, eventsAPI, contactAPI, githubAPI, settingsAPI, storageAPI };
