import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Code2,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowLeft,
  Check,
  Loader2,
} from "lucide-react";
import { adminApi } from "../../services/api";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";

export default function ProblemsWorkspace({
  problems = [],
  onRefresh = () => {},
  showNotification = () => {},
  triggerStudio = 0,
}) {
  const [viewMode, setViewMode] = useState("list"); // "list" | "studio"
  const [editingProblemId, setEditingProblemId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Problem Form State
  const [problemForm, setProblemForm] = useState({
    title: "",
    description: "",
    difficulty: "MEDIUM",
    inputFormat: "",
    outputFormat: "",
    sampleInput: "",
    sampleOutput: "",
    testCases: "",
    points: 100,
    timeLimitSeconds: 2,
  });

  // Open Full-Page Studio
  const handleOpenStudio = useCallback((probToEdit = null) => {
    if (probToEdit) {
      setEditingProblemId(probToEdit.id);
      setProblemForm({
        title: probToEdit.title || "",
        description: probToEdit.description || "",
        difficulty: probToEdit.difficulty || "MEDIUM",
        inputFormat: probToEdit.inputFormat || "Standard input",
        outputFormat: probToEdit.outputFormat || "Expected output",
        sampleInput: probToEdit.sampleInput || "",
        sampleOutput: probToEdit.sampleOutput || "",
        testCases: probToEdit.testCases || `${probToEdit.sampleInput || ""} | ${probToEdit.sampleOutput || ""}`,
        points: probToEdit.points || 100,
        timeLimitSeconds: probToEdit.timeLimitSeconds || 2,
      });
    } else {
      setEditingProblemId(null);
      setProblemForm({
        title: "",
        description: "",
        difficulty: "MEDIUM",
        inputFormat: "",
        outputFormat: "",
        sampleInput: "",
        sampleOutput: "",
        testCases: "",
        points: 100,
        timeLimitSeconds: 2,
      });
    }
    setViewMode("studio");
  }, []);

  useEffect(() => {
    if (triggerStudio > 0) {
      const t = setTimeout(() => {
        handleOpenStudio(null);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [triggerStudio, handleOpenStudio]);

  // Save Problem (Create or Update)
  const handleSaveProblem = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!problemForm.title.trim() || !problemForm.description.trim()) {
      showNotification("Problem title and statement are required", true);
      return;
    }

    try {
      setSaving(true);
      const payload = {
        title: problemForm.title.trim(),
        description: problemForm.description.trim(),
        difficulty: problemForm.difficulty.toUpperCase(),
        inputFormat: problemForm.inputFormat.trim(),
        outputFormat: problemForm.outputFormat.trim(),
        sampleInput: problemForm.sampleInput.trim(),
        sampleOutput: problemForm.sampleOutput.trim(),
        testCases: problemForm.testCases.trim(),
        points: Number(problemForm.points) || 100,
        timeLimitSeconds: Number(problemForm.timeLimitSeconds) || 2,
      };

      if (editingProblemId) {
        await adminApi.updateProblem(editingProblemId, payload);
        showNotification(`Problem #${editingProblemId} updated in problem bank!`);
      } else {
        await adminApi.createProblem(payload);
        showNotification("New problem created and published to problem bank!");
      }

      setViewMode("list");
      setEditingProblemId(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to save problem", true);
    } finally {
      setSaving(false);
    }
  };

  // Delete Confirmation Modal Target State
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Delete Problem trigger
  const handleDeleteProblem = (id, title) => {
    setDeleteTarget({ id, title });
  };

  const confirmDeleteProblem = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoadingId(`del-${deleteTarget.id}`);
      await adminApi.deleteProblem(deleteTarget.id);
      showNotification(`Problem #${deleteTarget.id} ("${deleteTarget.title}") permanently removed.`);
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to delete problem.", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filtered problems
  const filteredProblems = problems.filter((p) => {
    const matchesSearch =
      (p.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(p.id).includes(searchQuery);
    const matchesDiff =
      difficultyFilter === "ALL" || (p.difficulty || "").toUpperCase() === difficultyFilter;
    return matchesSearch && matchesDiff;
  });

  const easyCount = problems.filter((p) => (p.difficulty || "").toUpperCase() === "EASY").length;
  const mediumCount = problems.filter((p) => (p.difficulty || "").toUpperCase() === "MEDIUM").length;
  const hardCount = problems.filter((p) => (p.difficulty || "").toUpperCase() === "HARD").length;

  // =========================================================================
  // VIEW 1: FULL-PAGE PROBLEM STUDIO (CREATE & EDIT)
  // =========================================================================
  if (viewMode === "studio") {
    const isEditing = Boolean(editingProblemId);

    return (
      <div className="space-y-6">
        {/* Studio Top Control Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingProblemId(null);
              }}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#5A6478] hover:bg-gray-50 hover:text-[#0A0E1A] transition"
            >
              <ArrowLeft size={14} /> Back to Problem Bank
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
                Enterprise Studio / Problem Bank Engineering
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                {isEditing ? `Edit Problem #${editingProblemId}` : "Create Arena Coding Problem"}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingProblemId(null);
              }}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
            >
              Discard Changes
            </button>
            <button
              type="button"
              onClick={handleSaveProblem}
              disabled={saving || !problemForm.title.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {isEditing ? "Save Problem Changes" : "Save to Problem Bank"}
            </button>
          </div>
        </div>

        {/* 2 Columns Studio Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Problem Statement & Specs (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                  Problem Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Subarray with Given XOR Sum"
                  value={problemForm.title}
                  onChange={(e) => setProblemForm({ ...problemForm, title: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5 font-bold text-base text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-1.5">
                    Difficulty
                  </label>
                  <select
                    value={problemForm.difficulty}
                    onChange={(e) => setProblemForm({ ...problemForm, difficulty: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-1.5">
                    Points
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={1000}
                    value={problemForm.points}
                    onChange={(e) => setProblemForm({ ...problemForm, points: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono font-bold text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-1.5">
                    Time Limit (s)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={problemForm.timeLimitSeconds}
                    onChange={(e) => setProblemForm({ ...problemForm, timeLimitSeconds: e.target.value })}
                    className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono font-bold text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                  Problem Statement &amp; Constraints *
                </label>
                <textarea
                  rows={12}
                  required
                  placeholder="Explain algorithmic challenge, expected constraints (1 <= N <= 10^5), and runtime requirements..."
                  value={problemForm.description}
                  onChange={(e) => setProblemForm({ ...problemForm, description: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs font-mono text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none leading-relaxed transition"
                />
              </div>
            </div>
          </div>

          {/* Right Column: I/O Formats & Test Cases (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0A0E1A] flex items-center gap-2">
                <Code2 size={14} className="text-[#E5322D]" /> Input / Output Specs &amp; Test Cases
              </h3>

              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                  Input Format
                </label>
                <input
                  type="text"
                  placeholder="e.g. Integer N on first line followed by N space-separated integers"
                  value={problemForm.inputFormat}
                  onChange={(e) => setProblemForm({ ...problemForm, inputFormat: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                  Output Format
                </label>
                <input
                  type="text"
                  placeholder="e.g. Return maximum sum as a single 64-bit integer"
                  value={problemForm.outputFormat}
                  onChange={(e) => setProblemForm({ ...problemForm, outputFormat: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                    Sample Input
                  </label>
                  <textarea
                    rows={4}
                    placeholder="nums = [2, 7, 11, 15]"
                    value={problemForm.sampleInput}
                    onChange={(e) => setProblemForm({ ...problemForm, sampleInput: e.target.value })}
                    className="w-full rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-xs text-[#00E5A0] focus:border-[#00E5A0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">
                    Sample Output
                  </label>
                  <textarea
                    rows={4}
                    placeholder="[0, 1]"
                    value={problemForm.sampleOutput}
                    onChange={(e) => setProblemForm({ ...problemForm, sampleOutput: e.target.value })}
                    className="w-full rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-xs text-[#F5F7FA] focus:border-[#00E5A0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold uppercase text-[#5A6478]">
                    Evaluator Test Suites
                  </label>
                  <span className="text-[10px] font-mono text-[#5A6478]">format: input | expected_output</span>
                </div>
                <textarea
                  rows={5}
                  placeholder="nums = [2,7,11,15], target = 9 | [0,1]"
                  value={problemForm.testCases}
                  onChange={(e) => setProblemForm({ ...problemForm, testCases: e.target.value })}
                  className="w-full rounded-xl border border-[#1F2A3F] bg-[#131A2A] p-3 font-mono text-xs text-[#F5F7FA] focus:border-[#00E5A0] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FULL-PAGE PROBLEMS LIST & REPOSITORY
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A] flex items-center gap-2.5">
            <Code2 size={22} className="text-[#E5322D]" /> Problem Bank Engineering
          </h2>
          <p className="text-xs text-[#5A6478] mt-0.5">
            Author, calibrate, and manage algorithmic problems across Easy, Medium, and Hard tiers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenStudio()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
        >
          <Plus size={16} /> Create Problem Studio
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#5A6478]">Total Problems</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#0A0E1A]">{problems.length}</div>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#065F46]">Easy Level</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#065F46]">{easyCount}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-800">Medium Level</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-amber-900">{mediumCount}</div>
        </div>
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#B91C1C]">Hard Level</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#991B1B]">{hardCount}</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-3 text-[#5A6478]" />
          <input
            type="text"
            placeholder="Search problems by title or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] pl-10 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {["ALL", "EASY", "MEDIUM", "HARD"].map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficultyFilter(diff)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition border ${
                difficultyFilter === diff
                  ? "bg-[#E5322D] border-[#E5322D] text-white"
                  : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              {diff}
            </button>
          ))}
        </div>
      </div>

      {/* Problems Table */}
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
              <tr>
                <th className="p-4">ID</th>
                <th className="p-4">Problem Title</th>
                <th className="p-4">Difficulty</th>
                <th className="p-4">Points</th>
                <th className="p-4">Time Limit</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredProblems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                    No problems found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredProblems.map((prob) => {
                  const diff = (prob.difficulty || "MEDIUM").toUpperCase();
                  return (
                    <tr key={prob.id} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-mono font-bold text-[#E5322D]">#{prob.id}</td>
                      <td className="p-4">
                        <div className="font-bold text-sm text-[#0A0E1A] hover:text-[#E5322D] transition">
                          <Link to={`/problems/${prob.id}`}>{prob.title}</Link>
                        </div>
                        <div className="text-[11px] line-clamp-1 mt-0.5 text-[#5A6478]">
                          {prob.description}
                        </div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                            diff === "EASY"
                              ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                              : diff === "MEDIUM"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                          }`}
                        >
                          {diff}
                        </span>
                      </td>
                      <td className="p-4 font-mono font-bold text-[#0A0E1A]">{prob.points || 100}</td>
                      <td className="p-4 font-mono text-[#5A6478]">{prob.timeLimitSeconds || 2}s</td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenStudio(prob)}
                            className="flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition whitespace-nowrap"
                          >
                            <Edit3 size={12} /> Edit Studio
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProblem(prob.id, prob.title)}
                            disabled={actionLoadingId === `del-${prob.id}`}
                            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#E5322D] hover:bg-[#FEE2E2] transition"
                            title="Delete Problem"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ENTERPRISE CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteProblem}
        title="Permanently Remove Problem?"
        itemType="Problem"
        itemId={deleteTarget?.id}
        itemName={deleteTarget?.title}
        loading={Boolean(actionLoadingId)}
        warningMessage="This action will permanently delete the problem statement, test cases, and all linked candidate submission telemetry. This cannot be undone."
      />
    </div>
  );
}
