import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FaQrcode, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';
import { QRCodeSVG } from 'qrcode.react';
import { authAPI } from '../utils/api';
import { Button, Card, PageHeader, useAdminUI } from './ui';

export default function ManageSecurity() {
    const { confirm } = useAdminUI();
    const [status, setStatus] = useState('loading'); // 'loading', 'disabled', 'enrolling', 'enabled'
    const [factors, setFactors] = useState([]);
    const [enrollData, setEnrollData] = useState(null);
    const [verifyCode, setVerifyCode] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        checkStatus();
    }, []);

    const checkStatus = async () => {
        try {
            const res = await authAPI.getUserFactors();
            setFactors(res.data);
            if (res.data.length > 0) {
                setStatus('enabled');
            } else {
                setStatus('disabled');
            }
        } catch (err) {
            setError('Failed to load security settings.');
            setStatus('disabled');
        }
    };

    const handleEnroll = async () => {
        setError('');
        setStatus('loading');
        try {
            const res = await authAPI.mfaEnroll();
            setEnrollData(res.data);
            setStatus('enrolling');
        } catch (err) {
            setError(err.message || 'Failed to start enrollment.');
            setStatus('disabled'); // Prevent UI lockup
        }
    };

    const handleVerify = async () => {
        setError('');
        setSuccess('');
        try {
            // First hit the challenge endpoint to get a challenge ID for this specific code attempt
            const challengeRes = await authAPI.mfaChallenge(enrollData.id);
            // Then verify the user's 6-digit code against the challenge ID
            await authAPI.mfaVerify(enrollData.id, challengeRes.data.id, verifyCode);

            setSuccess('Two-step login is on.');
            setVerifyCode('');
            setEnrollData(null);
            checkStatus(); // will switch back to 'enabled'
        } catch (err) {
            setError(err.message || 'Verification failed. Invalid code.');
        }
    };

    const handleDisable = async () => {
        if (!await confirm({ title: 'Turn off two-step login?', message: 'Anyone who learns your password will be able to log in.', confirmLabel: 'Turn off' })) return;

        setError('');
        setSuccess('');
        try {
            // Un-enroll all active TOTP factors
            for (const factor of factors) {
                await authAPI.mfaUnenroll(factor.id);
            }
            setSuccess('Two-step login is off.');
            checkStatus();
        } catch (err) {
            setError(err.message || 'Failed to disable 2FA.');
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader title="Two-step login" description="Adds a 6-digit code from your phone when you log in, so a stolen password is not enough. Each admin sets up their own." />

            {error && (
                <div className="bg-neon-red/10 border border-neon-red/30 text-neon-red p-4 rounded-lg font-mono text-sm">
                    ⚠️ {error}
                </div>
            )}
            {success && (
                <div className="bg-neon-green/10 border border-neon-green/30 text-neon-green p-4 rounded-lg font-mono text-sm">
                    ✅ {success}
                </div>
            )}

            <Card>
                {status === 'loading' && <p className="text-gray-400 font-mono animate-pulse">Checking security status...</p>}

                {status === 'enabled' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                        <div className="flex items-center gap-3 p-4 bg-neon-green/5 border border-neon-green/20 rounded-lg">
                            <FaCheckCircle className="text-neon-green text-2xl" />
                            <div>
                                <h3 className="text-white font-bold">Two-step login is on</h3>
                                <p className="text-gray-400 text-sm">Your account asks for a code from your authenticator app.</p>
                            </div>
                        </div>
                        <Button variant="danger" onClick={handleDisable}>
                            Turn off two-step login
                        </Button>
                    </motion.div>
                )}

                {status === 'disabled' && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                        <div className="flex items-center gap-3 p-4 bg-yellow-500/5 border border-yellow-500/20 rounded-lg">
                            <FaExclamationTriangle className="text-yellow-500 text-2xl" />
                            <div>
                                <h3 className="text-white font-bold">Two-step login is off</h3>
                                <p className="text-gray-400 text-sm">You need an authenticator app on your phone, such as Google Authenticator. Setup takes about a minute.</p>
                            </div>
                        </div>
                        <Button onClick={handleEnroll}>
                            <FaQrcode /> Set it up
                        </Button>
                    </motion.div>
                )}

                {status === 'enrolling' && enrollData && (
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                        <div className="p-6 bg-cyber-dark/80 rounded-xl border border-cyber-border text-center flex flex-col items-center">
                            <h3 className="text-white font-bold mb-4">1. Scan this code</h3>
                            <p className="text-gray-400 text-sm mb-6 max-w-sm">
                                Open Google Authenticator, Authy, or your another authenticator app and scan this QR code.
                            </p>

                            <div className="bg-white p-4 rounded-xl inline-block mb-6">
                                <QRCodeSVG
                                    value={`otpauth://totp/Siva%20Portfolio:${enrollData.totp.uri.split('?')[0].split(':').pop()}?secret=${enrollData.totp.secret}&issuer=Siva%20Portfolio&algorithm=SHA1&digits=6&period=30`}
                                    size={200}
                                />
                            </div>

                            <div className="w-full max-w-sm text-left">
                                <h3 className="text-white font-bold mb-2 text-center">2. Enter the code</h3>
                                <label className="block text-gray-400 text-sm mb-1 font-mono text-center">The 6-digit code shown in the app</label>
                                <input
                                    type="text"
                                    maxLength="6"
                                    value={verifyCode}
                                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                                    className="w-full text-center tracking-[1em] font-mono text-2xl bg-cyber-gray border border-cyber-border rounded-lg py-3 text-white focus:border-neon-green focus:outline-none transition-all mb-4"
                                    placeholder="000000"
                                />
                                <div className="flex gap-4">
                                    <Button
                                        variant="ghost"
                                        onClick={() => { setStatus('disabled'); setEnrollData(null); }}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        className="flex-1"
                                        onClick={handleVerify}
                                        disabled={verifyCode.length !== 6}
                                    >
                                        Turn on two-step login
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </Card>
        </div>
    );
}
