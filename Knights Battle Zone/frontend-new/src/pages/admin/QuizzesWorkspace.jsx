import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  HelpCircle,
  Plus,
  Search,
  Edit3,
  Trash2,
  ArrowLeft,
  Check,
  Loader2,
  Clock,
  History,
  Zap,
} from "lucide-react";
import { adminApi } from "../../services/api";
import { toLocalDateTimeIso } from "../../utils/dateUtils";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";

export default function QuizzesWorkspace({
  quizzes = [],
  onRefresh = () => {},
  showNotification = () => {},
  triggerStudio = 0,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [viewMode, setViewMode] = useState("list"); // "list" | "studio"
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  // Quiz Form State
  const [quizForm, setQuizForm] = useState({
    title: "",
    description: "",
    startTime: "",
    endTime: "",
    durationMinutes: 20,
    passingScore: 60,
  });

  // Dynamic Questions Builder
  const [quizQuestions, setQuizQuestions] = useState([
    {
      text: "What is the amortized time complexity of inserting into a Dynamic Array (std::vector or ArrayList)?",
      points: 10,
      options: [
        { text: "O(1)", isCorrect: true },
        { text: "O(N)", isCorrect: false },
        { text: "O(log N)", isCorrect: false },
        { text: "O(N^2)", isCorrect: false },
      ],
    },
  ]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Helper to determine status
  const getStatus = (q) => {
    const start = q.startTime ? new Date(q.startTime).getTime() : null;
    const end = q.endTime ? new Date(q.endTime).getTime() : null;
    if (!start || !end) return "UPCOMING";
    if (nowMs > end) return "COMPLETED";
    if (nowMs >= start && nowMs <= end) return "LIVE";
    return "UPCOMING";
  };

  // Open Full-Page Studio
  const handleOpenStudio = useCallback((quizToEdit = null) => {
    if (quizToEdit) {
      setEditingQuizId(quizToEdit.id);
      setQuizForm({
        title: quizToEdit.title || "",
        description: quizToEdit.description || "",
        startTime: quizToEdit.startTime ? quizToEdit.startTime.slice(0, 16) : "",
        endTime: quizToEdit.endTime ? quizToEdit.endTime.slice(0, 16) : "",
        durationMinutes: quizToEdit.durationMinutes || 20,
        passingScore: quizToEdit.passingScore || 60,
      });

      if (Array.isArray(quizToEdit.questions) && quizToEdit.questions.length > 0) {
        setQuizQuestions(
          quizToEdit.questions.map((q) => ({
            text: q.text || q.question || "",
            points: q.points || 10,
            options: Array.isArray(q.options)
              ? q.options.map((opt) =>
                  typeof opt === "string"
                    ? { text: opt, isCorrect: opt === q.correctAnswer }
                    : { text: opt.text || "", isCorrect: Boolean(opt.isCorrect) }
                )
              : [
                  { text: "", isCorrect: true },
                  { text: "", isCorrect: false },
                ],
          }))
        );
      } else {
        setQuizQuestions([
          {
            text: "Question 1?",
            points: 10,
            options: [
              { text: "Option A", isCorrect: true },
              { text: "Option B", isCorrect: false },
            ],
          },
        ]);
      }
    } else {
      setEditingQuizId(null);
      const now = new Date();
      const inOneDay = new Date(now.getTime() + 86400000);
      setQuizForm({
        title: "",
        description: "",
        startTime: now.toISOString().slice(0, 16),
        endTime: inOneDay.toISOString().slice(0, 16),
        durationMinutes: 20,
        passingScore: 60,
      });
      setQuizQuestions([
        {
          text: "What is the amortized time complexity of inserting into a Dynamic Array (std::vector or ArrayList)?",
          points: 10,
          options: [
            { text: "O(1)", isCorrect: true },
            { text: "O(N)", isCorrect: false },
            { text: "O(log N)", isCorrect: false },
            { text: "O(N^2)", isCorrect: false },
          ],
        },
      ]);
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

  // Questions manipulation
  const handleAddQuestion = () => {
    setQuizQuestions((prev) => [
      ...prev,
      {
        text: "",
        points: 10,
        options: [
          { text: "", isCorrect: true },
          { text: "", isCorrect: false },
          { text: "", isCorrect: false },
          { text: "", isCorrect: false },
        ],
      },
    ]);
  };

  const handleRemoveQuestion = (idx) => {
    setQuizQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleQuestionTextChange = (idx, text) => {
    setQuizQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, text } : q))
    );
  };

  const handleOptionChange = (qIdx, optIdx, text) => {
    setQuizQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const newOptions = q.options.map((opt, oi) =>
          oi === optIdx ? { ...opt, text } : opt
        );
        return { ...q, options: newOptions };
      })
    );
  };

  const handleMarkCorrectOption = (qIdx, optIdx) => {
    setQuizQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const newOptions = q.options.map((opt, oi) => ({
          ...opt,
          isCorrect: oi === optIdx,
        }));
        return { ...q, options: newOptions };
      })
    );
  };

  // Save Quiz (Create or Update)
  const handleSaveQuiz = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!quizForm.title.trim()) {
      showNotification("Quiz title is required", true);
      return;
    }

    try {
      setSaving(true);
      const startTimeIso = quizForm.startTime
        ? toLocalDateTimeIso(quizForm.startTime)
        : toLocalDateTimeIso();
      const endTimeIso = quizForm.endTime
        ? toLocalDateTimeIso(quizForm.endTime)
        : toLocalDateTimeIso(null, 86400000);

      const formattedQuestions = quizQuestions
        .filter((q) => q.text.trim())
        .map((q) => ({
          text: q.text.trim(),
          points: Number(q.points) || 10,
          options: q.options.map((opt) => ({
            text: opt.text.trim(),
            isCorrect: Boolean(opt.isCorrect),
          })),
        }));

      const payload = {
        title: quizForm.title.trim(),
        description: quizForm.description.trim(),
        startTime: startTimeIso,
        endTime: endTimeIso,
        durationMinutes: Number(quizForm.durationMinutes) || 20,
        questions: formattedQuestions.length > 0 ? formattedQuestions : undefined,
      };

      if (editingQuizId) {
        await adminApi.updateQuiz(editingQuizId, payload);
        showNotification(`Assessment Quiz #${editingQuizId} updated successfully!`);
      } else {
        await adminApi.createQuiz(payload);
        showNotification("New assessment quiz created and published!");
      }

      setViewMode("list");
      setEditingQuizId(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to save quiz", true);
    } finally {
      setSaving(false);
    }
  };

  // 1-Click Make Live
  const handleMakeLive = async (quiz, durationMins = 60) => {
    try {
      setActionLoadingId(`live-${quiz.id}`);
      const now = Date.now();
      const startTime = toLocalDateTimeIso(now - 60000);
      const endTime = toLocalDateTimeIso(now + durationMins * 60000);

      const payload = {
        title: quiz.title,
        description: quiz.description || "",
        startTime,
        endTime,
        durationMinutes: durationMins,
      };

      await adminApi.updateQuiz(quiz.id, payload);
      showNotification(`⚡ Quiz #${quiz.id} ("${quiz.title}") is now LIVE for ${durationMins}m!`);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to make quiz live", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  // 1-Click Extend Duration
  const handleExtendDuration = async (quiz, additionalMinutes = 60) => {
    try {
      setActionLoadingId(`ext-${quiz.id}`);
      const currentEnd = quiz.endTime ? new Date(quiz.endTime) : new Date();
      const baseTime = currentEnd > new Date() ? currentEnd : new Date();
      const newEndTime = toLocalDateTimeIso(baseTime.getTime() + additionalMinutes * 60000);
      const newDuration = (Number(quiz.durationMinutes) || 30) + additionalMinutes;

      const payload = {
        title: quiz.title,
        description: quiz.description || "",
        startTime: quiz.startTime ? toLocalDateTimeIso(quiz.startTime) : toLocalDateTimeIso(),
        endTime: newEndTime,
        durationMinutes: newDuration,
      };

      await adminApi.updateQuiz(quiz.id, payload);
      showNotification(`⚡ Quiz #${quiz.id} extended by +${additionalMinutes} mins!`);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to extend quiz", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete Confirmation Target State
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Delete Quiz Trigger
  const handleDeleteQuiz = (id, title) => {
    setDeleteTarget({ id, title });
  };

  const confirmDeleteQuiz = async () => {
    if (!deleteTarget) return;
    try {
      setActionLoadingId(`del-${deleteTarget.id}`);
      await adminApi.deleteQuiz(deleteTarget.id);
      showNotification(`Quiz #${deleteTarget.id} ("${deleteTarget.title}") permanently removed.`);
      setDeleteTarget(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Could not delete quiz.", true);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filtered quizzes
  const filteredQuizzes = quizzes.filter((q) => {
    const matchesSearch =
      (q.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(q.id).includes(searchQuery);
    const status = getStatus(q);
    const matchesStatus = statusFilter === "ALL" || status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const liveCount = quizzes.filter((q) => getStatus(q) === "LIVE").length;
  const upcomingCount = quizzes.filter((q) => getStatus(q) === "UPCOMING").length;
  const completedCount = quizzes.filter((q) => getStatus(q) === "COMPLETED").length;

  // =========================================================================
  // VIEW 1: FULL-PAGE QUIZ STUDIO (CREATE & EDIT)
  // =========================================================================
  if (viewMode === "studio") {
    const isEditing = Boolean(editingQuizId);

    return (
      <div className="space-y-6">
        {/* Studio Top Control Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingQuizId(null);
              }}
              className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-[#5A6478] hover:bg-gray-50 hover:text-[#0A0E1A] transition"
            >
              <ArrowLeft size={14} /> Back to Quizzes
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#5A6478]">
                Enterprise Studio / Assessment Quiz Architect
              </div>
              <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                {isEditing ? `Edit Assessment Quiz #${editingQuizId}` : "Build New Assessment Quiz"}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
            >
              <Plus size={14} className="text-[#E5322D]" /> Add Question
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("list");
                setEditingQuizId(null);
              }}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
            >
              Discard Changes
            </button>
            <button
              type="button"
              onClick={handleSaveQuiz}
              disabled={saving || !quizForm.title.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] disabled:opacity-50 transition"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {isEditing ? "Save Quiz Changes" : "Publish Quiz"}
            </button>
          </div>
        </div>

        {/* Studio Body: Metadata & Question Cards */}
        <div className="space-y-6 max-w-5xl mx-auto">
          {/* Metadata Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                Quiz Assessment Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Masterclass: Advanced Graph Theory & Dynamic Programming"
                value={quizForm.title}
                onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5 font-bold text-base text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5A6478] mb-2">
                Description &amp; Topics Covered
              </label>
              <textarea
                rows={3}
                placeholder="Describe syllabus, passing score criteria, and preparation tips..."
                value={quizForm.description}
                onChange={(e) => setQuizForm({ ...quizForm, description: e.target.value })}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3.5 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">Duration (min)</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={quizForm.durationMinutes}
                  onChange={(e) => setQuizForm({ ...quizForm, durationMinutes: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">Passing Score (%)</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={quizForm.passingScore}
                  onChange={(e) => setQuizForm({ ...quizForm, passingScore: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-bold font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">Start Time</label>
                <input
                  type="datetime-local"
                  value={quizForm.startTime}
                  onChange={(e) => setQuizForm({ ...quizForm, startTime: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#5A6478] mb-1.5">End Time</label>
                <input
                  type="datetime-local"
                  value={quizForm.endTime}
                  onChange={(e) => setQuizForm({ ...quizForm, endTime: e.target.value })}
                  className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 text-xs font-mono text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Questions Header & Add Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#0A0E1A]">
                Quiz Questions ({quizQuestions.length})
              </h3>
              <p className="text-xs text-[#5A6478]">
                Radio button marks the correct answer for evaluation.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
            >
              <Plus size={14} /> Add Another Question
            </button>
          </div>

          {/* Questions Cards List */}
          {quizQuestions.map((q, qIdx) => (
            <div key={qIdx} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 rounded-lg">
                  Question #{qIdx + 1}
                </span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-[#5A6478]">
                    <span>Points:</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={q.points || 10}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setQuizQuestions((prev) =>
                          prev.map((item, i) => (i === qIdx ? { ...item, points: val } : item))
                        );
                      }}
                      className="w-16 rounded-xl border border-gray-200 bg-[#F8FAFC] px-2 py-1 text-xs font-mono font-bold text-[#0A0E1A] text-center focus:outline-none focus:border-[#E5322D]"
                    />
                  </div>
                  {quizQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIdx)}
                      className="text-[#E5322D] hover:bg-[#FEF2F2] p-1.5 rounded-lg border border-[#FECACA] transition"
                      title="Delete Question"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={3}
                placeholder="Write the question prompt here..."
                value={q.text}
                onChange={(e) => handleQuestionTextChange(qIdx, e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs text-[#0A0E1A] focus:border-[#E5322D] focus:bg-white focus:outline-none leading-relaxed"
              />

              <div className="space-y-2.5">
                <span className="text-[10px] font-bold uppercase text-[#5A6478] block">
                  Options (Radio marks the correct answer):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {q.options.map((opt, optIdx) => (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                        opt.isCorrect
                          ? "border-[#059669] bg-[#ECFDF5]"
                          : "border-gray-200 bg-[#F8FAFC]"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`correct-opt-${qIdx}`}
                        checked={Boolean(opt.isCorrect)}
                        onChange={() => handleMarkCorrectOption(qIdx, optIdx)}
                        className="accent-[#059669] h-4 w-4 cursor-pointer"
                      />
                      <input
                        type="text"
                        placeholder={`Option ${optIdx + 1}`}
                        value={opt.text}
                        onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                        className="w-full bg-transparent text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FULL-PAGE QUIZZES LIST & CONTROLS
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A] flex items-center gap-2.5">
            <HelpCircle size={22} className="text-[#E5322D]" /> Assessment Quizzes Architect
          </h2>
          <p className="text-xs text-[#5A6478] mt-0.5">
            Author and schedule multiple-choice assessments, live question banks, and passing thresholds.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenStudio()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#D32F2F] transition"
        >
          <Plus size={16} /> Build Quiz Studio
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#5A6478]">Total Quizzes</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#0A0E1A]">{quizzes.length}</div>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#065F46]">Live Now</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#065F46]">{liveCount}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-800">Upcoming Scheduled</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-amber-900">{upcomingCount}</div>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#5A6478]">Completed</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#0A0E1A]">{completedCount}</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-3 text-[#5A6478]" />
          <input
            type="text"
            placeholder="Search quizzes by title or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] pl-10 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: "ALL", label: "All Status" },
            { id: "LIVE", label: `Live (${liveCount})` },
            { id: "UPCOMING", label: `Upcoming (${upcomingCount})` },
            { id: "COMPLETED", label: `Completed (${completedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition whitespace-nowrap border ${
                statusFilter === tab.id
                  ? "bg-[#E5322D] border-[#E5322D] text-white"
                  : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quizzes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredQuizzes.length === 0 ? (
          <div className="col-span-full py-16 text-center text-xs rounded-2xl border border-gray-200 bg-white text-[#5A6478]">
            <HelpCircle size={32} className="mx-auto mb-2 text-gray-400" />
            No assessment quizzes match the selected filters.
          </div>
        ) : (
          filteredQuizzes.map((quiz) => {
            const status = getStatus(quiz);
            const isLive = status === "LIVE";
            const isCompleted = status === "COMPLETED";

            return (
              <div
                key={quiz.id}
                className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 transition shadow-xs hover:-translate-y-0.5 hover:border-[#E5322D]/50 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between mb-3 gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg border text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]">
                        #{quiz.id}
                      </span>
                      {isLive && (
                        <span className="flex items-center gap-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#059669] animate-pulse" />
                          LIVE NOW
                        </span>
                      )}
                      {status === "UPCOMING" && (
                        <span className="flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          <Clock size={10} /> UPCOMING
                        </span>
                      )}
                      {isCompleted && (
                        <span className="flex items-center gap-1 rounded-full bg-gray-100 border border-gray-200 text-[#5A6478] px-2.5 py-0.5 text-[10px] font-bold uppercase">
                          <History size={10} /> COMPLETED
                        </span>
                      )}
                    </div>

                    <span className="rounded-full px-2.5 py-0.5 text-[10px] font-mono border bg-[#F8FAFC] border-gray-200 text-[#5A6478]">
                      {quiz.durationMinutes || 20} MINS • Pass: {quiz.passingScore || 60}%
                    </span>
                  </div>

                  <h3 className="font-heading text-base font-extrabold text-[#0A0E1A] group-hover:text-[#E5322D] transition mb-1.5">
                    <Link to={`/quizzes/${quiz.id}`}>{quiz.title}</Link>
                  </h3>

                  <p className="text-xs line-clamp-2 leading-relaxed mb-4 text-[#5A6478]">
                    {quiz.description || "No description provided."}
                  </p>

                  <div className="border-t border-gray-100 pt-3 grid grid-cols-2 gap-2 text-[10px] text-[#5A6478]">
                    <div>
                      <span className="font-bold block text-[#0A0E1A]">Questions:</span>
                      {Array.isArray(quiz.questions) ? quiz.questions.length : "0"} items
                    </div>
                    <div>
                      <span className="font-bold block text-[#0A0E1A]">
                        {isCompleted ? "Ended At:" : "End Date:"}
                      </span>
                      {quiz.endTime ? new Date(quiz.endTime).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : "TBD"}
                    </div>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenStudio(quiz)}
                    className="flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition"
                  >
                    <Edit3 size={12} /> Edit Studio
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isLive && (
                      <button
                        type="button"
                        onClick={() => handleExtendDuration(quiz, 60)}
                        disabled={actionLoadingId === `ext-${quiz.id}`}
                        className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-bold text-[#065F46] hover:bg-emerald-100 transition"
                      >
                        +60m
                      </button>
                    )}

                    {!isLive && (
                      <button
                        type="button"
                        onClick={() => handleMakeLive(quiz, 60)}
                        disabled={actionLoadingId === `live-${quiz.id}`}
                        className="flex items-center gap-1 rounded-xl bg-[#059669] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#047857] shadow-xs transition"
                      >
                        <Zap size={12} /> Make Live
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteQuiz(quiz.id, quiz.title)}
                      disabled={actionLoadingId === `del-${quiz.id}`}
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-1.5 text-[#E5322D] hover:bg-[#FEE2E2] transition"
                      title="Delete Quiz"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ENTERPRISE CONFIRM DELETE MODAL */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteQuiz}
        title="Permanently Remove Assessment Quiz?"
        itemType="Quiz"
        itemId={deleteTarget?.id}
        itemName={deleteTarget?.title}
        loading={Boolean(actionLoadingId)}
        warningMessage="This will permanently delete all questions, passing criteria, and student attempt history for this quiz."
      />
    </div>
  );
}
