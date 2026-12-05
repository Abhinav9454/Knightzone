import React, { useState, useEffect, useCallback } from "react";
import {
  Briefcase,
  Plus,
  Search,
  Edit3,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Loader2,
  X,
} from "lucide-react";
import { mockInterviewApi } from "../../services/api";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";

const EMPTY_FORM = {
  type: "DSA",
  difficulty: "MEDIUM",
  category: "Algorithms",
  questionFormat: "OPEN_ENDED",
  question: "",
  optionsText: "",
  correctAnswer: "",
  explanation: "",
  expectedComplexity: "",
  companyTag: "",
  estimatedSeconds: 180,
  expectedPoints: "",
  aiEvaluationCriteria: "",
  tags: "",
  isActive: true,
};

export default function InterviewBankWorkspace({ showNotification = () => {} }) {
  const [questions, setQuestions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    try {
      setLoading(true);
      const [qRes, aRes] = await Promise.allSettled([
        mockInterviewApi.getQuestions(),
        mockInterviewApi.getOverallAnalytics(),
      ]);
      if (qRes.status === "fulfilled") {
        setQuestions(Array.isArray(qRes.value) ? qRes.value : []);
      }
      if (aRes.status === "fulfilled") {
        setAnalytics(aRes.value || null);
      }
    } catch (err) {
      showNotification(err?.message || "Failed to load mock interview bank.", true);
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadWorkspaceData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadWorkspaceData]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEditModal = (q) => {
    setEditingId(q.id);
    setForm({
      type: q.type || "DSA",
      difficulty: q.difficulty || "MEDIUM",
      category: q.category || "",
      questionFormat: q.questionFormat || "OPEN_ENDED",
      question: q.question || "",
      optionsText: Array.isArray(q.options) ? q.options.join("\n") : "",
      correctAnswer: q.correctAnswer || "",
      explanation: q.explanation || "",
      expectedComplexity: q.expectedComplexity || "",
      companyTag: q.companyTag || "",
      estimatedSeconds: q.estimatedSeconds ?? 180,
      expectedPoints: q.expectedPoints || "",
      aiEvaluationCriteria: q.aiEvaluationCriteria || "",
      tags: q.tags || "",
      isActive: q.isActive !== false,
    });
    setShowModal(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    if (!form.question.trim()) return;

    const parsedOptions = form.optionsText
      .split(/\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload = {
      type: form.type,
      difficulty: form.difficulty,
      category: form.category.trim() || null,
      questionFormat: form.questionFormat,
      question: form.question.trim(),
      options: form.questionFormat === "MCQ" ? parsedOptions : [],
      correctAnswer: form.correctAnswer.trim() || null,
      explanation: form.explanation.trim() || null,
      expectedComplexity: form.expectedComplexity.trim() || null,
      companyTag: form.companyTag.trim() || null,
      estimatedSeconds: Number(form.estimatedSeconds) || 180,
      expectedPoints: form.expectedPoints.trim() || null,
      aiEvaluationCriteria: form.aiEvaluationCriteria.trim() || null,
      tags: form.tags.trim() || null,
      isActive: Boolean(form.isActive),
    };

    try {
      setSaving(true);
      if (editingId) {
        const updated = await mockInterviewApi.updateQuestion(editingId, payload);
        setQuestions((prev) => prev.map((item) => (item.id === editingId ? updated : item)));
        showNotification(`Updated interview question #${editingId}.`);
      } else {
        const created = await mockInterviewApi.createQuestion(payload);
        setQuestions((prev) => [created, ...prev]);
        showNotification("Created new mock interview question.");
      }
      setShowModal(false);
    } catch (err) {
      showNotification(
        err?.response?.data?.message || err?.message || "Could not save interview question.",
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await mockInterviewApi.deleteQuestion(deleteTarget.id);
      setQuestions((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showNotification(`Deleted interview question #${deleteTarget.id}.`);
      setDeleteTarget(null);
    } catch (err) {
      showNotification(
        err?.response?.data?.message || err?.message || "Failed to delete interview question.",
        true
      );
    } finally {
      setDeleting(false);
    }
  };

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch =
      !search.trim() ||
      (q.question || "").toLowerCase().includes(search.toLowerCase()) ||
      (q.category || "").toLowerCase().includes(search.toLowerCase()) ||
      (q.companyTag || "").toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === "ALL" || (q.type || "").toUpperCase() === typeFilter;
    const matchesDiff =
      difficultyFilter === "ALL" || (q.difficulty || "").toUpperCase() === difficultyFilter;
    return matchesSearch && matchesType && matchesDiff;
  });

  return (
    <div className="space-y-6">
      {/* Header & Overall Analytics */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4 mb-5">
          <div>
            <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A] flex items-center gap-2">
              <Briefcase size={20} className="text-[#E5322D]" />
              Mock Interview Question Bank &amp; Overall Analytics
            </h2>
            <p className="text-xs text-[#5A6478] mt-0.5">
              Curate AI &amp; Peer interview prompts and inspect platform-wide interview performance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadWorkspaceData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-gray-50 transition"
            >
              <RefreshCw size={13} className={loading ? "animate-spin text-[#E5322D]" : ""} />
              Refresh
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
            >
              <Plus size={14} />
              New Question
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Candidates</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#0A0E1A]">
              {analytics?.totalUsers ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Total Sessions</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#0A0E1A]">
              {analytics?.totalInterviews ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Scheduled</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#D97706]">
              {analytics?.scheduledInterviews ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">In Progress</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#2563EB]">
              {analytics?.inProgressInterviews ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#5A6478]">Completed</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#059669]">
              {analytics?.completedInterviews ?? "—"}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 bg-[#FEF2F2]/60 p-3.5">
            <p className="text-[10px] font-mono font-bold uppercase text-[#B91C1C]">Avg Score</p>
            <p className="mt-1 text-xl font-extrabold font-mono text-[#E5322D]">
              {typeof analytics?.averageOverallScore === "number"
                ? `${Math.round(analytics.averageOverallScore)}%`
                : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Filters + Questions List */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search interview prompt, topic, or company tag..."
              className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
          >
            <option value="ALL">All Types</option>
            <option value="DSA">DSA</option>
            <option value="SYSTEM_DESIGN">SYSTEM_DESIGN</option>
            <option value="BEHAVIORAL">BEHAVIORAL</option>
            <option value="TECHNICAL">TECHNICAL</option>
            <option value="SQL">SQL</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#0A0E1A] focus:border-[#E5322D] focus:outline-none"
          >
            <option value="ALL">All Difficulties</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#5A6478] flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin text-[#E5322D]" />
            Loading interview question bank...
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-xs text-[#5A6478]">
            No interview questions match the current filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredQuestions.map((q) => (
              <div
                key={q.id}
                className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 rounded-xl border border-gray-200 bg-[#F8FAFC] p-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white border border-gray-200 px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#0A0E1A]">
                      {q.type || "DSA"}
                    </span>
                    <span className="rounded-full bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-0.5 text-[10px] font-mono font-bold text-[#B91C1C]">
                      {q.difficulty || "MEDIUM"}
                    </span>
                    <span className="rounded-full bg-white border border-gray-200 px-2.5 py-0.5 text-[10px] font-mono text-[#5A6478]">
                      {q.questionFormat || "OPEN_ENDED"}
                    </span>
                    {q.companyTag && (
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                        {q.companyTag}
                      </span>
                    )}
                    {q.isActive === false && (
                      <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                        INACTIVE
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#0A0E1A] leading-relaxed">{q.question}</p>
                  <p className="text-[11px] text-[#5A6478]">
                    Category: {q.category || "General"}
                    {q.expectedComplexity ? ` · Complexity: ${q.expectedComplexity}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#0A0E1A] transition"
                  >
                    <Edit3 size={12} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(q)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition"
                  >
                    <Trash2 size={12} />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Question Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveQuestion}
            className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">
                {editingId ? `Edit Interview Question #${editingId}` : "Create Mock Interview Question"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5A6478] hover:bg-gray-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-[#0A0E1A]"
                >
                  <option value="DSA">DSA</option>
                  <option value="SYSTEM_DESIGN">SYSTEM_DESIGN</option>
                  <option value="BEHAVIORAL">BEHAVIORAL</option>
                  <option value="TECHNICAL">TECHNICAL</option>
                  <option value="SQL">SQL</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Difficulty</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm((f) => ({ ...f, difficulty: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-[#0A0E1A]"
                >
                  <option value="EASY">EASY</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HARD">HARD</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Format</label>
                <select
                  value={form.questionFormat}
                  onChange={(e) => setForm((f) => ({ ...f, questionFormat: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-[#0A0E1A]"
                >
                  <option value="OPEN_ENDED">OPEN_ENDED</option>
                  <option value="MCQ">MCQ</option>
                  <option value="CODING">CODING</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#5A6478]">Question Prompt</label>
              <textarea
                required
                rows={3}
                value={form.question}
                onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                placeholder="Enter interview question text..."
              />
            </div>

            {form.questionFormat === "MCQ" && (
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Options (one per line)</label>
                <textarea
                  rows={4}
                  value={form.optionsText}
                  onChange={(e) => setForm((f) => ({ ...f, optionsText: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs text-[#0A0E1A]"
                  placeholder={"Option A\nOption B\nOption C\nOption D"}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Category</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-[#0A0E1A]"
                  placeholder="Graphs, Caching, STAR..."
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Company Tag</label>
                <input
                  type="text"
                  value={form.companyTag}
                  onChange={(e) => setForm((f) => ({ ...f, companyTag: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-[#0A0E1A]"
                  placeholder="Google, Amazon..."
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Expected Complexity</label>
                <input
                  type="text"
                  value={form.expectedComplexity}
                  onChange={(e) => setForm((f) => ({ ...f, expectedComplexity: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-[#0A0E1A]"
                  placeholder="O(N log N) time"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">Correct / Reference Answer</label>
                <input
                  type="text"
                  value={form.correctAnswer}
                  onChange={(e) => setForm((f) => ({ ...f, correctAnswer: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-[#0A0E1A]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#5A6478]">AI Evaluation Criteria</label>
                <input
                  type="text"
                  value={form.aiEvaluationCriteria}
                  onChange={(e) => setForm((f) => ({ ...f, aiEvaluationCriteria: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs text-[#0A0E1A]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A0E1A]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="rounded border-gray-300 text-[#E5322D]"
                />
                Active in Interview Pool
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-[#5A6478]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] disabled:opacity-50"
                >
                  <CheckCircle2 size={14} />
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Question"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Interview Question?"
        itemType="Interview Question"
        itemId={deleteTarget?.id}
        itemName={deleteTarget?.question?.slice(0, 80)}
      />
    </div>
  );
}
