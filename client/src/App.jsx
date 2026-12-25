import React, { useState, useEffect, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { settingsAPI } from './utils/api';
import { isAdminHost } from './utils/site';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import BlogPost from './pages/BlogPost';
import HackerModeToggle from './components/HackerModeToggle';
import HireMeModal from './components/HireMeModal';
import CommandPalette from './components/CommandPalette';
import ThemePicker from './components/ThemePicker';
import GlobalBackground from './components/GlobalBackground';
import NotFound from './pages/NotFound';

// Lazy-loaded routes for performance optimization
const SecurityLab = React.lazy(() => import('./pages/SecurityLab'));
const AdminApp = React.lazy(() => import('./pages/AdminApp'));
import useTheme from './hooks/useTheme';

function App() {
    const [loading, setLoading] = useState(true);
    const [seo, setSeo] = useState({
        title: 'Siva R | Cybersecurity Portfolio',
        description: 'Aspiring Ethical Hacker and Blue Team professional focused on vulnerability assessment and threat detection.',
        keywords: 'cybersecurity, ethical hacking, blue team, penetration testing, CTF, portfolio, security analyst',
        ogImage: 'https://api.dicebear.com/7.x/bottts/svg?seed=hacker'
    });
    useTheme();

    useEffect(() => {
        // Fetch SEO settings alongside the synthetic timer
        settingsAPI.get('seo_settings').then(res => {
            if (res.data) setSeo(prev => ({ ...prev, ...res.data }));
        }).catch(() => { });

        const timer = setTimeout(() => setLoading(false), 1200);
        return () => clearTimeout(timer);
    }, []);

    if (loading) return <LoadingScreen />;

    if (isAdminHost) {
        return (
            <div className="min-h-screen grid-bg relative z-0">
                <GlobalBackground />
                <Suspense fallback={<LoadingScreen />}>
                    <AdminApp />
                </Suspense>
            </div>
        );
    }

    return (
        <div className="min-h-screen grid-bg relative z-0">
            <GlobalBackground />
            <Helmet>
                <title>{seo.title}</title>
                <meta name="description" content={seo.description} />
                <meta name="keywords" content={seo.keywords} />
                <meta property="og:title" content={seo.title} />
                <meta property="og:description" content={seo.description} />
                <meta property="og:image" content={seo.ogImage} />
                <meta name="twitter:card" content="summary_large_image" />
            </Helmet>
            <HackerModeToggle />
            <HireMeModal />
            <CommandPalette />
            <ThemePicker />
            <Suspense fallback={<LoadingScreen />}>
                <Routes>
                    <Route
                        path="/"
                        element={
                            <div id="site-wrapper">
                                <Navbar />
                                <Home />
                                <Footer />
                            </div>
                        }
                    />
                    <Route
                        path="/blog/:slug"
                        element={
                            <div id="site-wrapper">
                                <Navbar />
                                <BlogPost />
                                <Footer />
                            </div>
                        }
                    />
                    <Route
                        path="/lab"
                        element={
                            <div id="site-wrapper">
                                <Navbar />
                                <SecurityLab />
                                <Footer />
                            </div>
                        }
                    />
                    {/* Catch-all 404 Route */}
                    <Route
                        path="*"
                        element={
                            <div id="site-wrapper">
                                <Navbar />
                                <NotFound />
                                <Footer />
                            </div>
                        }
                    />
                </Routes>
            </Suspense>
        </div>
    );
}

export default App;
