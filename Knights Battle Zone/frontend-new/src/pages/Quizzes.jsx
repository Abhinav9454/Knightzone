import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock,
  Award,
  Search,
  Sparkles,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  RotateCcw,
  Zap,
} from "lucide-react";
import { quizzesApi, adminApi } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { TrophyIllustration } from "../components/svg";

export default function Quizzes() {
  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [quizNotice, setQuizNotice] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      try {
        const quizData = await quizzesApi.getAll(0, 50);
        const remoteList = Array.isArray(quizData)
          ? quizData
          : quizData?.content || [];
        setQuizzes(remoteList);
      } catch {
        setQuizzes([]);
      }

      if (isAuthenticated) {
        try {
          const myAttempts = await quizzesApi.getMyAttempts();
          setAttempts(Array.isArray(myAttempts) ? myAttempts : []);
        } catch {
          setAttempts([]);
        }
      } else {
        setAttempts([]);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 0);
    const clock = setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      clearTimeout(t);
      clearInterval(clock);
    };
  }, [loadData]);

  const categories = [
    "ALL",
    "Data Structures",
    "Algorithms",
    "Systems & C++",
    "System Design",
    "Java & Backend",
  ];

  const filteredQuizzes = quizzes.filter((q) => {
    const titleMatch =
      q.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.description?.toLowerCase().includes(searchQuery.toLowerCase());
    if (!titleMatch) return false;
    if (selectedCategory !== "ALL") {
      if ((q.category || "").toLowerCase() !== selectedCategory.toLowerCase()) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] pb-16">
      {/* Header */}
      <div className="border-b border-[#E5E7EB] bg-white py-8 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-purple-200 bg-purple-50 text-[#8E44AD]">
                <BrainCircuit size={22} />
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-3 py-0.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D]">
                  Skill Verification &amp; Assessments
                </span>
                <h1 className="font-heading mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0A0E1A]">
                  Coding &amp; Concepts Quizzes
                </h1>
                <p className="mt-1 text-sm text-[#5A6478] max-w-xl">
                  Sharpen core engineering fundamentals, algorithms, system design, C++, and Java under timed test conditions.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-[#8E44AD]">
                <BookOpen size={20} />
              </div>
              <div>
                <p className="font-heading text-2xl font-extrabold text-[#0A0E1A]">{quizzes.length}</p>
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  Assessments
                </p>
              </div>

              {attempts.length > 0 && (
                <div className="border-l border-[#E5E7EB] pl-4 ml-2">
                  <p className="font-heading text-2xl font-extrabold text-[#059669]">
                    {attempts.length}
                  </p>
                  <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                    Completed
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "all"
                    ? "bg-[#E5322D] text-white shadow-2xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                All Assessments ({quizzes.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("attempts")}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === "attempts"
                    ? "bg-[#E5322D] text-white shadow-2xs"
                    : "text-[#5A6478] hover:text-[#0A0E1A]"
                }`}
              >
                My Attempts ({attempts.length})
              </button>
            </div>

            {activeTab === "all" && (
              <div className="relative w-full sm:w-80">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  placeholder="Search by topic, concept, or keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-full border border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E5322D] focus:bg-white"
                />
              </div>
            )}
          </div>

          {activeTab === "all" && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono font-bold text-[#5A6478] uppercase tracking-wider mr-1">
                Domain:
              </span>
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? "bg-[#E5322D] text-white"
                      : "bg-[#F8FAFC] border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {cat === "ALL" ? "All Domains" : cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-8 mt-8">
        {quizNotice && (
          <div
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
              quizNotice.type === "success"
                ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            <span>{quizNotice.text}</span>
            <button
              type="button"
              onClick={() => setQuizNotice(null)}
              className="font-bold hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#E5322D] border-t-transparent" />
            <p className="text-xs font-semibold text-[#5A6478]">
              Loading verified engineering quizzes...
            </p>
          </div>
        ) : activeTab === "all" ? (
          filteredQuizzes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
              <BrainCircuit className="mx-auto h-10 w-10 text-[#94A3B8] mb-3" />
              <h3 className="font-heading text-base font-bold text-[#0A0E1A]">No Quizzes Found</h3>
              <p className="text-xs text-[#5A6478] mt-1">
                Try adjusting your search criteria or domain filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredQuizzes.map((quiz) => {
                const questionCount = quiz.questions?.length || (quiz.category ? 6 : 10);
                const isHard = quiz.difficulty === "HARD";

                return (
                  <div
                    key={quiz.id}
                    className="group flex flex-col justify-between rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#E5322D]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#0A0E1A] bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 py-0.5 rounded-full">
                            <Clock size={12} className="text-[#E5322D]" />
                            {quiz.durationMinutes || 15} Mins
                          </span>

                          {quiz.endTime && new Date(quiz.endTime).getTime() < nowMs ? (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F4F5F8] text-[#5A6478] border border-[#E5E7EB]">
                              COMPLETED
                            </span>
                          ) : quiz.startTime &&
                            quiz.endTime &&
                            new Date(quiz.startTime).getTime() <= nowMs &&
                            new Date(quiz.endTime).getTime() >= nowMs ? (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                              LIVE
                            </span>
                          ) : null}
                        </div>

                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                            isHard
                              ? "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
                              : "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                          }`}
                        >
                          {quiz.difficulty || "MEDIUM"}
                        </span>
                      </div>

                      {quiz.category && (
                        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#8E44AD] mb-1">
                          {quiz.category}
                        </p>
                      )}

                      <h3 className="font-heading text-lg font-bold text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                        {quiz.title}
                      </h3>

                      <p className="mt-2 text-xs text-[#5A6478] line-clamp-2 leading-relaxed">
                        {quiz.description ||
                          "Test your conceptual mastery and algorithmic speed under timed conditions."}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs text-[#5A6478] font-mono font-semibold">
                        <Sparkles size={14} className="text-[#D97706]" />
                        <span>{questionCount} MCQs</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isAuthenticated) {
                            navigate("/login", { state: { from: `/quizzes/${quiz.id}` } });
                          } else {
                            navigate(`/quizzes/${quiz.id}`);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D32F2F] shadow-2xs"
                      >
                        Start Quiz
                        <ArrowRight size={14} />
                      </button>
                    </div>

                    {isAdmin && quiz.endTime && new Date(quiz.endTime).getTime() < nowMs && (
                      <div className="flex items-center justify-between gap-1.5 mt-3 pt-2.5 border-t border-[#E5E7EB]">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706] flex items-center gap-1">
                          <Zap size={11} /> Admin Revive:
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const now = new Date();
                                await adminApi.updateQuiz(quiz.id, {
                                  title: quiz.title,
                                  description: quiz.description || "",
                                  startTime: new Date(now.getTime() - 60000).toISOString(),
                                  endTime: new Date(now.getTime() + 3600000).toISOString(),
                                  durationMinutes: 60,
                                });
                                setQuizNotice({ type: "success", text: "Quiz is now LIVE for 1 hour!" });
                                loadData();
                              } catch (e) {
                                setQuizNotice({ type: "error", text: "Failed to revive quiz: " + (e.response?.data?.message || e.message) });
                              }
                            }}
                            className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold text-[#E5322D] hover:bg-[#FEE2E2]"
                          >
                            +1h
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const now = new Date();
                                await adminApi.updateQuiz(quiz.id, {
                                  title: quiz.title,
                                  description: quiz.description || "",
                                  startTime: new Date(now.getTime() - 60000).toISOString(),
                                  endTime: new Date(now.getTime() + 7200000).toISOString(),
                                  durationMinutes: 120,
                                });
                                setQuizNotice({ type: "success", text: "Quiz is now LIVE for 2 hours!" });
                                loadData();
                              } catch (e) {
                                setQuizNotice({ type: "error", text: "Failed to revive quiz: " + (e.response?.data?.message || e.message) });
                              }
                            }}
                            className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold text-[#E5322D] hover:bg-[#FEE2E2]"
                          >
                            +2h
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : attempts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
            <TrophyIllustration className="mx-auto h-16 w-16 mb-3" />
            <h3 className="font-heading text-base font-bold text-[#0A0E1A]">
              No Attempts Recorded Yet
            </h3>
            <p className="text-xs text-[#5A6478] mt-1 mb-4">
              Take an assessment to earn Knight mastery badges and prove your core engineering skills.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E5322D] rounded-xl hover:bg-[#D32F2F] transition"
            >
              Browse Assessments
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {attempts.map((att) => {
              const quiz = quizzes.find((q) => q.id === att.quizId);
              const score = att.score ?? 0;
              const totalPoints = att.totalPoints || 60;
              const percent = Math.round((score / totalPoints) * 100);
              const isGrandmaster = percent >= 80;
              const isKnight = percent >= 60;

              return (
                <div
                  key={att.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-purple-200 bg-purple-50 text-[#8E44AD]">
                      <Award size={20} />
                    </div>
                    <div>
                      <h4 className="font-heading text-sm font-bold text-[#0A0E1A]">
                        {att.quizTitle || quiz?.title || `Assessment #${att.quizId}`}
                      </h4>
                      <p className="text-xs font-mono text-[#5A6478] mt-0.5">
                        Submitted on {att.submittedAt ? new Date(att.submittedAt).toLocaleDateString() : "Recently"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-[#0A0E1A]">
                        {score} / {totalPoints}{" "}
                        <span className="text-xs text-[#5A6478]">({percent}%)</span>
                      </p>
                      <span
                        className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          isGrandmaster
                            ? "bg-purple-50 text-[#7E22CE] border-purple-200"
                            : isKnight
                            ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                            : "bg-amber-50 text-[#B45309] border-amber-200"
                        }`}
                      >
                        {isGrandmaster ? "Grandmaster" : isKnight ? "Knight Tier" : "Apprentice"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!isAuthenticated) {
                          navigate("/login", { state: { from: `/quizzes/${att.quizId}` } });
                        } else {
                          navigate(`/quizzes/${att.quizId}`);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0A0E1A] hover:border-[#E5322D] hover:text-[#E5322D] transition"
                    >
                      <RotateCcw size={12} />
                      Retake
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
