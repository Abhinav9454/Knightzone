import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Mail,
  LockKeyhole,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { authApi } from "../services/api";
import { KnightLogo } from "../components/svg";

export default function ForgotPassword() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";
  const navigate = useNavigate();

  const [step, setStep] = useState(initialToken ? "reset" : "request"); // "request" | "reset" | "done"
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    try {
      setLoading(true);
      const res = await authApi.forgotPassword(email.trim());
      if (res?.resetToken) {
        setToken(res.resetToken);
      }
      setInfoMessage(
        res?.message ||
          "If an account exists for that email, reset instructions have been issued."
      );
      setStep("reset");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Unable to process password reset request. Please check your email address."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");

    if (!token.trim()) {
      setError("Enter your password reset token.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const res = await authApi.resetPassword({
        token: token.trim(),
        newPassword,
      });
      setInfoMessage(
        res?.message || "Password reset successful. You can now sign in with your new password."
      );
      setStep("done");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Invalid or expired reset token. Please request a new reset token."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] flex flex-col justify-between p-6 sm:p-10">
      <header className="flex items-center justify-between gap-4 max-w-5xl w-full mx-auto">
        <Link to="/" className="flex items-center gap-2.5">
          <KnightLogo className="h-9 w-9" />
          <span className="font-heading text-xl font-black tracking-tight text-[#0A0E1A]">
            KNIGHT<span className="text-[#E5322D]">ZONE</span>
          </span>
        </Link>

        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
        >
          <ArrowLeft size={14} /> Back to sign in
        </Link>
      </header>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-sm my-8"
      >
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
          <KeyRound size={22} />
        </div>

        <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
          Account Recovery
        </p>

        <h1 className="font-heading mt-2 text-2xl font-extrabold tracking-tight text-[#0A0E1A]">
          {step === "request"
            ? "Reset your password"
            : step === "reset"
            ? "Choose a new password"
            : "Password updated"}
        </h1>

        <p className="mt-2 text-sm text-[#5A6478]">
          {step === "request"
            ? "Enter the email linked to your Knightzone account to receive a one-time reset token."
            : step === "reset"
            ? "Enter your one-time reset token and choose a new password (min 6 characters)."
            : infoMessage}
        </p>

        {infoMessage && step !== "done" && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
            <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#059669]" />
            <span>{infoMessage}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === "request" && (
          <form onSubmit={handleRequestReset} className="mt-6 space-y-5">
            <div>
              <label htmlFor="reset-email" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Email address
              </label>
              <div className="relative">
                <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 pl-11 pr-4 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D32F2F] disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Sending reset request...
                </>
              ) : (
                <>
                  Send reset token <ArrowRight size={16} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setError("");
                setStep("reset");
              }}
              className="w-full text-center text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
            >
              Already have a reset token? Enter it directly
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleResetPassword} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-token" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                One-time reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 px-4 font-mono text-xs text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
              />
            </div>

            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                New password
              </label>
              <div className="relative">
                <LockKeyhole size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 pl-11 pr-11 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5A6478] hover:text-[#E5322D]"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 px-4 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D32F2F] disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Resetting password...
                </>
              ) : (
                <>
                  Reset password <ArrowRight size={16} />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setError("");
                setStep("request");
              }}
              className="w-full text-center text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
            >
              Request another reset token
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D32F2F]"
            >
              Continue to sign in <ArrowRight size={16} />
            </button>
          </div>
        )}
      </motion.div>

      <footer className="max-w-5xl w-full mx-auto flex justify-between text-xs text-[#5A6478]">
        <span>© Knightzone</span>
        <Link to="/" className="hover:text-[#E5322D]">
          Back to home
        </Link>
      </footer>
    </main>
  );
}
