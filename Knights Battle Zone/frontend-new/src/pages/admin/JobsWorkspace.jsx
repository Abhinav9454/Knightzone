import React, { useState, useEffect } from "react";
import {
  Briefcase,
  Plus,
  Search,
  Edit3,
  Users,
  ArrowLeft,
  Check,
  Loader2,
  Calendar,
} from "lucide-react";
import { adminApi, placementPortalApi } from "../../services/api";
import { toDateTimeLocalInput, toLocalDateTimeIso } from "../../utils/dateUtils";

const todayDateStamp = () => new Date().toLocaleDateString();

export default function JobsWorkspace({
  jobs = [],
  onRefresh = () => {},
  showNotification = () => {},
}) {
  const [viewMode, setViewMode] = useState("list"); // "list" | "studio" | "applicants"
  const [editingJobId, setEditingJobId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);

  // Job Form State
  const [jobForm, setJobForm] = useState({
    title: "",
    companyName: "",
    location: "Bengaluru, India (Hybrid)",
    salaryRange: "₹18,00,000 - ₹26,00,000",
    description: "Seeking high-caliber algorithmic problem solver with expertise in distributed systems.",
    eligibilityCriteria: "B.Tech CSE/IT/ECE with 7.0+ CGPA",
    deadline: "",
  });

  // Applicants Review & Placement Portal Summary / Test Scheduling State
  const [selectedJobForApplicants, setSelectedJobForApplicants] = useState(null);
  const [applicantsList, setApplicantsList] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [updatingAppId, setUpdatingAppId] = useState(null);
  const [tpoMetrics, setTpoMetrics] = useState(null);
  const [companyMetrics, setCompanyMetrics] = useState(null);
  const [testModalJob, setTestModalJob] = useState(null);
  const [testForm, setTestForm] = useState({
    scheduledDate: toDateTimeLocalInput(null, 3 * 86400000),
    duration: 60,
    totalMarks: 100,
    passingMarks: 50,
    instructions: "Complete coding and aptitude sections within the allotted window.",
  });
  const [schedulingTest, setSchedulingTest] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      placementPortalApi.getTpoDashboard(),
      placementPortalApi.getCompanyDashboard(),
    ]).then(([tpoRes, compRes]) => {
      if (tpoRes.status === "fulfilled" && tpoRes.value) setTpoMetrics(tpoRes.value);
      if (compRes.status === "fulfilled" && compRes.value) setCompanyMetrics(compRes.value);
    });
  }, []);

  const handleScheduleTest = async (e) => {
    e.preventDefault();
    if (!testModalJob) return;
    try {
      setSchedulingTest(true);
      await placementPortalApi.scheduleTest({
        jobId: testModalJob.id,
        scheduledDate: toLocalDateTimeIso(testForm.scheduledDate),
        duration: Number(testForm.duration),
        totalMarks: Number(testForm.totalMarks),
        passingMarks: Number(testForm.passingMarks),
        instructions: testForm.instructions.trim(),
      });
      showNotification(`Placement test scheduled for ${testModalJob.title}!`);
      setTestModalJob(null);
    } catch (err) {
      showNotification(err?.response?.data?.message || "Failed to schedule placement test", true);
    } finally {
      setSchedulingTest(false);
    }
  };

  // Open Full-Page Studio
  const handleOpenStudio = (jobToEdit = null) => {
    if (jobToEdit) {
      setEditingJobId(jobToEdit.id);
      setJobForm({
        title: jobToEdit.title || "",
        companyName: jobToEdit.companyName || "",
        location: jobToEdit.location || "Bengaluru, India (Hybrid)",
        salaryRange: jobToEdit.salary || jobToEdit.salaryRange || "₹18,00,000 - ₹26,00,000",
        description: jobToEdit.description || "",
        eligibilityCriteria: jobToEdit.eligibilityCriteria || "B.Tech CSE/IT with 7.0+ CGPA",
        deadline: jobToEdit.deadline ? toDateTimeLocalInput(jobToEdit.deadline) : "",
      });
    } else {
      setEditingJobId(null);
      setJobForm({
        title: "",
        companyName: "",
        location: "Bengaluru, India (Hybrid)",
        salaryRange: "₹18,00,000 - ₹26,00,000",
        description: "Looking for competitive programmers and engineers for our core tech team.",
        eligibilityCriteria: "B.Tech CSE/IT/ECE with 7.0+ CGPA",
        deadline: toDateTimeLocalInput(null, 14 * 86400000),
      });
    }
    setViewMode("studio");
  };

  // Save Job (Create or Update)
  const handleSaveJob = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!jobForm.title.trim() || !jobForm.companyName.trim()) {
      showNotification("Company name and job title are required", true);
      return;
    }

    try {
      setSaving(true);
      const payload = {
        title: jobForm.title.trim(),
        companyName: jobForm.companyName.trim(),
        location: jobForm.location.trim(),
        salary: jobForm.salaryRange.trim(),
        description: jobForm.description.trim(),
        eligibilityCriteria: jobForm.eligibilityCriteria.trim(),
        deadline: jobForm.deadline ? toLocalDateTimeIso(jobForm.deadline) : undefined,
      };

      if (editingJobId) {
        await adminApi.updateJob(editingJobId, payload);
        showNotification(`Career Drive #${editingJobId} updated!`);
      } else {
        await adminApi.createJob(payload);
        showNotification("Career drive published to campus board!");
      }

      setViewMode("list");
      setEditingJobId(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to save drive", true);
    } finally {
      setSaving(false);
    }
  };

  // Open Applicants Review
  const handleOpenApplicants = async (job) => {
    setSelectedJobForApplicants(job);
    setViewMode("applicants");
    setLoadingApplicants(true);
    try {
      const data = await adminApi.getJobApplications(job.id);
      setApplicantsList(Array.isArray(data) ? data : []);
    } catch {
      setApplicantsList([]);
    } finally {
      setLoadingApplicants(false);
    }
  };

  const handleUpdateStatus = async (appId, newStatus) => {
    try {
      setUpdatingAppId(appId);
      await adminApi.updateApplicationStatus(
        appId,
        newStatus,
        `Updated by Admin on ${todayDateStamp()}`
      );
      showNotification(`Candidate application #${appId} updated to ${newStatus}.`);
      setApplicantsList((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a))
      );
    } catch {
      showNotification("Failed to update status", true);
    } finally {
      setUpdatingAppId(null);
    }
  };

  const filteredJobs = jobs.filter(
    (j) =>
      (j.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (j.companyName || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  // =========================================================================
  // VIEW 1: FULL-PAGE CAREER DRIVE STUDIO (CREATE & EDIT)
  // =========================================================================
  if (viewMode === "studio") {
    const isEditing = Boolean(editingJobId);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingJobId(null);
              }}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#5A6478] hover:bg-gray-50 hover:text-[#0A0E1A] transition"
            >
              <ArrowLeft size={14} /> Back to Drives
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
                Enterprise Studio / Placement &amp; Careers Portal
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                {isEditing ? `Edit Career Drive #${editingJobId}` : "Post New Placement Drive"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingJobId(null);
              }}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
            >
              Discard Changes
            </button>
            <button
              type="button"
              onClick={handleSaveJob}
              disabled={saving || !jobForm.title.trim() || !jobForm.companyName.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {isEditing ? "Save Drive Changes" : "Publish Drive"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 space-y-5 max-w-4xl mx-auto shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                Hiring Organization / Company Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Apex Cloud Systems or Google DeepMind"
                value={jobForm.companyName}
                onChange={(e) => setJobForm({ ...jobForm, companyName: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                Job Role / Position Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Member of Technical Staff - Distributed Systems"
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">Location</label>
              <input
                type="text"
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">Compensation (CTC)</label>
              <input
                type="text"
                value={jobForm.salaryRange}
                onChange={(e) => setJobForm({ ...jobForm, salaryRange: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono font-bold text-[#059669] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
              Role Overview &amp; Responsibilities
            </label>
            <textarea
              rows={6}
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs font-mono text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                Eligibility &amp; Academic Criteria
              </label>
              <input
                type="text"
                placeholder="e.g. B.Tech CSE/IT with 7.5+ CGPA and DSA proficiency"
                value={jobForm.eligibilityCriteria}
                onChange={(e) => setJobForm({ ...jobForm, eligibilityCriteria: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                Application Deadline
              </label>
              <input
                type="datetime-local"
                value={jobForm.deadline}
                onChange={(e) => setJobForm({ ...jobForm, deadline: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FULL-PAGE APPLICANTS REVIEWER
  // =========================================================================
  if (viewMode === "applicants" && selectedJobForApplicants) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-gray-200 pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setSelectedJobForApplicants(null);
              }}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#5A6478] hover:text-[#0A0E1A]"
            >
              <ArrowLeft size={14} /> Back to Drives
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
                Applicant Pipeline Review
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                {selectedJobForApplicants.companyName} • {selectedJobForApplicants.title}
              </h2>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="p-4">App ID</th>
                  <th className="p-4">Candidate</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">College</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {loadingApplicants ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                      <Loader2 size={24} className="mx-auto mb-2 animate-spin text-[#E5322D]" />
                      Fetching candidate profiles...
                    </td>
                  </tr>
                ) : applicantsList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                      No candidates have applied to this drive yet.
                    </td>
                  </tr>
                ) : (
                  applicantsList.map((app) => (
                    <tr key={app.id} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-mono font-bold text-[#E5322D]">#{app.id}</td>
                      <td className="p-4 font-bold text-[#0A0E1A]">{app.applicantName || "Anonymous Candidate"}</td>
                      <td className="p-4 text-[#5A6478]">{app.applicantEmail}</td>
                      <td className="p-4 text-[#5A6478]">{app.college || "Direct Applicant"}</td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                            app.status === "SELECTED"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : app.status === "REJECTED"
                              ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {app.status || "APPLIED"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <select
                          value={app.status || "APPLIED"}
                          onChange={(e) => handleUpdateStatus(app.id, e.target.value)}
                          disabled={updatingAppId === app.id}
                          className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                        >
                          <option value="APPLIED">APPLIED</option>
                          <option value="SHORTLISTED">SHORTLISTED</option>
                          <option value="SELECTED">SELECTED</option>
                          <option value="REJECTED">REJECTED</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: FULL-PAGE CAREER DRIVES LIST
  // =========================================================================
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold flex items-center gap-2.5 text-[#0A0E1A]">
            <Briefcase size={22} className="text-[#E5322D]" /> Placement Drives &amp; Careers Portal
          </h2>
          <p className="text-xs mt-0.5 text-[#5A6478]">
            Manage hiring drives, technical job requirements, CTC offerings, and applicant candidate pipelines.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenStudio()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
        >
          <Plus size={16} /> Post Career Drive Studio
        </button>
      </div>

      {(tpoMetrics || companyMetrics) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#5A6478]">Open Drives</span>
            <p className="font-heading text-2xl font-extrabold text-[#0A0E1A] mt-1">
              {tpoMetrics?.openJobs ?? companyMetrics?.openJobs ?? jobs.length}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#5A6478]">Total Applications</span>
            <p className="font-heading text-2xl font-extrabold text-[#059669] mt-1">
              {tpoMetrics?.totalApplications ?? companyMetrics?.totalApplications ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#5A6478]">Shortlisted</span>
            <p className="font-heading text-2xl font-extrabold text-[#D97706] mt-1">
              {companyMetrics?.shortlisted ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#5A6478]">Hiring Companies</span>
            <p className="font-heading text-2xl font-extrabold text-[#0A0E1A] mt-1">
              {tpoMetrics?.companiesHiring ?? 0}
            </p>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative rounded-2xl border border-gray-200 bg-white p-3 shadow-xs">
        <Search size={15} className="absolute left-6 top-5.5 text-[#5A6478]" />
        <input
          type="text"
          placeholder="Search drives by company or title..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] pl-10 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
        />
      </div>

      {/* Drives Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredJobs.length === 0 ? (
          <div className="col-span-full py-16 text-center text-xs rounded-2xl border border-gray-200 bg-white text-[#5A6478]">
            <Briefcase size={32} className="mx-auto mb-2 text-gray-400" />
            No placement drives found.
          </div>
        ) : (
          filteredJobs.map((job) => (
            <div
              key={job.id}
              className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 transition shadow-xs hover:-translate-y-0.5 hover:border-[#E5322D]/50 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg border text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]">
                    #{job.id}
                  </span>
                  <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold font-mono border bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]">
                    {job.salary || job.salaryRange || "Competitive"}
                  </span>
                </div>

                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5A6478]">
                  {job.companyName}
                </div>
                <h3 className="font-heading text-base font-extrabold mt-0.5 mb-2 text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                  {job.title}
                </h3>

                <p className="text-xs line-clamp-2 leading-relaxed mb-4 text-[#5A6478]">
                  {job.description || "No description provided."}
                </p>

                <div className="border-t border-gray-100 pt-3 grid grid-cols-2 gap-2 text-[10px] text-[#5A6478]">
                  <div>
                    <span className="font-bold block text-[#0A0E1A]">Location:</span>
                    {job.location || "Hybrid"}
                  </div>
                  <div>
                    <span className="font-bold block text-[#0A0E1A]">Eligibility:</span>
                    {job.eligibilityCriteria || "B.Tech"}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenStudio(job)}
                  className="flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition"
                >
                  <Edit3 size={12} /> Edit Drive Studio
                </button>

                <button
                  type="button"
                  onClick={() => setTestModalJob(job)}
                  className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 transition"
                >
                  <Calendar size={12} /> Schedule Test
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenApplicants(job)}
                  className="flex items-center gap-1.5 rounded-xl bg-[#F8FAFC] border border-gray-200 px-3.5 py-1.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-100 transition"
                >
                  <Users size={13} className="text-[#059669]" /> Review Candidates
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {testModalJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleScheduleTest}
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">
              Schedule Placement Test: {testModalJob.title}
            </h3>
            <div>
              <label className="block font-bold text-[#5A6478] mb-1">Scheduled Date &amp; Time</label>
              <input
                type="datetime-local"
                required
                value={testForm.scheduledDate}
                onChange={(e) => setTestForm({ ...testForm, scheduledDate: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-[#0A0E1A]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-[#5A6478] mb-1">Duration (m)</label>
                <input
                  type="number"
                  min={10}
                  value={testForm.duration}
                  onChange={(e) => setTestForm({ ...testForm, duration: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0A0E1A]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#5A6478] mb-1">Total Marks</label>
                <input
                  type="number"
                  min={10}
                  value={testForm.totalMarks}
                  onChange={(e) => setTestForm({ ...testForm, totalMarks: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0A0E1A]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#5A6478] mb-1">Pass Marks</label>
                <input
                  type="number"
                  min={1}
                  value={testForm.passingMarks}
                  onChange={(e) => setTestForm({ ...testForm, passingMarks: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0A0E1A]"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#5A6478] mb-1">Instructions</label>
              <textarea
                rows={2}
                value={testForm.instructions}
                onChange={(e) => setTestForm({ ...testForm, instructions: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-2.5 text-[#0A0E1A]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTestModalJob(null)}
                className="rounded-xl border border-gray-200 px-4 py-2 font-semibold text-[#5A6478]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={schedulingTest}
                className="rounded-xl bg-[#E5322D] px-4 py-2 font-bold text-white hover:bg-[#D32F2F] disabled:opacity-50"
              >
                {schedulingTest ? "Scheduling..." : "Publish Test"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
