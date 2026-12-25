import { supabase } from './supabase';

export const isAuthenticated = () => {
    const token = localStorage.getItem('token');
    if (!token) return false;

    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return payload.exp * 1000 > Date.now();
    } catch (err) {
        return false;
    }
};

export const getToken = () => localStorage.getItem('token');

export const setToken = (token) => localStorage.setItem('token', token);

export const removeToken = () => localStorage.removeItem('token');

// Keep the stored token in step with the Supabase session.
// SIGNED_IN is ignored on purpose: it also fires after the password step,
// before 2FA is done. AdminLogin stores the token once login is complete.
supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
        removeToken();
    } else if (['TOKEN_REFRESHED', 'MFA_CHALLENGE_VERIFIED'].includes(event) && getToken() && session) {
        setToken(session.access_token);
    }
});

export const logout = async () => {
    try {
        await supabase.auth.signOut({ scope: 'local' });
    } finally {
        removeToken();
        window.location.href = '/admin/login';
    }
};
