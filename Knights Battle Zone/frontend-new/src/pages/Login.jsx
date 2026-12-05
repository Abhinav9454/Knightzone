import { useState } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  Code2,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { KnightLogo } from "../components/svg";

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const destination =
    location.state?.from || searchParams.get("redirect") || "/dashboard";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await login({ email, password });
      navigate(destination);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "Invalid email or password. Please check your credentials.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-[#F4F5F8] text-[#0A0E1A] lg:grid-cols-[1.05fr_0.95fr]">
      {/* Left Brand Panel */}
      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-[#E5E7EB] bg-white p-10 lg:flex xl:p-14">
        <Link to="/" className="flex w-fit items-center gap-3">
          <KnightLogo className="h-10 w-10" animated />
          <span className="font-heading text-2xl font-black tracking-tight text-[#0A0E1A]">
            KNIGHT<span className="text-[#E5322D]">ZONE</span>
          </span>
        </Link>

        <div className="max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
            <Code2 size={14} />
            Built for problem solvers
          </span>

          <h1 className="font-heading mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight text-[#0A0E1A] xl:text-6xl">
            Your next
            <br />
            breakthrough
            <br />
            <span className="text-[#E5322D]">starts here.</span>
          </h1>

          <p className="mt-5 max-w-md text-sm leading-7 text-[#5A6478]">
            Practise algorithms, prepare for rated competitions, and build the problem-solving speed that stands out in engineering interviews.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {["Practice", "Compete", "Improve"].map((item, index) => (
              <span
                key={item}
                className="rounded-full border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2 text-xs font-mono font-semibold text-[#0A0E1A]"
              >
                <span className="mr-2 text-[#E5322D]">0{index + 1}</span>
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-[#5A6478]">
          <ShieldCheck size={15} className="text-[#059669]" />
          <span>KNIGHTZONE · THINK. SOLVE. COMPETE.</span>
        </div>
      </section>

      {/* Right Login Form */}
      <section className="flex min-h-screen flex-col justify-between bg-[#F4F5F8] px-5 py-6 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="font-heading text-xl font-black tracking-tight text-[#0A0E1A]">
              KNIGHT<span className="text-[#E5322D]">ZONE</span>
            </span>
          </Link>

          <div className="ml-auto text-xs text-[#5A6478]">
            New to Knightzone?{" "}
            <Link to="/register" className="font-semibold text-[#E5322D] hover:underline">
              Create account
            </Link>
          </div>
        </header>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-sm my-8"
        >
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
            <LockKeyhole size={22} />
          </div>

          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
            Welcome back
          </p>

          <h2 className="font-heading mt-2 text-2xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-3xl">
            Sign in to your account
          </h2>

          <p className="mt-2 text-sm text-[#5A6478]">
            Continue your practice and pick up where you left off.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 pl-11 pr-4 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label htmlFor="password" className="text-xs font-semibold text-[#0A0E1A]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#E5322D] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 pl-11 pr-12 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5A6478] hover:text-[#E5322D]"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D32F2F] disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E5E7EB]" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478]">
              Or explore
            </span>
            <div className="h-px flex-1 bg-[#E5E7EB]" />
          </div>

          <Link
            to="/register"
            className="flex w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#0A0E1A] transition hover:border-[#CBD5E1] hover:bg-white"
          >
            Create a free Knight account
          </Link>
        </motion.div>

        <footer className="flex flex-wrap justify-between gap-2 text-xs text-[#5A6478]">
          <span>© Knightzone</span>
          <Link to="/" className="hover:text-[#E5322D]">
            Back to home
          </Link>
        </footer>
      </section>
    </main>
  );
};

export default Login;
