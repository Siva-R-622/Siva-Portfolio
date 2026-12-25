import { useState, useEffect } from 'react';
import { FaLinkedin, FaGithub, FaEnvelope, FaHeart } from 'react-icons/fa';
import { SiTryhackme } from 'react-icons/si';
import { settingsAPI } from '../utils/api';
import { DEFAULT_SOCIALS } from '../utils/defaults';

export default function Footer() {
    const [socials, setSocials] = useState(() => settingsAPI.peek('social_links') || DEFAULT_SOCIALS);

    useEffect(() => {
        settingsAPI.get('social_links')
            .then((res) => { if (res.data) setSocials(res.data); })
            .catch(() => { });
    }, []);

    const socialLinks = [
        { icon: FaLinkedin, href: socials.linkedin, label: 'LinkedIn' },
        { icon: SiTryhackme, href: socials.tryhackme, label: 'TryHackMe' },
        { icon: FaGithub, href: socials.github, label: 'GitHub' },
        { icon: FaEnvelope, href: socials.email ? `mailto:${socials.email}` : null, label: 'Email' },
    ].filter(link => link.href);

    return (
        <footer className="border-t border-cyber-border bg-cyber-dark/50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-xl font-bold font-mono neon-text">{'<SR/>'}</span>
                        <span className="text-gray-500 text-sm">|</span>
                        <span className="text-gray-400 text-sm">Cybersecurity Portfolio</span>
                    </div>

                    <div className="flex items-center gap-4">
                        {socialLinks.map((link) => (
                            <a
                                key={link.label}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-gray-400 hover:text-neon-green transition-colors duration-300 text-lg"
                                aria-label={link.label}
                            >
                                <link.icon aria-hidden="true" />
                            </a>
                        ))}
                    </div>

                    <p className="text-gray-500 text-sm flex items-center gap-1">
                        Built with <FaHeart className="text-neon-green text-xs" /> by Siva R
                    </p>
                </div>
            </div>
        </footer>
    );
}
