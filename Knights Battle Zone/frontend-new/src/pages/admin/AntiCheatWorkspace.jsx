import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  Eye,
  ShieldCheck,
  RefreshCw,
  UserX,
  FileCode,
  Maximize2,
  Scan,
  Loader2,
  X,
} from "lucide-react";
import { adminApi, proctoringApi } from "../../services/api";

export default function AntiCheatWorkspace({
  contests = [],
  flaggedSubmissions = [],
  reviewFlags = [],
  suspiciousUsers = [],
  onRefresh = () => {},
  showNotification = () => {},
}) {
  const [activeSubTab, setActiveSubTab] = useState("plagiarism"); // "plagiarism" | "proctoring" | "submissions" | "flags" | "suspicious"
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Plagiarism state
  const [plagiarismFlags, setPlagiarismFlags] = useState([]);
  const [loadingPlagiarism, setLoadingPlagiarism] = useState(false);
  const [selectedContestId, setSelectedContestId] = useState(contests[0]?.id || "");
  const [scanning, setScanning] = useState(false);

  // Side-by-Side Diff Modal State
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [inspectingFlag, setInspectingFlag] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [loadingComparison, setLoadingComparison] = useState(false);

  // Proctoring, Known Snippets & Manual Review state
  const [proctoringSearch, setProctoringSearch] = useState("");
  const [violations, setViolations] = useState([]);
  const [loadingViolations, setLoadingViolations] = useState(false);
  const [knownSnippets, setKnownSnippets] = useState([]);
  const [snippetText, setSnippetText] = useState("");
  const [snippetSource, setSnippetSource] = useState("");
  const [savingSnippet, setSavingSnippet] = useState(false);
  const [manualFlags, setManualFlags] = useState([]);
  const [newFlagSubmissionId, setNewFlagSubmissionId] = useState("");
  const [newFlagReason, setNewFlagReason] = useState("");

  const loadPlagiarismData = useCallback(async () => {
    try {
      setLoadingPlagiarism(true);
      let data = [];
      if (selectedContestId) {
        data = await adminApi.getContestPlagiarismFlags(selectedContestId);
      } else {
        data = await adminApi.getPlagiarismFlags();
      }
      setPlagiarismFlags(Array.isArray(data) ? data : []);
    } catch {
      // Graceful fallback to initial state
      setPlagiarismFlags([]);
    } finally {
      setLoadingPlagiarism(false);
    }
  }, [selectedContestId]);

  // Sync default selectedContestId when contests load asynchronously
  useEffect(() => {
    if (!selectedContestId && contests.length > 0) {
      const t = setTimeout(() => setSelectedContestId(contests[0].id), 0);
      return () => clearTimeout(t);
    }
  }, [contests, selectedContestId]);

  // Load plagiarism flags on mount or when contest changes
  useEffect(() => {
    const t = setTimeout(() => {
      loadPlagiarismData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadPlagiarismData]);

  // Load live proctoring violations when Proctoring sub-tab is active
  useEffect(() => {
    if (activeSubTab !== "proctoring" || !selectedContestId) return;
    let active = true;
    const t = setTimeout(() => {
      setLoadingViolations(true);
      proctoringApi
        .getViolations(selectedContestId)
        .then((data) => {
          if (active) setViolations(Array.isArray(data) ? data : []);
        })
        .catch(() => {
          if (active) setViolations([]);
        })
        .finally(() => {
          if (active) setLoadingViolations(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [activeSubTab, selectedContestId]);

  const loadKnownSnippets = useCallback(async () => {
    try {
      const rows = await adminApi.getKnownSnippets();
      setKnownSnippets(Array.isArray(rows) ? rows : []);
    } catch {
      setKnownSnippets([]);
    }
  }, []);

  const loadManualFlags = useCallback(async () => {
    try {
      const rows = await adminApi.listManualReviewFlags();
      setManualFlags(Array.isArray(rows) ? rows : []);
    } catch {
      setManualFlags([]);
    }
  }, []);

  useEffect(() => {
    if (activeSubTab !== "snippets" && activeSubTab !== "flags") return;
    const t = setTimeout(() => {
      if (activeSubTab === "snippets") loadKnownSnippets();
      if (activeSubTab === "flags") loadManualFlags();
    }, 0);
    return () => clearTimeout(t);
  }, [activeSubTab, loadKnownSnippets, loadManualFlags]);

  const handleAddSnippet = async (e) => {
    e.preventDefault();
    if (!snippetText.trim()) return;
    try {
      setSavingSnippet(true);
      await adminApi.addKnownSnippet({
        snippetText: snippetText.trim(),
        source: snippetSource.trim() || "Admin Known Reference",
      });
      setSnippetText("");
      setSnippetSource("");
      showNotification("Known snippet hashes indexed for plagiarism checks.");
      loadKnownSnippets();
    } catch {
      showNotification("Failed to add known snippet", true);
    } finally {
      setSavingSnippet(false);
    }
  };

  const handleDeleteSnippet = async (id) => {
    try {
      await adminApi.deleteKnownSnippet(id);
      setKnownSnippets((prev) => prev.filter((s) => s.id !== id));
      showNotification(`Removed known snippet #${id}`);
    } catch {
      showNotification("Failed to delete snippet", true);
    }
  };

  const handleCreateManualFlag = async (e) => {
    e.preventDefault();
    if (!newFlagSubmissionId || !newFlagReason.trim()) return;
    try {
      await adminApi.createManualReviewFlag({
        submissionId: Number(newFlagSubmissionId),
        reason: newFlagReason.trim(),
      });
      setNewFlagSubmissionId("");
      setNewFlagReason("");
      showNotification("Manual review flag created.");
      loadManualFlags();
      onRefresh();
    } catch {
      showNotification("Failed to create manual review flag", true);
    }
  };

  const handleDeleteManualFlag = async (id) => {
    try {
      await adminApi.deleteManualReviewFlag(id);
      setManualFlags((prev) => prev.filter((f) => f.id !== id));
      showNotification(`Deleted review flag #${id}`);
    } catch {
      showNotification("Failed to delete review flag", true);
    }
  };

  const handleRunPlagiarismScan = async () => {
    if (!selectedContestId) {
      showNotification("Please select a tournament to scan", true);
      return;
    }
    try {
      setScanning(true);
      const res = await adminApi.scanContestPlagiarism(selectedContestId);
      showNotification(res.message || "Plagiarism scan complete!");
      await loadPlagiarismData();
      onRefresh();
    } catch {
      showNotification("Plagiarism scan failed or no submissions found", true);
    } finally {
      setScanning(false);
    }
  };

  const handleOpenDiffModal = async (flag) => {
    setInspectingFlag(flag);
    setDiffModalOpen(true);
    setLoadingComparison(true);
    try {
      const data = await adminApi.getPlagiarismComparison(flag.id);
      setComparisonData(data);
    } catch {
      showNotification("Could not load submission code comparison", true);
    } finally {
      setLoadingComparison(false);
    }
  };

  const handleResolvePlagiarism = async (flagId, resolution) => {
    try {
      setActionLoadingId(`plag-${flagId}`);
      await adminApi.resolvePlagiarismFlag(flagId, resolution);
      showNotification(`Flag #${flagId} marked as ${resolution}`);
      setDiffModalOpen(false);
      loadPlagiarismData();
      onRefresh();
    } catch {
      showNotification("Could not update plagiarism flag", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReviewSubmission = async (id, action) => {
    try {
      setActionLoadingId(`sub-${id}`);
      await adminApi.reviewFlaggedSubmission(id, action);
      showNotification(`Submission #${id} marked as ${action}.`);
      onRefresh();
    } catch {
      showNotification("Could not review submission", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleResolveFlag = async (id) => {
    try {
      setActionLoadingId(`flag-${id}`);
      await adminApi.resolveReviewFlag(id);
      showNotification(`Review flag #${id} resolved.`);
      onRefresh();
    } catch {
      showNotification("Could not resolve flag", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDismissFlag = async (id) => {
    try {
      setActionLoadingId(`flag-${id}`);
      await adminApi.dismissReviewFlag(id);
      showNotification(`Review flag #${id} dismissed.`);
      onRefresh();
    } catch {
      showNotification("Could not dismiss flag", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleInvestigateUser = async (userId) => {
    try {
      setActionLoadingId(`susp-${userId}`);
      await adminApi.investigateUser(userId);
      showNotification(`Investigation initiated for User #${userId}.`);
      onRefresh();
    } catch {
      showNotification("Could not initiate investigation", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A] flex items-center gap-2.5">
            <ShieldAlert size={22} className="text-[#E5322D]" /> Integrity &amp; Anti-Cheat Command Center
          </h2>
          <p className="text-xs text-[#5A6478] mt-0.5">
            AST Winnowing code plagiarism matrix, full-screen 3-strike proctoring auditor, and suspicious user behavior detection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            loadPlagiarismData();
            onRefresh();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition shadow-2xs"
        >
          <RefreshCw size={14} className="text-[#059669]" /> Sync Integrity Data
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#B91C1C]">Plagiarism Flags</div>
          <div className="text-2xl font-extrabold font-mono text-[#991B1B] mt-1">{plagiarismFlags.length}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-800">Flagged Submissions</div>
          <div className="text-2xl font-extrabold font-mono text-amber-900 mt-1">{flaggedSubmissions.length}</div>
        </div>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-blue-700">Open Review Flags</div>
          <div className="text-2xl font-extrabold font-mono text-blue-900 mt-1">{reviewFlags.length}</div>
        </div>
        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-purple-700">Suspicious Users</div>
          <div className="text-2xl font-extrabold font-mono text-purple-900 mt-1">{suspiciousUsers.length}</div>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-gray-200 gap-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveSubTab("plagiarism")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "plagiarism"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <Scan size={14} />
          <span>Code Plagiarism Matrix ({plagiarismFlags.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("proctoring")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "proctoring"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <Maximize2 size={14} />
          <span>3-Strike Proctoring Monitor</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("submissions")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "submissions"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <FileCode size={14} />
          <span>Flagged Submissions ({flaggedSubmissions.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("flags")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "flags"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <AlertTriangle size={14} />
          <span>Review Tickets ({reviewFlags.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("suspicious")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "suspicious"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <UserX size={14} />
          <span>Suspicious Users ({suspiciousUsers.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab("snippets")}
          className={`pb-3 px-3 text-xs font-bold transition border-b-2 whitespace-nowrap flex items-center gap-1.5 ${
            activeSubTab === "snippets"
              ? "border-[#E5322D] text-[#E5322D]"
              : "border-transparent text-[#5A6478] hover:text-[#0A0E1A]"
          }`}
        >
          <FileCode size={14} />
          <span>Known Snippets ({knownSnippets.length})</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* SUB-TAB 1: CODE PLAGIARISM & SIMILARITY MATRIX                      */}
      {/* ==================================================================== */}
      {activeSubTab === "plagiarism" && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl border border-gray-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-[#0A0E1A]">Select Tournament:</span>
              <select
                value={selectedContestId}
                onChange={(e) => setSelectedContestId(e.target.value)}
                className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
              >
                <option value="">All Contests (Pending Flags)</option>
                {contests.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} - {c.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleRunPlagiarismScan}
              disabled={scanning || !selectedContestId}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] hover:bg-[#D32F2F] px-4 py-2 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {scanning ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Running AST Winnowing Scan...
                </>
              ) : (
                <>
                  <Scan size={14} />
                  Trigger Plagiarism Scan
                </>
              )}
            </button>
          </div>

          {/* Plagiarism Flags Table */}
          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                  <tr>
                    <th className="p-4">Flag ID</th>
                    <th className="p-4">Submission Pair</th>
                    <th className="p-4">Similarity %</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Detected At</th>
                    <th className="p-4 text-right">Side-by-Side Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadingPlagiarism ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                        <Loader2 size={24} className="animate-spin mx-auto mb-2 text-[#E5322D]" />
                        Analyzing code similarity index...
                      </td>
                    </tr>
                  ) : plagiarismFlags.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                        <ShieldCheck size={32} className="mx-auto mb-2 text-[#059669]" />
                        Zero plagiarism detected for this tournament. All code is original.
                      </td>
                    </tr>
                  ) : (
                    plagiarismFlags.map((flag) => (
                      <tr key={flag.id} className="hover:bg-gray-50 transition">
                        <td className="p-4 font-mono font-bold text-[#E5322D]">#{flag.id}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0A0E1A]">Sub #{flag.submissionId1}</span>
                            <span className="text-[#5A6478]">vs</span>
                            <span className="font-mono font-bold text-[#0A0E1A]">Sub #{flag.submissionId2}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 rounded-full bg-gray-200 overflow-hidden">
                              <div
                                className={`h-full ${
                                  flag.similarityScore > 85 ? "bg-[#E5322D]" : "bg-[#D97706]"
                                }`}
                                style={{ width: `${Math.min(100, flag.similarityScore || 0)}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold text-[#E5322D]">
                              {flag.similarityScore ? flag.similarityScore.toFixed(1) : "80+"}%
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                              flag.status === "RESOLVED"
                                ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                                : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                            }`}
                          >
                            {flag.status || "PENDING"}
                          </span>
                        </td>
                        <td className="p-4 text-xs text-[#5A6478] whitespace-nowrap">
                          {flag.createdAt ? new Date(flag.createdAt).toLocaleString() : "Just now"}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenDiffModal(flag)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 transition"
                          >
                            <Eye size={13} />
                            <span>Inspect Diff</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 2: 3-STRIKE PROCTORING MONITOR                               */}
      {/* ==================================================================== */}
      {activeSubTab === "proctoring" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50 flex items-start gap-3">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950 leading-relaxed">
              <strong className="text-amber-800">Contest Full-Screen Proctoring Rules:</strong> Candidates are allowed a maximum of 2 warnings.
              On the <strong>3rd strike</strong> (fullscreen exit, tab switch, window blur, or copy-paste violation), the system automatically locks the code editor and records disqualification.
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <h3 className="font-heading text-sm font-extrabold text-[#0A0E1A] uppercase tracking-wider flex items-center gap-2">
                <Maximize2 size={16} className="text-[#E5322D]" />
                Live Integrity &amp; Strike Audit
              </h3>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <select
                  value={selectedContestId}
                  onChange={(e) => setSelectedContestId(e.target.value)}
                  className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0A0E1A] focus:outline-none focus:border-[#E5322D]"
                >
                  <option value="">Select Contest...</option>
                  {contests.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.id} • {c.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Filter candidate by name or ID..."
                  value={proctoringSearch}
                  onChange={(e) => setProctoringSearch(e.target.value)}
                  className="w-full sm:w-56 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:outline-none focus:border-[#E5322D]"
                />
              </div>
            </div>

            <div className="w-full overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                  <tr>
                    <th className="p-3.5">Candidate</th>
                    <th className="p-3.5">Strikes</th>
                    <th className="p-3.5">Last Event</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Last Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadingViolations ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#5A6478]">
                        <Loader2 size={20} className="mx-auto animate-spin text-[#E5322D] mb-1.5" />
                        Loading proctoring logs...
                      </td>
                    </tr>
                  ) : (
                    (() => {
                      const q = proctoringSearch.trim().toLowerCase();
                      const filtered = violations.filter(
                        (v) =>
                          !q ||
                          String(v.userName || "").toLowerCase().includes(q) ||
                          String(v.userId || "").includes(q) ||
                          String(v.status || "").toLowerCase().includes(q)
                      );
                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-[#5A6478]">
                              {selectedContestId
                                ? "No proctoring violations recorded for this contest."
                                : "Select a contest to audit proctoring strikes."}
                            </td>
                          </tr>
                        );
                      }
                      return filtered.map((v) => (
                        <tr key={`${v.contestId}-${v.userId}`} className="hover:bg-gray-50 transition">
                          <td className="p-3.5 font-bold text-[#0A0E1A]">
                            {v.userName || `User #${v.userId}`}
                            <span className="ml-2 font-mono text-[10px] text-[#5A6478]">#{v.userId}</span>
                          </td>
                          <td className="p-3.5 font-mono font-bold text-[#E5322D]">{v.strikes} / 3</td>
                          <td className="p-3.5 font-mono text-[#5A6478]">{v.lastEvent || "TAB_SWITCH_OR_BLUR"}</td>
                          <td className="p-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                                v.status === "DISQUALIFIED"
                                  ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="p-3.5 font-mono text-[#5A6478]">
                            {v.timestamp ? new Date(v.timestamp).toLocaleString() : "—"}
                          </td>
                        </tr>
                      ));
                    })()
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 3: FLAGGED SUBMISSIONS                                       */}
      {/* ==================================================================== */}
      {activeSubTab === "submissions" && (
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="p-4">Submission</th>
                  <th className="p-4">Knight / User</th>
                  <th className="p-4">Similarity %</th>
                  <th className="p-4">Flag Reason</th>
                  <th className="p-4">Current Status</th>
                  <th className="p-4 text-right">Moderator Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {flaggedSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                      <ShieldCheck size={32} className="mx-auto mb-2 text-[#059669]" />
                      Clean tournament! Zero flagged code submissions.
                    </td>
                  </tr>
                ) : (
                  flaggedSubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-mono font-bold text-[#E5322D]">#{sub.submissionId || sub.id}</td>
                      <td className="p-4 font-bold text-[#0A0E1A]">
                        {sub.username || sub.userName || sub.userEmail || "Unknown"}
                      </td>
                      <td className="p-4 font-mono font-bold text-[#E5322D]">
                        {sub.similarityScore ? `${sub.similarityScore}%` : sub.severity || "HIGH"}
                      </td>
                      <td className="p-4 text-xs text-[#0A0E1A]">
                        {sub.reason || sub.flagReason || "Plagiarism Match"}
                      </td>
                      <td className="p-4">
                        <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase bg-gray-100 border border-gray-200 text-[#0A0E1A]">
                          {sub.status || "PENDING"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleReviewSubmission(sub.id, "DISQUALIFIED")}
                            disabled={actionLoadingId === `sub-${sub.id}`}
                            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                          >
                            Disqualify
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewSubmission(sub.id, "APPROVED")}
                            disabled={actionLoadingId === `sub-${sub.id}`}
                            className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-bold text-[#065F46] hover:bg-emerald-100 transition"
                          >
                            Approve
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 4: REVIEW TICKETS                                            */}
      {/* ==================================================================== */}
      {activeSubTab === "flags" && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateManualFlag}
            className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row gap-3 text-xs"
          >
            <input
              type="number"
              required
              min={1}
              value={newFlagSubmissionId}
              onChange={(e) => setNewFlagSubmissionId(e.target.value)}
              placeholder="Submission ID"
              className="sm:w-36 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-[#0A0E1A]"
            />
            <input
              type="text"
              required
              value={newFlagReason}
              onChange={(e) => setNewFlagReason(e.target.value)}
              placeholder="Manual review reason (e.g. suspected template match)"
              className="flex-1 rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-[#0A0E1A]"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#E5322D] px-4 py-2 font-bold text-white hover:bg-[#D32F2F] shrink-0"
            >
              Add Review Flag
            </button>
          </form>

          {manualFlags.length > 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
              <div className="border-b border-gray-200 bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-bold uppercase text-[#5A6478]">
                Manual Review Flags ({manualFlags.length})
              </div>
              <div className="divide-y divide-gray-100">
                {manualFlags.map((mf) => (
                  <div key={mf.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono font-bold text-[#E5322D]">#{mf.id}</span> · Sub #{mf.submissionId} ·{" "}
                      <span className="font-semibold text-[#0A0E1A]">{mf.reason}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteManualFlag(mf.id)}
                      className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-bold text-[#5A6478] hover:text-[#E5322D]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="p-4">Flag ID</th>
                  <th className="p-4">Reported By</th>
                  <th className="p-4">Target Entity</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {reviewFlags.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#5A6478]">
                      No open review tickets.
                    </td>
                  </tr>
                ) : (
                  reviewFlags.map((flag) => (
                    <tr key={flag.id} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-mono font-bold text-amber-700">#{flag.id}</td>
                      <td className="p-4 font-bold text-[#0A0E1A]">
                        {flag.reporterName || flag.reporterEmail || "System Auto"}
                      </td>
                      <td className="p-4 text-[#5A6478]">
                        {flag.type || flag.targetType || "SUBMISSION"} #{flag.targetId}
                      </td>
                      <td className="p-4 text-xs text-[#0A0E1A]">{flag.reason}</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveFlag(flag.id)}
                            className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-3 py-1.5 text-xs font-bold hover:bg-emerald-100"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDismissFlag(flag.id)}
                            className="rounded-xl bg-gray-100 border border-gray-200 text-[#5A6478] px-3 py-1.5 text-xs font-bold hover:bg-gray-200"
                          >
                            Dismiss
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUB-TAB 5: SUSPICIOUS USERS                                          */}
      {/* ==================================================================== */}
      {activeSubTab === "suspicious" && (
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
                <tr>
                  <th className="p-4">User</th>
                  <th className="p-4">User ID / Status</th>
                  <th className="p-4">Severity</th>
                  <th className="p-4">Violation Details</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {suspiciousUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[#5A6478]">
                      No suspicious user activity detected.
                    </td>
                  </tr>
                ) : (
                  suspiciousUsers.map((u, i) => (
                    <tr key={u.userId || i} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-bold text-[#0A0E1A]">{u.username || u.name || `User #${u.userId}`}</td>
                      <td className="p-4 text-[#5A6478]">
                        <span className="font-mono">#{u.userId}</span> • {u.status || "FLAGGED"}
                      </td>
                      <td className="p-4 font-mono font-bold text-[#E5322D]">
                        {u.severity || u.riskScore || "MEDIUM"}
                      </td>
                      <td className="p-4 text-xs text-[#0A0E1A]">
                        {u.reason || u.violationSummary || "Frequent Window Blur"}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleInvestigateUser(u.userId)}
                          disabled={!u.userId || actionLoadingId === `susp-${u.userId}` || u.status === "INVESTIGATING"}
                          className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition"
                        >
                          {u.status === "INVESTIGATING" ? "Investigating" : "Investigate"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === "snippets" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSnippet}
            className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs space-y-3 text-xs"
          >
            <h3 className="font-heading text-sm font-bold text-[#0A0E1A]">
              Index Known Code Snippet for Rolling-Hash Detection
            </h3>
            <input
              type="text"
              value={snippetSource}
              onChange={(e) => setSnippetSource(e.target.value)}
              placeholder="Source label (e.g. GeeksForGeeks Dijkstra Editorial)"
              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] px-3.5 py-2 text-[#0A0E1A]"
            />
            <textarea
              required
              rows={4}
              value={snippetText}
              onChange={(e) => setSnippetText(e.target.value)}
              placeholder="Paste reference code snippet to index..."
              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 font-mono text-[#0A0E1A]"
            />
            <button
              type="submit"
              disabled={savingSnippet}
              className="rounded-xl bg-[#E5322D] px-5 py-2 font-bold text-white hover:bg-[#D32F2F] disabled:opacity-50"
            >
              {savingSnippet ? "Indexing..." : "Index Snippet"}
            </button>
          </form>

          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
            <div className="divide-y divide-gray-100">
              {knownSnippets.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#5A6478]">
                  No known snippets registered yet.
                </p>
              ) : (
                knownSnippets.map((s) => (
                  <div key={s.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0A0E1A]">
                        #{s.id} · {s.source || "Known Snippet"}
                      </p>
                      <p className="font-mono text-[11px] text-[#5A6478] truncate mt-1">
                        {s.snippetText || s.snippetHash}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSnippet(s.id)}
                      className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-bold text-[#5A6478] hover:text-[#E5322D] shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SIDE-BY-SIDE PLAGIARISM CODE COMPARISON MODAL                       */}
      {/* ==================================================================== */}
      {diffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="relative w-full max-w-[min(1152px,calc(100vw-2rem))] max-h-[82dvh] flex flex-col rounded-2xl border border-gray-200 bg-white shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-gray-200 bg-[#F8FAFC]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                  <Scan size={20} />
                </div>
                <div>
                  <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">
                    Plagiarism Code Diff Inspector #{inspectingFlag?.id}
                  </h3>
                  <p className="text-xs text-[#5A6478]">
                    Similarity Match:{" "}
                    <strong className="text-[#E5322D] font-mono">
                      {inspectingFlag?.similarityScore ? inspectingFlag.similarityScore.toFixed(1) : "80+"}%
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResolvePlagiarism(inspectingFlag.id, "DISQUALIFIED")}
                  className="rounded-xl bg-[#E5322D] hover:bg-[#D32F2F] text-white px-3 py-1.5 text-xs font-bold transition shadow-xs"
                >
                  Confirm Plagiarism &amp; Penalize
                </button>
                <button
                  type="button"
                  onClick={() => handleResolvePlagiarism(inspectingFlag.id, "FALSE_POSITIVE")}
                  className="rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-[#0A0E1A] px-3 py-1.5 text-xs font-bold transition"
                >
                  Mark False Positive
                </button>
                <button
                  type="button"
                  onClick={() => setDiffModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-gray-200 bg-white text-[#5A6478] hover:text-[#0A0E1A]"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Modal Body: Side-by-Side View */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {loadingComparison ? (
                <div className="py-20 text-center">
                  <Loader2 size={32} className="animate-spin mx-auto text-[#E5322D] mb-2" />
                  <p className="text-xs text-[#5A6478]">Fetching raw code AST tokens from database...</p>
                </div>
              ) : comparisonData ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Candidate 1 */}
                  <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                      <div>
                        <p className="text-xs font-bold text-[#0A0E1A]">
                          {comparisonData.submission1?.userName || "Candidate 1"}
                        </p>
                        <p className="text-[10px] text-[#5A6478]">
                          {comparisonData.submission1?.userEmail}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-[#E5322D] font-bold">
                        Sub #{comparisonData.submission1?.id} ({comparisonData.submission1?.language || "code"})
                      </span>
                    </div>
                    <pre className="p-3 rounded-xl bg-[#131A2A] border border-[#1F2A3F] font-mono text-xs text-[#F5F7FA] max-w-full overflow-x-auto max-h-[45vh] leading-relaxed">
                      <code>{comparisonData.submission1?.code || "// Code not found"}</code>
                    </pre>
                  </div>

                  {/* Candidate 2 */}
                  <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                      <div>
                        <p className="text-xs font-bold text-[#0A0E1A]">
                          {comparisonData.submission2?.userName || "Candidate 2"}
                        </p>
                        <p className="text-[10px] text-[#5A6478]">
                          {comparisonData.submission2?.userEmail}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-[#E5322D] font-bold">
                        Sub #{comparisonData.submission2?.id} ({comparisonData.submission2?.language || "code"})
                      </span>
                    </div>
                    <pre className="p-3 rounded-xl bg-[#131A2A] border border-[#1F2A3F] font-mono text-xs text-[#F5F7FA] max-w-full overflow-x-auto max-h-[45vh] leading-relaxed">
                      <code>{comparisonData.submission2?.code || "// Code not found"}</code>
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="py-20 text-center text-[#5A6478]">
                  No submission code available for side-by-side comparison.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
