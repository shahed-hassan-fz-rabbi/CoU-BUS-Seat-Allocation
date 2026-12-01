import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ArrowRight, Globe, AlertCircle } from "lucide-react";

const DEMO_ACCOUNTS = [
  { roleKey: "roleRider", email: "rider@cou.ac.bd", pass: "123456" },
  { roleKey: "roleChecker", email: "checker@cou.ac.bd", pass: "123456" },
  { roleKey: "roleAdmin", email: "admin@cou.ac.bd", pass: "123456" },
];

export default function LoginPage() {
  const { login, lang, t, toggleLang } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);

    if (res.success) {
      navigate("/", { replace: true });
    } else {
      setError(res.message);
    }
  };

  const fillDemo = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pass);
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#111827] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-[400px] space-y-4">
        {/* Language Toggle */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-600 hover:text-gray-900 hover:border-gray-300 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === "bn" ? "English" : "বাংলা"}</span>
          </button>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-[22px] p-7 sm:p-8 shadow-[0_12px_32px_rgba(15,23,42,0.07),0_1px_2px_rgba(15,23,42,0.04)] border border-gray-200/70">
          {/* Rounded CoU Emblem */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-full bg-[#0b3d2e] text-white flex items-center justify-center font-bold text-xs tracking-wide shadow-sm shrink-0">
              CoU
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#111827] leading-tight">
                {t.loginHeading}
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">{t.brandTitle}</p>
            </div>
          </div>

          <p className="text-xs text-gray-500 mb-5 leading-relaxed">{t.loginSub}</p>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {t.emailLabel}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rider@cou.ac.bd"
                className="w-full rounded-xl border border-gray-300 bg-[#f9fafb] px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-[#0b3d2e] focus:ring-2 focus:ring-[#0b3d2e]/15 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                {t.passwordLabel}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full rounded-xl border border-gray-300 bg-[#f9fafb] px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-[#0b3d2e] focus:ring-2 focus:ring-[#0b3d2e]/15 transition"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b3d2e] hover:bg-[#082e23] disabled:opacity-60 text-white py-2.5 px-4 text-sm font-semibold transition cursor-pointer"
            >
              <span>{submitting ? t.loggingIn : t.loginButton}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Subtle Demo Account Quick-Fill */}
          <div className="mt-6 pt-5 border-t border-gray-100">
            <div className="text-[11px] font-medium text-gray-500 mb-2.5">
              {t.demoAccountsTitle}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="rounded-xl border border-gray-200 bg-[#f9fafb] hover:bg-[#ecfdf5] hover:border-[#0b3d2e]/40 px-2 py-2 text-center transition cursor-pointer"
                >
                  <div className="text-xs font-semibold text-gray-800">{t[acc.roleKey]}</div>
                  <div className="text-[10px] text-gray-500 truncate mt-0.5">{acc.email.split("@")[0]}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
