import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Trophy,
  Code2,
  Globe,
  ExternalLink,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { profileApi } from "../services/api";

export default function PublicProfile() {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!username) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true);
        setError("");
      }
    });
    profileApi
      .getByUsername(username)
      .then((data) => {
        if (active) setProfile(data || null);
      })
      .catch((err) => {
        if (active) {
          setProfile(null);
          setError(err?.response?.data?.message || `Knight "@${username}" could not be loaded.`);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  return (
    <main className="min-h-screen bg-[#F4F5F8] px-4 py-8 text-[#0A0E1A] sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#E5322D] transition"
          >
            <ArrowLeft size={14} />
            Back to Leaderboard
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-12 text-center text-xs text-[#5A6478] flex items-center justify-center gap-2">
            <Loader2 size={18} className="animate-spin text-[#E5322D]" />
            Loading Knight profile...
          </div>
        ) : error || !profile ? (
          <div className="rounded-2xl border border-[#FECACA] bg-white p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#E5322D]">
              <AlertCircle size={24} />
            </div>
            <h2 className="font-heading text-lg font-bold text-[#0A0E1A]">Profile Unavailable</h2>
            <p className="text-xs text-[#5A6478]">{error || "This profile is private or does not exist."}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-2xl font-extrabold text-[#E5322D]">
                  {(profile.name || profile.username || "K").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-heading text-2xl font-extrabold text-[#0A0E1A]">
                      {profile.name || profile.username}
                    </h1>
                    {profile.rankTier && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                        <ShieldCheck size={12} />
                        {profile.rankTier}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono text-[#5A6478] mt-0.5">
                    @{profile.username || username}
                    {profile.publicUserId ? ` · ID: ${profile.publicUserId}` : ""}
                  </p>
                  {profile.bio && (
                    <p className="mt-2 text-xs text-[#5A6478] leading-relaxed">{profile.bio}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#5A6478]">
                    {profile.college && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap size={13} className="text-[#E5322D]" />
                        {profile.college}
                      </span>
                    )}
                    {profile.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="text-[#E5322D]" />
                        {profile.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[11px] font-mono uppercase text-[#5A6478]">Contest Rating</p>
                <p className="mt-1 text-2xl font-extrabold font-mono text-[#E5322D]">
                  {profile.rating ?? 1200}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[11px] font-mono uppercase text-[#5A6478]">Problems Solved</p>
                <p className="mt-1 text-2xl font-extrabold font-mono text-[#0A0E1A]">
                  {profile.totalProblemsSolved ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[11px] font-mono uppercase text-[#5A6478]">Rank Tier</p>
                <p className="mt-1 text-base font-extrabold text-[#059669] truncate flex items-center gap-1.5">
                  <Trophy size={15} />
                  {profile.rankTier || "Contender"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[11px] font-mono uppercase text-[#5A6478]">Department</p>
                <p className="mt-1 text-sm font-bold text-[#0A0E1A] truncate flex items-center gap-1.5">
                  <Code2 size={14} className="text-blue-600" />
                  {profile.department || "General CS"}
                </p>
              </div>
            </div>

            {Array.isArray(profile.skills) && profile.skills.length > 0 && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#0A0E1A] mb-3">
                  Skills &amp; Tech Stack
                </h2>
                <div className="flex flex-wrap gap-2">
                  {profile.skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1 text-xs font-semibold text-[#0A0E1A]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {(profile.githubUrl || profile.linkedinUrl || profile.portfolioUrl) && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 flex flex-wrap gap-3">
                {[
                  { label: "GitHub", url: profile.githubUrl },
                  { label: "LinkedIn", url: profile.linkedinUrl },
                  { label: "Portfolio", url: profile.portfolioUrl },
                ]
                  .filter((item) => item.url)
                  .map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2 text-xs font-bold text-[#0A0E1A] hover:border-[#E5322D] transition"
                    >
                      <Globe size={13} className="text-[#E5322D]" />
                      {item.label}
                      <ExternalLink size={12} className="text-[#5A6478]" />
                    </a>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
