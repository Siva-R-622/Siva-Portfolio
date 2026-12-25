// One deployment serves both sites; the hostname decides which one to show.
// Admin: admin.sivaramachandran.com (admin.localhost:5173 in development).
const { protocol, hostname, host } = window.location;

export const isAdminHost = hostname.startsWith('admin.');

// Address of the public site, also when called from the admin site
export const SITE_URL = hostname === 'admin.sivaramachandran.com'
    ? 'https://www.sivaramachandran.com'
    : `${protocol}//${isAdminHost ? host.slice('admin.'.length) : host}`;
