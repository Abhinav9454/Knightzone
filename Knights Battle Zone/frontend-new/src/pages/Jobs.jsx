import { useState, useEffect, useCallback } from "react";
import {
  Briefcase,
  Building2,
  MapPin,
  DollarSign,
  Search,
  CheckCircle2,
  Clock,
  ArrowRight,
  Send,
  AlertCircle,
  Sparkles,
  Target,
  UploadCloud,
  FileCheck,
  Cpu,
  Award,
  Check,
  X,
  RefreshCw,
  Eye,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { jobsApi, placementApi, placementPortalApi, resumeApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { KnightCrest, TrophyIllustration } from "../components/svg";

export default function Jobs() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [activeTab, setActiveTab] = useState("openings"); // "openings" | "applications" | "readiness" | "resume"
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL"); // "ALL" | "Full-time" | "Internship" | "Remote"
  const [applyError, setApplyError] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState("ALL");

  // Readiness State
  const [readinessData, setReadinessData] = useState(null);
  const [loadingReadiness, setLoadingReadiness] = useState(false);

  // Resume State
  const [resumeData, setResumeData] = useState(null);
  const [, setLoadingResume] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeUploadNote, setResumeUploadNote] = useState("");

  // Modals & Placement Portal Dashboard / Tests
  const [studentDashboard, setStudentDashboard] = useState(null);
  const [viewingJob, setViewingJob] = useState(null);
  const [viewingJobTests, setViewingJobTests] = useState([]);
  const [viewingJobReadiness, setViewingJobReadiness] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [resumeUrl, setResumeUrl] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);

  const loadJobsData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const jobsData = await jobsApi.getAll();
      setJobs(Array.isArray(jobsData) ? jobsData : []);

      if (isAuthenticated) {
        try {
          const [appsData, stuDash, placDash] = await Promise.all([
            jobsApi.getMyApplications(),
            placementPortalApi.getStudentDashboard().catch(() => null),
            placementPortalApi.getPlacementDashboard().catch(() => null),
          ]);
          setApplications(Array.isArray(appsData) ? appsData : []);
          if (stuDash || placDash) {
            setStudentDashboard({ ...(placDash || {}), ...(stuDash || {}) });
          }
        } catch (appErr) {
          console.warn("My applications error:", appErr);
        }
      }
    } catch (err) {
      console.warn("Failed to load remote jobs:", err);
      setJobs([]);
      setError("Unable to load job opportunities from backend.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadJobsData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadJobsData]);

  const loadReadiness = async (force = false) => {
    if (readinessData && !force) return;
    try {
      setLoadingReadiness(true);
      const res = await placementApi.getReadiness();
      setReadinessData(res || null);
    } catch (err) {
      console.warn("Readiness error:", err);
      setReadinessData(null);
    } finally {
      setLoadingReadiness(false);
    }
  };

  const loadResumeStrength = async (force = false) => {
    if (resumeData && !force) return;
    try {
      setLoadingResume(true);
      const res = await resumeApi.getStrength();
      setResumeData(res || null);
    } catch (err) {
      console.warn("Resume strength fetch error:", err);
      setResumeData(null);
    } finally {
      setLoadingResume(false);
    }
  };

  const handleResumeFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingResume(true);
      setResumeUploadNote("");
      const formData = new FormData();
      formData.append("file", file);

      const res = await resumeApi.upload(formData);
      if (res) {
        setResumeData(res);
        setResumeUploadNote(`✓ Audited "${file.name}" successfully! Score and recommendations updated.`);
      }
    } catch (uploadErr) {
      setResumeUploadNote(
        uploadErr?.response?.data?.message || `Failed to audit "${file.name}" on backend.`
      );
    } finally {
      setUploadingResume(false);
    }
  };

  const handleViewJobDetails = async (job) => {
    setViewingJob(job);
    setViewingJobTests([]);
    setViewingJobReadiness(null);
    const companyId = job.companyId || job.id;
    const [freshJob, tests, readiness] = await Promise.allSettled([
      jobsApi.getById(job.id),
      placementPortalApi.getTestsByJob(job.id),
      isAuthenticated && user?.id && companyId
        ? placementPortalApi.getUserPlacementReadiness(user.id, companyId)
        : Promise.resolve(null),
    ]);
    if (freshJob.status === "fulfilled" && freshJob.value) {
      setViewingJob(freshJob.value);
    }
    if (tests.status === "fulfilled" && Array.isArray(tests.value)) {
      setViewingJobTests(tests.value);
    }
    if (readiness.status === "fulfilled" && readiness.value) {
      setViewingJobReadiness(readiness.value);
    }
  };

  const handleOpenApplyModal = (job) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/jobs" } });
      return;
    }
    setSelectedJob(job);
    setApplySuccess(false);
    setResumeUrl(user?.portfolioUrl || user?.githubUrl || "");
    setCoverLetter("");
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    if (!selectedJob) return;

    try {
      setSubmitting(true);
      const saved = await jobsApi.apply(selectedJob.id, {
        resumeUrl: resumeUrl.trim(),
        coverLetter: coverLetter.trim(),
      });

      const newApp = saved || {
        id: Date.now(),
        jobId: selectedJob.id,
        studentId: user?.id,
        status: "APPLIED",
        appliedDate: new Date().toISOString(),
        comments: "Application submitted for recruiter review.",
      };

      setApplications((prev) => [newApp, ...prev.filter((a) => a.jobId !== selectedJob.id)]);
      setApplySuccess(true);

      setTimeout(() => {
        setSelectedJob(null);
        setApplySuccess(false);
      }, 1600);
    } catch (apiErr) {
      setApplyError(apiErr?.response?.data?.message || "Failed to submit job application.");
    } finally {
      setSubmitting(false);
    }
  };

  const isApplied = (jobId) =>
    applications.some((app) => app.jobId === jobId);

  // Filtered Jobs
  const filteredJobs = jobs.filter((j) => {
    const q = searchQuery.trim().toLowerCase();
    const textBlob = `${j.title || ""} ${j.companyName || ""} ${j.location || ""} ${j.description || ""} ${j.eligibilityCriteria || ""} ${j.salary || ""}`.toLowerCase();
    const matchesSearch =
      !q ||
      textBlob.includes(q) ||
      (Array.isArray(j.skills) && j.skills.some((s) => s.toLowerCase().includes(q)));

    if (!matchesSearch) return false;

    const isInternship =
      j.employmentType?.toLowerCase() === "internship" ||
      /\bintern(ship)?\b/i.test(`${j.title || ""} ${j.description || ""}`);

    if (typeFilter === "Remote") {
      return `${j.location || ""} ${j.description || ""}`.toLowerCase().includes("remote");
    }
    if (typeFilter === "Internship") {
      return isInternship;
    }
    if (typeFilter === "Full-time") {
      return j.employmentType
        ? j.employmentType.toLowerCase() === "full-time"
        : !isInternship;
    }
    return true;
  });

  // Filtered Applications
  const filteredApplications = applications.filter((app) => {
    if (appStatusFilter === "ALL") return true;
    return app.status?.toUpperCase() === appStatusFilter;
  });

  const overallScoreValue = resumeData?.overallScore ?? resumeData?.score ?? 0;

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-[#0A0E1A] pb-16">
      {/* HERO / TOP BAR */}
      <div className="relative overflow-hidden border-b border-gray-200 bg-white py-8 px-4 sm:px-6 lg:px-8">
        <div className="absolute -right-12 -top-12 opacity-[0.04] pointer-events-none select-none text-[#0A0E1A]">
          <KnightCrest className="w-80 h-80" glow={false} />
        </div>

        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-1 text-xs font-bold text-[#B91C1C] mb-3">
                <Briefcase size={14} className="text-[#E5322D]" />
                Campus Placement &amp; Careers
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0A0E1A]">
                Career Opportunities &amp; Drives
              </h1>
              <p className="mt-1.5 text-sm text-[#5A6478] max-w-xl leading-relaxed">
                Direct recruitment pipelines, internships, full-time engineering drives,
                algorithmic readiness metrics, and real-time ATS resume audits.
              </p>
            </div>

            {/* Quick Stats Banner */}
            <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-[#F8FAFC] p-4 shadow-xs shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                <Building2 size={22} />
              </div>
              <div>
                <p className="text-2xl font-extrabold font-mono text-[#0A0E1A] leading-none">{jobs.length}</p>
                <p className="text-[11px] font-semibold text-[#5A6478] uppercase tracking-wider mt-1">
                  Open Roles
                </p>
              </div>

              {isAuthenticated && (applications.length > 0 || studentDashboard) && (
                <div className="border-l border-gray-200 pl-4 ml-1 flex items-center gap-4">
                  <div>
                    <p className="text-2xl font-extrabold font-mono text-[#059669] leading-none">
                      {studentDashboard?.myApplications ?? applications.length}
                    </p>
                    <p className="text-[11px] font-semibold text-[#5A6478] uppercase tracking-wider mt-1">
                      My Apps
                    </p>
                  </div>
                  {studentDashboard?.companiesHiring != null && (
                    <div className="border-l border-gray-200 pl-4">
                      <p className="text-2xl font-extrabold font-mono text-[#0A0E1A] leading-none">
                        {studentDashboard.companiesHiring}
                      </p>
                      <p className="text-[11px] font-semibold text-[#5A6478] uppercase tracking-wider mt-1">
                        Hiring Cos
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* TABS HEADER */}
          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5 bg-[#F4F5F8] border border-gray-200 p-1 rounded-xl w-full sm:w-auto">
              <button
                onClick={() => setActiveTab("openings")}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "openings"
                    ? "bg-[#E5322D] text-white shadow-xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A] hover:bg-white"
                }`}
              >
                All Openings ({jobs.length})
              </button>
              {isAuthenticated && (
                <button
                  onClick={() => setActiveTab("applications")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    activeTab === "applications"
                      ? "bg-[#E5322D] text-white shadow-xs"
                      : "text-[#5A6478] hover:text-[#0A0E1A] hover:bg-white"
                  }`}
                >
                  My Applications ({applications.length})
                </button>
              )}
              <button
                onClick={() => {
                  setActiveTab("readiness");
                  loadReadiness();
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "readiness"
                    ? "bg-[#E5322D] text-white shadow-xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A] hover:bg-white"
                }`}
              >
                Placement Readiness
              </button>
              <button
                onClick={() => {
                  setActiveTab("resume");
                  loadResumeStrength();
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "resume"
                    ? "bg-[#E5322D] text-white shadow-xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A] hover:bg-white"
                }`}
              >
                Resume Strength &amp; Audit
              </button>
            </div>

            {activeTab === "openings" && (
              <div className="relative w-full sm:w-80">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A6478]"
                />
                <input
                  type="text"
                  placeholder="Search role, company, or skills..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs font-medium rounded-xl border border-gray-200 bg-white text-[#0A0E1A] placeholder-[#5A6478] focus:outline-none focus:border-[#E5322D] focus:ring-2 focus:ring-[#E5322D]/15"
                />
              </div>
            )}
          </div>

          {/* Quick Filters for Openings */}
          {activeTab === "openings" && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-[#5A6478] uppercase tracking-wider mr-1">
                Filter:
              </span>
              {["ALL", "Full-time", "Internship", "Remote"].map((f) => (
                <button
                  key={f}
                  onClick={() => setTypeFilter(f)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition border ${
                    typeFilter === f
                      ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                      : "bg-white border-gray-200 text-[#5A6478] hover:text-[#0A0E1A] hover:border-gray-300"
                  }`}
                >
                  {f === "ALL" ? "All Types" : f}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* CONTENT LIST */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-[#E5322D] border-t-transparent" />
            <p className="text-sm font-semibold text-[#5A6478]">
              Loading verified opportunities...
            </p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#E5322D] mb-2" />
            <p className="text-sm font-bold text-[#991B1B]">{error}</p>
            <button
              onClick={loadJobsData}
              className="mt-4 px-4 py-2 text-xs font-bold text-white bg-[#E5322D] rounded-xl hover:bg-[#D32F2F] transition"
            >
              Retry
            </button>
          </div>
        ) : activeTab === "readiness" ? (
          /* ==================== READINESS TAB ==================== */
          <div className="space-y-8">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-xs font-bold text-[#B91C1C] mb-2">
                    <Target size={14} className="text-[#E5322D]" />
                    Algorithmic Mastery &amp; ATS Match
                  </span>
                  <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                    Engineering Topic Readiness
                  </h3>
                  <p className="text-xs text-[#5A6478] mt-1">
                    Calculated in real-time from your accepted contest submissions, accuracy rates, and rating.
                  </p>
                </div>

                <button
                  onClick={() => loadReadiness(true)}
                  disabled={loadingReadiness}
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 hover:border-gray-300 transition shadow-xs"
                >
                  <RefreshCw size={14} className={loadingReadiness ? "animate-spin text-[#E5322D]" : "text-[#5A6478]"} />
                  Re-evaluate Readiness
                </button>
              </div>

              {loadingReadiness ? (
                <div className="py-12 text-center text-xs text-[#5A6478]">
                  Evaluating coding performance against tech company benchmarks...
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Topics Column */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
                        Core Technical Domains
                      </h4>
                      <span className="text-[11px] font-bold text-[#059669]">
                        Target: &ge; 70%
                      </span>
                    </div>

                    <div className="space-y-4">
                      {readinessData?.topics?.map((topic) => {
                        const isHigh = topic.mastery >= 75;
                        const isMed = topic.mastery >= 50;

                        return (
                          <div
                            key={topic.name}
                            className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 transition hover:border-gray-300"
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-[#0A0E1A] flex items-center gap-1.5">
                                <Cpu size={14} className="text-[#E5322D]" />
                                {topic.name}
                              </span>
                              <span className={`font-mono font-bold ${isHigh ? "text-[#059669]" : isMed ? "text-[#D97706]" : "text-[#E5322D]"}`}>
                                {topic.mastery}%
                              </span>
                            </div>

                            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                  isHigh
                                    ? "bg-[#059669]"
                                    : isMed
                                    ? "bg-[#D97706]"
                                    : "bg-[#E5322D]"
                                }`}
                                style={{ width: `${topic.mastery}%` }}
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[11px]">
                              <span className="text-[#5A6478]">
                                Priority:{" "}
                                <strong className="text-[#0A0E1A]">
                                  {topic.importance}
                                </strong>
                              </span>
                              <span
                                className={`font-bold ${
                                  isHigh
                                    ? "text-[#059669]"
                                    : isMed
                                    ? "text-[#D97706]"
                                    : "text-[#E5322D]"
                                }`}
                              >
                                {isHigh ? "Interview Ready" : isMed ? "Solid Foundation" : "Needs Focus"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Target Company Alignment Column */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-4">
                      Target Tech Company Alignment
                    </h4>
                    <div className="space-y-4">
                      {readinessData?.companies?.map((comp) => (
                        <div
                          key={comp.name}
                          className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs transition hover:border-[#E5322D]/50"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#E5322D] font-extrabold text-sm border border-[#FECACA]">
                                {comp.name.charAt(0)}
                              </div>
                              <h5 className="font-bold text-[#0A0E1A] text-sm">
                                {comp.name}
                              </h5>
                            </div>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold font-mono border ${
                                comp.match >= 80
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : comp.match >= 65
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-gray-100 text-[#5A6478] border-gray-200"
                              }`}
                            >
                              {comp.match}% Match
                            </span>
                          </div>

                          <div className="mt-3">
                            <p className="text-[11px] font-semibold text-[#5A6478] mb-1.5">
                              Required Technical Domains:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {comp.requiredTopics?.map((req) => (
                                <span
                                  key={req}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#F8FAFC] border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-[#0A0E1A]"
                                >
                                  <Check size={11} className="text-[#059669]" />
                                  {req}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Pro Tip Card */}
                    <div className="mt-6 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-[#065F46]">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#059669]">
                        <Sparkles size={16} />
                        Knightzone Placement Advantage
                      </div>
                      <p className="mt-2 text-xs text-[#065F46]/90 leading-relaxed">
                        Top algorithmic duelists (&gt;1400 rating) receive direct fast-track interview
                        referrals and bypass automated ATS screening filters with partner tech firms.
                      </p>
                      <button
                        onClick={() => navigate("/problems")}
                        className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#059669] hover:underline"
                      >
                        Practice target topics in Problem Set <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === "resume" ? (
          /* ==================== RESUME AUDIT TAB ==================== */
          <div className="space-y-8">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-gray-200 pb-6">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-xs font-bold text-[#065F46] mb-2">
                    <FileCheck size={14} className="text-[#059669]" />
                    Automated ATS &amp; Coding Audit
                  </span>
                  <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                    Knight Resume Strength Score
                  </h3>
                  <p className="text-xs text-[#5A6478] mt-1">
                    Continuous evaluation combining verified competitive programming statistics, ATS formatting, and impact metrics.
                  </p>
                </div>

                {/* Score Dial */}
                <div className="flex items-center gap-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-6 py-4 text-[#065F46] shadow-xs shrink-0">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#059669]">
                      Overall ATS Score
                    </p>
                    <p className="text-3xl font-extrabold font-mono text-[#0A0E1A]">
                      {overallScoreValue} <span className="text-sm font-normal text-[#5A6478]">/ 100</span>
                    </p>
                    <p className="text-[11px] font-bold text-[#059669]">
                      {resumeData?.verdict || "Top Candidate"}
                    </p>
                  </div>
                  <Award size={36} className="text-[#059669]" />
                </div>
              </div>

              {/* Upload Dropzone */}
              <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#E5322D] bg-slate-50/70 p-8 text-center transition">
                <UploadCloud size={32} className="mx-auto text-[#E5322D] mb-2" />
                <h4 className="text-sm font-bold text-[#0A0E1A]">
                  Upload Resume for Instant ATS Evaluation
                </h4>
                <p className="text-xs text-[#5A6478] mt-1 max-w-md mx-auto">
                  Upload your updated resume (PDF, DOCX, or TXT). We scan for contact links, action verbs, quantified metrics, and CS fundamentals.
                </p>

                <label className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] cursor-pointer shadow-xs transition">
                  <UploadCloud size={14} />
                  {uploadingResume ? "Auditing Resume..." : "Select Resume File"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    disabled={uploadingResume}
                    onChange={handleResumeFileUpload}
                    className="hidden"
                  />
                </label>

                {resumeUploadNote && (
                  <p className="mt-3 text-xs font-semibold text-[#065F46] bg-[#ECFDF5] py-1.5 px-3 rounded-lg inline-block border border-[#A7F3D0]">
                    {resumeUploadNote}
                  </p>
                )}
              </div>

              {/* ATS Hard Checks Matrix */}
              {resumeData?.hardChecks && resumeData.hardChecks.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-3">
                    ATS Compliance Matrix
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {resumeData.hardChecks.map((chk, i) => {
                      const isPass = chk.status === "PASS";
                      const isWarn = chk.status === "WARN";

                      return (
                        <div
                          key={i}
                          className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5"
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-[#0A0E1A]">{chk.rule}</span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase border ${
                                isPass
                                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                  : isWarn
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                              }`}
                            >
                              {chk.status}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[11px] text-[#5A6478] leading-relaxed">
                            {chk.feedback}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Breakdown & Priority Actions */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-3">
                    Evaluation Category Breakdown
                  </h4>
                  <div className="space-y-3">
                    {(resumeData?.breakdown || []).map((cat) => (
                      <div
                        key={cat.category}
                        className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-[#0A0E1A]">{cat.category}</span>
                          <span className="text-[#059669] font-mono font-bold">
                            {cat.score} / 100
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-[#059669]"
                            style={{ width: `${Math.min(100, cat.score)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#5A6478]">
                          {cat.feedback || cat.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-3">
                    Priority Recruitment Actions
                  </h4>
                  <div className="space-y-2.5">
                    {(resumeData?.priorityActions || []).map((act, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
                      >
                        <CheckCircle2 size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{act}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === "openings" ? (
          /* ==================== OPENINGS TAB ==================== */
          filteredJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
              <Briefcase className="mx-auto h-12 w-12 text-[#5A6478] mb-3" />
              <h3 className="text-base font-bold text-[#0A0E1A]">No Openings Found</h3>
              <p className="text-xs text-[#5A6478] mt-1">
                {searchQuery || typeFilter !== "ALL"
                  ? "Try adjusting your search query or filters."
                  : "New hiring drives will be published soon by partner tech companies."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredJobs.map((job) => {
                const applied = isApplied(job.id);
                const compensation = job.salary || job.salaryRange || "Competitive CTC";

                return (
                  <div
                    key={job.id}
                    className="group relative flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md hover:border-[#E5322D]/60"
                  >
                    <div>
                      {/* Company & Location Badges */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A0E1A] bg-[#F8FAFC] border border-gray-200 px-3 py-1 rounded-lg">
                          <Building2 size={13} className="text-[#E5322D]" />
                          {job.companyName || "Tech Enterprise"}
                        </span>

                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A6478]">
                          <MapPin size={12} />
                          {job.location || "Remote / On-site"}
                        </span>
                      </div>

                      <h3 className="font-heading text-lg font-extrabold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                        {job.title}
                      </h3>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold font-mono text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-md">
                          <DollarSign size={12} className="text-[#059669]" />
                          {compensation}
                        </span>

                        {job.employmentType && (
                          <span className="text-[11px] font-semibold text-[#5A6478] bg-[#F4F5F8] border border-gray-200 px-2 py-0.5 rounded-md">
                            {job.employmentType}
                          </span>
                        )}

                        {job.eligibilityCriteria && (
                          <span className="text-[11px] font-semibold text-[#5A6478] bg-[#F4F5F8] border border-gray-200 px-2 py-0.5 rounded-md">
                            {job.eligibilityCriteria}
                          </span>
                        )}

                        {job.requiredRating && (
                          <span className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md font-mono">
                            ★ {job.requiredRating}+ Rating
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-[#5A6478] line-clamp-3 leading-relaxed">
                        {job.description ||
                          "Seeking ambitious problem solvers with strong foundations in data structures, algorithms, and modular design."}
                      </p>

                      {/* Skills Tags */}
                      {job.skills && job.skills.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap gap-1.5">
                          {job.skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-md bg-[#F8FAFC] border border-gray-200 px-2 py-0.5 text-[10px] font-semibold text-[#5A6478]"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs text-[#5A6478]">
                        <Clock size={13} />
                        <span>
                          {job.deadline
                            ? `Deadline: ${new Date(job.deadline).toLocaleDateString()}`
                            : "Actively Hiring"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleViewJobDetails(job)}
                          className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition"
                        >
                          <Eye size={13} />
                          Details
                        </button>

                        {applied ? (
                          <span className="inline-flex items-center gap-1 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-1.5 text-xs font-bold text-[#065F46]">
                            <CheckCircle2 size={14} className="text-[#059669]" />
                            Applied
                          </span>
                        ) : (
                          <button
                            onClick={() => handleOpenApplyModal(job)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
                          >
                            Apply Now
                            <ArrowRight size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* ==================== MY APPLICATIONS TAB ==================== */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4">
              <div>
                <h3 className="font-heading text-lg font-extrabold text-[#0A0E1A]">
                  Submitted Applications &amp; Status
                </h3>
                <p className="text-xs text-[#5A6478] mt-0.5">
                  Track recruiter evaluations, shortlists, and interview milestones.
                </p>
              </div>

              {/* Status filter */}
              <div className="flex flex-wrap gap-1.5 bg-white border border-gray-200 p-1 rounded-xl">
                {["ALL", "APPLIED", "SHORTLISTED", "SELECTED", "REJECTED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setAppStatusFilter(st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      appStatusFilter === st
                        ? "bg-[#E5322D] text-white"
                        : "text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredApplications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
                <TrophyIllustration className="mx-auto h-20 w-20 mb-3" />
                <h3 className="text-base font-bold text-[#0A0E1A]">
                  {applications.length === 0
                    ? "No Applications Submitted Yet"
                    : "No Applications Match Filter"}
                </h3>
                <p className="text-xs text-[#5A6478] mt-1 mb-4">
                  Browse verified drives and apply directly with your Knight profile.
                </p>
                <button
                  onClick={() => {
                    setActiveTab("openings");
                    setAppStatusFilter("ALL");
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#E5322D] rounded-xl hover:bg-[#D32F2F] transition shadow-xs"
                >
                  Browse Openings
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredApplications.map((app) => {
                  const job = jobs.find((j) => j.id === app.jobId);
                  const status = (app.status || "APPLIED").toUpperCase();

                  return (
                    <div
                      key={app.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs transition hover:border-gray-300"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D]">
                          <Briefcase size={20} />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-[#0A0E1A]">
                            {job?.title || `Position #${app.jobId}`}
                          </h4>
                          <p className="text-xs font-medium text-[#5A6478] mt-0.5">
                            {job?.companyName || "Hiring Partner"} • Applied on{" "}
                            {app.appliedDate
                              ? new Date(app.appliedDate).toLocaleDateString()
                              : "Recently"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                            status === "SELECTED"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : status === "SHORTLISTED"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : status === "REJECTED"
                              ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {status}
                        </span>

                        {app.comments && (
                          <p className="text-xs text-[#5A6478] italic max-w-xs truncate">
                            &quot;{app.comments}&quot;
                          </p>
                        )}

                        {job && (
                          <button
                            onClick={() => handleViewJobDetails(job)}
                            className="p-2 rounded-lg text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A] transition"
                            title="View Job Details"
                          >
                            <Eye size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* JOB DETAILS MODAL */}
      {viewingJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-[min(672px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-2xl">
            <div className="flex items-start justify-between border-b border-gray-200 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 rounded-lg mb-2">
                  <Building2 size={13} className="text-[#E5322D]" />
                  {viewingJob.companyName}
                </span>
                <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">{viewingJob.title}</h3>
                <p className="text-xs font-semibold text-[#5A6478] mt-1">
                  {viewingJob.location} • {viewingJob.employmentType || "Full-time"} • CTC:{" "}
                  {viewingJob.salary || viewingJob.salaryRange || "Competitive"}
                </p>
              </div>
              <button
                onClick={() => setViewingJob(null)}
                className="rounded-xl p-2 text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A] transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                  Role Overview
                </h4>
                <p className="text-xs text-[#0A0E1A] leading-relaxed">
                  {viewingJob.description}
                </p>
              </div>

              {viewingJob.requirements && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                    Key Requirements
                  </h4>
                  <p className="text-xs text-[#0A0E1A] leading-relaxed">
                    {viewingJob.requirements}
                  </p>
                </div>
              )}

              {viewingJob.eligibilityCriteria && (
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#065F46] mb-1">
                    Eligibility &amp; Criteria
                  </h4>
                  <p className="text-xs text-[#065F46] leading-relaxed">
                    {viewingJob.eligibilityCriteria}
                  </p>
                </div>
              )}

              {viewingJob.skills && viewingJob.skills.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                    Required Technical Skills
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingJob.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-lg bg-[#F8FAFC] border border-gray-200 px-3 py-1 text-xs font-semibold text-[#0A0E1A]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {viewingJobReadiness && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 p-4 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wider text-[#B91C1C]">
                      Your Company Readiness Match
                    </span>
                    <span className="font-mono font-extrabold text-[#E5322D]">
                      {Math.round(viewingJobReadiness.readinessScore ?? viewingJobReadiness.score ?? 0)}%
                    </span>
                  </div>
                  {viewingJobReadiness.recommendation && (
                    <p className="text-[#5A6478]">{viewingJobReadiness.recommendation}</p>
                  )}
                </div>
              )}

              {viewingJobTests.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                    Scheduled Placement Assessments ({viewingJobTests.length})
                  </h4>
                  <div className="space-y-2">
                    {viewingJobTests.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-[#0A0E1A]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                          <span>
                            {t.scheduledDate ? new Date(t.scheduledDate).toLocaleString() : "Upcoming Assessment"}
                          </span>
                          <span className="font-mono text-[11px] text-[#B45309]">
                            {t.duration || 60}m · {t.totalMarks || 100} marks (Pass: {t.passingMarks || 50})
                          </span>
                        </div>
                        {t.instructions && (
                          <p className="mt-1 text-[11px] text-[#5A6478]">{t.instructions}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8 pt-4 border-t border-gray-200 flex items-center justify-end gap-3">
              <button
                onClick={() => setViewingJob(null)}
                className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition"
              >
                Close
              </button>

              {isApplied(viewingJob.id) ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2 text-xs font-bold text-[#065F46]">
                  <CheckCircle2 size={14} className="text-[#059669]" />
                  Already Applied
                </span>
              ) : (
                <button
                  onClick={() => {
                    const j = viewingJob;
                    setViewingJob(null);
                    handleOpenApplyModal(j);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
                >
                  Apply Now <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* APPLY MODAL */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-[min(512px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-2xl">
            {applySuccess ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-14 w-14 text-[#059669] mb-3" />
                <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                  Application Sent!
                </h3>
                <p className="text-xs text-[#5A6478] mt-1">
                  Your profile and application have been submitted to{" "}
                  <span className="font-bold text-[#0A0E1A]">
                    {selectedJob.companyName}
                  </span>
                  . Good luck!
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A6478]">
                      Applying for
                    </span>
                    <h3 className="font-heading text-lg font-extrabold text-[#0A0E1A]">
                      {selectedJob.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#5A6478]">
                      {selectedJob.companyName} • {selectedJob.salary || selectedJob.salaryRange || "Competitive"}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedJob(null)}
                    className="p-1.5 rounded-lg text-[#5A6478] hover:bg-gray-100 hover:text-[#0A0E1A]"
                  >
                    <X size={18} />
                  </button>
                </div>

                <form onSubmit={handleSubmitApplication} className="space-y-4">
                  {applyError && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                      <span>{applyError}</span>
                      <button
                        type="button"
                        onClick={() => setApplyError("")}
                        className="font-bold hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-[#0A0E1A] mb-1">
                      Resume / Portfolio Link *
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://drive.google.com/... or https://github.com/..."
                      value={resumeUrl}
                      onChange={(e) => setResumeUrl(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                    />
                    <p className="text-[10px] text-[#5A6478] mt-1">
                      Hosted Google Drive, GitHub portfolio, or cloud PDF link.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0A0E1A] mb-1">
                      Cover Note to Hiring Manager
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Explain why you are a great match for this role and mention your competitive coding achievements..."
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0A0E1A] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                    />
                  </div>

                  <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-[11px] text-[#065F46]">
                    <span className="font-bold">Verified Knight Profile: </span>
                    Your verified rating ({user?.rating || 1200}) and contest completion stats will automatically accompany your application.
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setSelectedJob(null)}
                      className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !resumeUrl.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] disabled:opacity-50 shadow-xs transition"
                    >
                      <Send size={13} />
                      {submitting ? "Submitting..." : "Submit Application"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
