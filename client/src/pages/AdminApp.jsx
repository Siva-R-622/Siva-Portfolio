import { Routes, Route } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';

// Everything served on the admin subdomain
export default function AdminApp() {
    return (
        <>
            <Helmet>
                <title>Admin | Siva R</title>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>
            <Routes>
                <Route path="/login" element={<AdminLogin />} />
                <Route path="/*" element={<AdminDashboard />} />
            </Routes>
        </>
    );
}
