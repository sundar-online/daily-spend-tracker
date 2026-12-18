import { useState } from "react";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
} from "firebase/auth";
import { S, FontLink } from "../styles/shared.jsx";
import { auth } from "../utils/firebaseClient";
import { LuMail, LuLock, LuPlay } from "react-icons/lu";

export default function AuthScreen({ onLogin, showToast }) {
    const [mode, setMode] = useState("login");
    const [f, setF] = useState({ email: "", password: "", confirm: "" });
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [resetSending, setResetSending] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setErr("");
        if (!f.email.trim() || !f.password) return setErr("All fields required.");

        setLoading(true);
        try {
            await setPersistence(
                auth,
                rememberMe ? browserLocalPersistence : browserSessionPersistence
            );
            if (mode === "signup") {
                if (f.password !== f.confirm) {
                    setLoading(false);
                    return setErr("Passwords don't match.");
                }
                if (f.password.length < 6) {
                    setLoading(false);
                    return setErr("Password must be at least 6 characters.");
                }
                const cred = await createUserWithEmailAndPassword(auth, f.email.trim(), f.password);
                if (showToast) showToast("Welcome to SpendSmart!", "success");
                onLogin({ id: cred.user.uid, email: cred.user.email });
            } else {
                const cred = await signInWithEmailAndPassword(auth, f.email.trim(), f.password);
                if (showToast) showToast("Welcome back!", "success");
                onLogin({ id: cred.user.uid, email: cred.user.email });
            }
        } catch (ex) {
            const code = ex.code || "";
            if (code === "auth/user-not-found" || code === "auth/wrong-password" || code === "auth/invalid-credential") {
                setErr("Invalid email or password.");
            } else if (code === "auth/email-already-in-use") {
                setErr("An account with this email already exists.");
            } else if (code === "auth/invalid-email") {
                setErr("Please enter a valid email address.");
            } else if (code === "auth/too-many-requests") {
                setErr("Too many attempts. Please try again later.");
            } else {
                setErr(ex.message || "Something went wrong.");
            }
        }
        setLoading(false);
    };

    const handlePasswordReset = async (e) => {
        e.preventDefault();
        setErr("");
        const email = f.email.trim();
        if (!email) {
            setErr("Enter your email address above to receive a password reset link.");
            return;
        }
        setResetSending(true);
        try {
            await sendPasswordResetEmail(auth, email);
            if (showToast) showToast("Password reset email sent! Check your inbox.", "success");
        } catch (ex) {
            const code = ex.code || "";
            if (code === "auth/invalid-email") {
                setErr("Please enter a valid email address.");
            } else if (code === "auth/user-not-found") {
                setErr("No account found with this email address.");
            } else if (code === "auth/too-many-requests") {
                setErr("Too many reset requests. Please try again later.");
            } else {
                setErr(ex.message || "Failed to send password reset email.");
            }
        } finally {
            setResetSending(false);
        }
    };

    return (
        <div style={{ ...S.app, minHeight: "100vh", display: "flex" }}>
            <FontLink />
            <style>{`
                .auth-container {
                    display: flex;
                    width: 100%;
                    height: 100vh;
                    overflow: hidden;
                }
                .auth-left-panel {
                    flex: 1.3;
                    background: linear-gradient(135deg, var(--primary) 0%, #3B82F6 100%);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    color: #FFFFFF;
                    position: relative;
                    padding: 48px;
                }
                .auth-right-panel {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 40px 24px;
                    background: var(--bg-primary);
                    position: relative;
                    overflow-y: auto;
                }
                .auth-svg-wrap {
                    position: relative;
                    width: 320px;
                    height: 320px;
                    margin-bottom: 30px;
                }
                .coin-float-1 {
                    animation: floatCoin 3s ease-in-out infinite;
                }
                .coin-float-2 {
                    animation: floatCoin 3.5s ease-in-out infinite 0.5s;
                }
                .coin-float-3 {
                    animation: floatCoin 2.8s ease-in-out infinite 1s;
                }
                .wallet-shake {
                    animation: pulseWallet 4s ease-in-out infinite;
                    transform-origin: center;
                }
                .auth-social-btn {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    padding: 10px;
                    background: var(--input-bg);
                    border: 1px solid var(--card-border);
                    border-radius: 10px;
                    color: var(--text-primary);
                    font-size: 13px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                }
                .auth-social-btn:hover {
                    background: var(--card-border);
                    transform: translateY(-1px);
                }
                @keyframes floatCoin {
                    0%, 100% { transform: translateY(0px) rotate(0deg); }
                    50% { transform: translateY(-12px) rotate(8deg); }
                }
                @keyframes pulseWallet {
                    0%, 100% { transform: scale(1); }
                    50% { transform: scale(1.03) rotate(-2deg); }
                }
                @media (max-width: 900px) {
                    .auth-left-panel {
                        display: none;
                    }
                    .auth-right-panel {
                        flex: 1;
                        width: 100%;
                    }
                }
            `}</style>

            <div className="auth-container">
                {/* Left Panel - Illustration */}
                <div className="auth-left-panel">
                    <div style={{ position: "absolute", inset: 0, opacity: 0.15, background: "radial-gradient(circle, rgba(255,255,255,0.2) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />

                    <div className="auth-svg-wrap">
                        <svg viewBox="0 0 400 400" width="100%" height="100%">
                            {/* Glow effects */}
                            <defs>
                                <radialGradient id="glow" cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.3" />
                                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                                </radialGradient>
                            </defs>
                            <circle cx="200" cy="200" r="140" fill="url(#glow)" />

                            {/* Wallet Illustration */}
                            <g className="wallet-shake">
                                <rect x="120" y="160" width="160" height="110" rx="16" fill="#1E293B" stroke="#FFFFFF" strokeWidth="4" />
                                <path d="M 120,180 L 280,180" stroke="#FFFFFF" strokeWidth="4" strokeDasharray="6 4" />
                                <rect x="220" y="195" width="50" height="34" rx="8" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="3" />
                                <circle cx="236" cy="212" r="4" fill="#FFFFFF" />
                            </g>

                            {/* Floating Coins */}
                            <g className="coin-float-1">
                                <circle cx="100" cy="120" r="24" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="3" />
                                <text x="100" y="127" fontSize="20" fontWeight="bold" textAnchor="middle" fill="#FFFFFF">$</text>
                            </g>
                            <g className="coin-float-2">
                                <circle cx="280" cy="110" r="20" fill="#34D399" stroke="#FFFFFF" strokeWidth="3" />
                                <text x="280" y="116" fontSize="16" fontWeight="bold" textAnchor="middle" fill="#FFFFFF">₹</text>
                            </g>
                            <g className="coin-float-3">
                                <circle cx="220" cy="90" r="16" fill="#60A5FA" stroke="#FFFFFF" strokeWidth="2.5" />
                                <text x="220" y="95" fontSize="14" fontWeight="bold" textAnchor="middle" fill="#FFFFFF">€</text>
                            </g>
                        </svg>
                    </div>

                    <h1 style={{ fontFamily: "var(--heading-family)", fontSize: 36, fontWeight: 900, margin: "0 0 12px", textShadow: "0 4px 10px rgba(0,0,0,0.15)" }}>SpendSmart</h1>
                    <p style={{ fontSize: 16, color: "rgba(255,255,255,0.8)", fontWeight: 500, margin: 0, textAlign: "center", maxWidth: 360, lineHeight: 1.5 }}>
                        Track every rupee, plan allocations, and secure your financial peace of mind.
                    </p>
                </div>

                {/* Right Panel - Glass Card form */}
                <div className="auth-right-panel">
                    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse 60% 50% at 50% 0%, var(--accent-glow) 0%, transparent 70%)" }} />

                    <div style={{ width: "100%", maxWidth: 400, position: "relative" }}>
                        <div style={{ textAlign: "center", marginBottom: 32 }}>
                            <div style={{ fontSize: 44, marginBottom: 8, display: "inline-block" }}>💸</div>
                            <h2 style={{ fontFamily: "var(--heading-family)", fontSize: 28, fontWeight: 900, margin: 0, background: "var(--primary-gradient)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                                {mode === "login" ? "Welcome back" : "Get started"}
                            </h2>
                            <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
                                {mode === "login" ? "Log in to access your dashboard" : "Create a secure account today"}
                            </p>
                        </div>

                        <div style={{ ...S.card }}>
                            <div style={{ display: "flex", background: "var(--input-bg)", borderRadius: 12, padding: 3, marginBottom: 24 }}>
                                {["login", "signup"].map(t => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => { setMode(t); setErr(""); }}
                                        style={{
                                            flex: 1,
                                            padding: "10px 0",
                                            border: "none",
                                            borderRadius: 10,
                                            cursor: "pointer",
                                            fontFamily: "inherit",
                                            fontWeight: 700,
                                            fontSize: 13,
                                            background: mode === t ? "var(--primary-gradient)" : "transparent",
                                            color: mode === t ? "#FFFFFF" : "var(--text-secondary)",
                                            transition: "all 0.2s ease"
                                        }}
                                    >
                                        {t === "login" ? "Log In" : "Sign Up"}
                                    </button>
                                ))}
                            </div>

                            <form onSubmit={submit}>
                                <div style={{ marginBottom: 16 }}>
                                    <label style={S.label}>Email Address</label>
                                    <div style={{ position: "relative" }}>
                                        <input
                                            type="email"
                                            value={f.email}
                                            onChange={e => setF(p => ({ ...p, email: e.target.value }))}
                                            placeholder="you@example.com"
                                            style={{ ...S.input, paddingLeft: 42 }}
                                        />
                                        <LuMail size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)" }} />
                                    </div>
                                </div>

                                <div style={{ marginBottom: 16 }}>
                                    <label style={S.label}>Password</label>
                                    <div style={{ position: "relative" }}>
                                        <input
                                            type="password"
                                            value={f.password}
                                            onChange={e => setF(p => ({ ...p, password: e.target.value }))}
                                            placeholder="••••••••"
                                            style={{ ...S.input, paddingLeft: 42 }}
                                        />
                                        <LuLock size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)" }} />
                                    </div>
                                </div>

                                {mode === "signup" && (
                                    <div style={{ marginBottom: 16 }}>
                                        <label style={S.label}>Confirm Password</label>
                                        <div style={{ position: "relative" }}>
                                            <input
                                                type="password"
                                                value={f.confirm}
                                                onChange={e => setF(p => ({ ...p, confirm: e.target.value }))}
                                                placeholder="Re-enter password"
                                                style={{ ...S.input, paddingLeft: 42 }}
                                            />
                                            <LuLock size={16} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--text-tertiary)" }} />
                                        </div>
                                    </div>
                                )}

                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-secondary)", cursor: "pointer" }}>
                                        <input
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={e => setRememberMe(e.target.checked)}
                                            style={{ accentColor: "var(--primary)" }}
                                        />
                                        Remember me
                                    </label>
                                    {mode === "login" && (
                                        <button
                                            type="button"
                                            onClick={handlePasswordReset}
                                            disabled={resetSending}
                                            style={{ fontSize: 13, color: "var(--primary)", background: "none", border: "none", padding: 0, cursor: resetSending ? "wait" : "pointer", fontWeight: 600, fontFamily: "inherit" }}
                                        >
                                            {resetSending ? "Sending…" : "Forgot password?"}
                                        </button>
                                    )}
                                </div>

                                {err && <p style={{ color: "var(--danger)", fontSize: 12, textAlign: "center", margin: "0 0 12px", fontWeight: 600 }}>{err}</p>}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    style={{
                                        ...S.btn,
                                        width: "100%",
                                        background: loading ? "rgba(99, 102, 241, 0.5)" : "var(--primary-gradient)",
                                        color: "#FFFFFF",
                                        fontSize: 15,
                                        padding: "14px",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 8,
                                        boxShadow: "0 4px 12px rgba(99, 102, 241, 0.2)",
                                        opacity: loading ? 0.8 : 1
                                    }}
                                >
                                    {loading ? "Please wait…" : (
                                        <>
                                            {mode === "login" ? "Log In" : "Create Account"}
                                            <LuPlay size={14} style={{ fill: "#FFFFFF" }} />
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
