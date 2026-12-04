import { useState } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  UserRound,
  Building2,
  GraduationCap,
  Check,
  Code2,
  Loader2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { KnightLogo } from "../components/svg";

const accountTypes = [
  {
    id: "Individual",
    title: "Individual",
    description: "Compete on your own",
    icon: UserRound,
  },
  {
    id: "Student",
    title: "Student",
    description: "Join via college",
    icon: GraduationCap,
  },
  {
    id: "Organization",
    title: "Organization",
    description: "Host tournaments",
    icon: Building2,
  },
];

const getPasswordStrength = (password) => {
  if (!password) return { score: 0, label: "Not entered" };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password) && /\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const labels = ["Weak", "Fair", "Good", "Strong"];
  return { score, label: labels[Math.max(0, score - 1)] };
};

const Register = () => {
  const [accountType, setAccountType] = useState("Individual");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const destination =
    location.state?.from || searchParams.get("redirect") || "/dashboard";

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    organization: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });

  const strength = getPasswordStrength(formData.password);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setError("");
    setSuccessMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccessMessage("");

    if (formData.password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }

    if (strength.score < 3) {
      setError(
        "Choose a stronger password with uppercase/lowercase letters and numbers."
      );
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (accountType !== "Individual" && !formData.organization.trim()) {
      setError(
        accountType === "Student"
          ? "Enter your college or university name."
          : "Enter your organization name."
      );
      return;
    }

    if (!formData.acceptedTerms) {
      setError("Please accept the competition rules to continue.");
      return;
    }

    setIsLoading(true);
    try {
      await register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        ...(accountType !== "Individual" && formData.organization.trim()
          ? { college: formData.organization.trim() }
          : {}),
      });
      setSuccessMessage("Account created successfully! Taking you there...");
      setTimeout(() => navigate(destination), 800);
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        "Registration failed. Please verify your details or use another email.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] py-3 pl-11 pr-4 text-sm text-[#0A0E1A] outline-none transition placeholder:text-[#94A3B8] focus:border-[#E5322D] focus:bg-white focus:ring-2 focus:ring-[#E5322D]/20";

  return (
    <main className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] lg:grid lg:grid-cols-[0.88fr_1.12fr]">
      {/* Brand panel */}
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-[#E5E7EB] bg-white p-10 lg:flex xl:p-14">
        <Link to="/" className="flex w-fit items-center gap-3">
          <KnightLogo className="h-10 w-10" animated />
          <span className="font-heading text-2xl font-black tracking-tight text-[#0A0E1A]">
            KNIGHT<span className="text-[#E5322D]">ZONE</span>
          </span>
        </Link>

        <div className="max-w-lg py-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D]">
            <Code2 size={14} />
            Competitive coding platform
          </div>

          <h1 className="font-heading mt-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-[#0A0E1A] xl:text-6xl">
            Make your
            <br />
            next move
            <br />
            <span className="text-[#E5322D]">count.</span>
          </h1>

          <p className="mt-5 max-w-md text-sm leading-7 text-[#5A6478]">
            Train your skills, challenge other developers, and work your way toward the top of the Knight Ranking System.
          </p>

          <div className="mt-8 space-y-3.5">
            {[
              "Practice algorithmic challenges",
              "Prepare for competitive tournaments",
              "Build your verified coding reputation",
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                  <Check size={13} />
                </span>
                <span className="text-sm font-medium text-[#0A0E1A]">{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 text-xs font-mono text-[#5A6478]">
          <span>THINK. SOLVE. COMPETE.</span>
          <span>KNIGHTZONE REGISTRATION</span>
        </div>
      </aside>

      {/* Registration section */}
      <section className="flex min-h-screen flex-col bg-[#F4F5F8] px-5 py-6 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="font-heading text-xl font-black tracking-tight text-[#0A0E1A]">
              KNIGHT<span className="text-[#E5322D]">ZONE</span>
            </span>
          </Link>

          <div className="ml-auto text-xs text-[#5A6478]">
            Already a member?{" "}
            <Link to="/login" className="font-semibold text-[#E5322D] hover:underline">
              Sign in
            </Link>
          </div>
        </header>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto my-8 w-full max-w-[540px] rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-sm"
        >
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
            <UserRound size={22} />
          </div>

          <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D]">
            Create your profile
          </p>

          <h2 className="font-heading mt-2 text-2xl font-extrabold tracking-tight text-[#0A0E1A] sm:text-3xl">
            Join the competition
          </h2>

          <p className="mt-2 text-sm text-[#5A6478]">
            Tell us a little about yourself to get started.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Account type */}
            <fieldset>
              <legend className="mb-2.5 text-xs font-semibold text-[#0A0E1A]">
                Choose account type
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {accountTypes.map((item) => {
                  const Icon = item.icon;
                  const selected = accountType === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAccountType(item.id);
                        setError("");
                        setSuccessMessage("");
                      }}
                      aria-pressed={selected}
                      className={`relative flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-[#E5322D] bg-[#FEF2F2] ring-2 ring-[#E5322D]/15"
                          : "border-[#E5E7EB] bg-[#F8FAFC] hover:border-[#CBD5E1]"
                      }`}
                    >
                      <Icon
                        size={18}
                        className={selected ? "text-[#E5322D]" : "text-[#5A6478]"}
                      />
                      <span className="mt-2.5 text-xs font-bold text-[#0A0E1A]">
                        {item.title}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#5A6478]">
                        {item.description}
                      </span>
                      {selected && (
                        <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#E5322D] text-white">
                          <Check size={10} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Name */}
            <div>
              <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Full name
              </label>
              <div className="relative">
                <UserRound
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Email */}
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
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Conditional organization field */}
            {accountType !== "Individual" && (
              <div>
                <label htmlFor="organization" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                  {accountType === "Student" ? "College or university" : "Organization name"}
                </label>
                <div className="relative">
                  <Building2
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    id="organization"
                    name="organization"
                    type="text"
                    autoComplete="organization"
                    required
                    value={formData.organization}
                    onChange={handleChange}
                    placeholder={
                      accountType === "Student"
                        ? "Enter your college name"
                        : "Enter your organization name"
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {/* Password */}
            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Password
              </label>
              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Create a strong password"
                  className={`${inputClass} pr-12`}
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

              {formData.password && (
                <div className="mt-2.5">
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1.5 flex-1 rounded-full ${
                          strength.score >= level
                            ? strength.score <= 1
                              ? "bg-[#DC2626]"
                              : strength.score === 2
                              ? "bg-[#D97706]"
                              : strength.score === 3
                              ? "bg-[#2563EB]"
                              : "bg-[#059669]"
                            : "bg-[#E5E7EB]"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] font-mono text-[#5A6478]">
                    Password strength: {strength.label}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm password */}
            <div>
              <label htmlFor="confirmPassword" className="mb-1.5 block text-xs font-semibold text-[#0A0E1A]">
                Confirm password
              </label>
              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Re-enter your password"
                  className={`${inputClass} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5A6478] hover:text-[#E5322D]"
                >
                  {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              {formData.confirmPassword && (
                <p
                  className={`mt-1.5 text-[11px] font-mono ${
                    formData.password === formData.confirmPassword
                      ? "text-[#059669]"
                      : "text-[#DC2626]"
                  }`}
                >
                  {formData.password === formData.confirmPassword
                    ? "Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            {/* Terms */}
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                name="acceptedTerms"
                checked={formData.acceptedTerms}
                onChange={handleChange}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#E5322D]"
              />
              <span className="text-xs leading-5 text-[#5A6478]">
                I agree to the platform's competition rules and community guidelines.
              </span>
            </label>

            {error && (
              <p role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                {error}
              </p>
            )}

            {successMessage && (
              <p role="status" className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-xs text-[#065F46]">
                {successMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#D32F2F] disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create account <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        </motion.div>

        <footer className="flex flex-wrap justify-between gap-2 border-t border-[#E5E7EB] pt-4 text-xs text-[#5A6478]">
          <span>© Knight Battle Zone</span>
          <Link to="/" className="hover:text-[#E5322D]">
            Back to home
          </Link>
        </footer>
      </section>
    </main>
  );
};

export default Register;
