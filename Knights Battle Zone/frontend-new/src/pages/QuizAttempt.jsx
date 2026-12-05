import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Send,
  HelpCircle,
  Trophy,
  RotateCcw,
  ShieldCheck,
  Check,
  XCircle,
  Zap,
} from "lucide-react";
import { quizzesApi } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function QuizAttempt() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Anti-Cheat Proctoring state
  const [proctoringStarted, setProctoringStarted] = useState(false);
  const [strikes, setStrikes] = useState(0); // 0 to 4
  const [isDisqualified, setIsDisqualified] = useState(false);
  const [disqualifiedReason, setDisqualifiedReason] = useState("");
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [fullscreenError, setFullscreenError] = useState("");
  const lastViolationTimeRef = useRef(0);

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: selectedOptionId }
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [result, setResult] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const timerRef = useRef(null);
  const strikesRef = useRef(0);
  const timeLeftRef = useRef(0);
  const submitQuizRef = useRef(null);

  const exitFullscreenSafely = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  const handleDisqualify = useCallback((reason) => {
    setIsDisqualified(true);
    setDisqualifiedReason(reason);
    if (timerRef.current) clearInterval(timerRef.current);
    exitFullscreenSafely();

    // Record disqualified attempt to localStorage
    try {
      const stored = JSON.parse(localStorage.getItem("kbz_quiz_attempts") || "[]");
      const record = {
        id: Date.now(),
        quizId: quiz?.id,
        quizTitle: quiz?.title || "Live Assessment",
        score: 0,
        totalPoints: (quiz?.questions?.length || 5) * 10,
        submittedAt: new Date().toISOString(),
        disqualified: true,
        reason,
      };
      localStorage.setItem("kbz_quiz_attempts", JSON.stringify([record, ...stored]));
    } catch (e) {
      console.warn("Error saving disqualified attempt:", e);
    }

    if (isAuthenticated && quiz?.id) {
      quizzesApi
        .submitAttempt({
          quizId: Number(quiz.id),
          answers: (quiz.questions || []).map((q) => ({
            questionId: q.id,
            selectedOption: null,
          })),
        })
        .catch(() => null);
    }
  }, [exitFullscreenSafely, quiz, isAuthenticated]);

  const initializeQuizState = useCallback((quizObj) => {
    setQuiz(quizObj);
    const durationSecs = (quizObj.durationMinutes || 15) * 60;
    timeLeftRef.current = durationSecs;
    setTimeLeft(durationSecs);
    strikesRef.current = 0;
    setStrikes(0);
  }, []);

  const loadQuiz = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      try {
        const data = await quizzesApi.getById(id);
        if (data && data.questions && data.questions.length > 0) {
          initializeQuizState(data);
          return;
        }
        setError("Requested assessment was not found or has no questions.");
      } catch (backendErr) {
        console.warn("Backend quiz fetch failed:", backendErr);
        setError(backendErr?.response?.data?.message || "Unable to load requested assessment from backend.");
      }
    } finally {
      setLoading(false);
    }
  }, [id, initializeQuizState]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/quizzes/${id}` } });
      return;
    }
    const t = setTimeout(() => {
      loadQuiz();
    }, 0);
    return () => {
      clearTimeout(t);
      if (timerRef.current) clearInterval(timerRef.current);
      exitFullscreenSafely();
    };
  }, [id, isAuthenticated, navigate, loadQuiz, exitFullscreenSafely]);

  // Anti-cheat event listeners active when proctoring has started
  useEffect(() => {
    if (!proctoringStarted || result || isDisqualified || isSubmitting) return;

    const handleSecurityViolation = (reason) => {
      const now = Date.now();
      // Throttle violations to avoid multi-triggering from single tab switch
      if (now - lastViolationTimeRef.current < 1500) return;
      lastViolationTimeRef.current = now;

      const nextStrikes = strikesRef.current + 1;
      strikesRef.current = nextStrikes;
      setStrikes(nextStrikes);

      if (nextStrikes > 3) {
        handleDisqualify("Disqualified: You exited fullscreen or switched tabs more than 3 times.");
      } else {
        setWarningMessage(reason);
        setShowWarningModal(true);
      }
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleSecurityViolation("Exited fullscreen mode.");
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleSecurityViolation("Switched browser tab or minimized window.");
      }
    };

    const onWindowBlur = () => {
      handleSecurityViolation("Switched away from assessment window.");
    };

    const onKeyDown = (e) => {
      // Block F12
      if (e.key === "F12" || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
      // Block Ctrl+Shift+I / J / C (DevTools)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ["I", "i", "J", "j", "C", "c"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
      // Block Ctrl+U (View Source)
      if ((e.ctrlKey || e.metaKey) && (e.key === "u" || e.key === "U")) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
      return false;
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("contextmenu", onContextMenu);

    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, [proctoringStarted, result, isDisqualified, isSubmitting, handleDisqualify]);

  const startProctoredQuiz = async () => {
    setFullscreenError("");
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      } else if (elem.webkitRequestFullscreen) {
        await elem.webkitRequestFullscreen();
      } else if (elem.msRequestFullscreen) {
        await elem.msRequestFullscreen();
      }
      setProctoringStarted(true);
      startCountdownTimer();
    } catch (err) {
      console.warn("Fullscreen request error:", err);
      setFullscreenError("Fullscreen permission was blocked or denied. Please grant fullscreen access to enter the assessment.");
    }
  };

  const resumeFullscreenFromWarning = async () => {
    setShowWarningModal(false);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // proceed anyway
    }
  };

  const startCountdownTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      timeLeftRef.current = Math.max(0, timeLeftRef.current - 1);
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        clearInterval(timerRef.current);
        submitQuizRef.current?.();
      }
    }, 1000);
  };

  const handleSelectOption = (questionId, optionId) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));
  };

  const submitQuiz = async () => {
    if (isSubmitting || !quiz) return;
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/quizzes/${id}` } });
      return;
    }
    try {
      setIsSubmitting(true);
      setSubmitError(null);
      if (timerRef.current) clearInterval(timerRef.current);

      const questions = quiz.questions || [];
      const answersPayload = questions.map((q) => ({
        questionId: q.id,
        selectedOption: answers[q.id] || null,
      }));

      const res = await quizzesApi.submitAttempt({
        quizId: Number(quiz.id),
        answers: answersPayload,
      });

      const gradedByQuestionId = new Map(
        (res?.answers || []).map((a) => [Number(a.questionId), a])
      );

      let totalMaxPoints = 0;
      const reviewDetails = questions.map((q) => {
        const userChoice = answers[q.id];
        const graded = gradedByQuestionId.get(Number(q.id));
        const correctId =
          graded?.correctOptionId ??
          q.correctOptionId ??
          q.options?.find((o) => o.isCorrect)?.id;
        const qPoints = q.points || 10;
        totalMaxPoints += qPoints;

        const isCorrect =
          graded?.isCorrect !== undefined && graded?.isCorrect !== null
            ? Boolean(graded.isCorrect)
            : correctId !== undefined && userChoice === correctId;

        return {
          questionId: q.id,
          questionText: q.text,
          userChoice,
          correctOptionId: correctId,
          isCorrect,
          explanation: q.explanation || "Correct option identified based on core CS principles.",
          options: q.options,
        };
      });

      const submissionResult = {
        quizId: Number(quiz.id),
        quizTitle: quiz.title,
        score: res?.score ?? 0,
        totalPoints: res?.totalPoints ?? totalMaxPoints,
        submittedAt: res?.submittedAt || new Date().toISOString(),
        reviewDetails,
      };

      exitFullscreenSafely();
      setResult(submissionResult);
      setShowConfirmModal(false);
    } catch (apiErr) {
      setSubmitError(
        apiErr?.response?.data?.message || "Failed to submit quiz attempt. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    submitQuizRef.current = submitQuiz;
  });

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#E5322D] border-t-transparent" />
        <p className="text-sm font-semibold text-[#5A6478]">
          Loading assessment environment...
        </p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-11 w-11 text-[#D97706] mb-3" />
          <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">
            Assessment Not Available
          </h3>
          <p className="text-xs text-[#5A6478] mt-2 mb-6">
            {error || "The requested assessment could not be loaded."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/quizzes")}
            className="w-full rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
          >
            Back to All Quizzes
          </button>
        </div>
      </div>
    );
  }

  // DISQUALIFIED SCREEN
  if (isDisqualified) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#FECACA] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D] mb-4">
            <XCircle size={36} />
          </div>
          <span className="inline-block rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#B91C1C] mb-2">
            Disqualified by Anti-Cheat Guard
          </span>
          <h2 className="font-heading text-2xl font-extrabold text-[#0A0E1A]">Assessment Terminated</h2>
          <p className="text-xs text-[#B91C1C] mt-2 mb-4 leading-relaxed font-medium">
            {disqualifiedReason || "You exceeded the maximum allowed limit of 3 tab-switches or fullscreen exits."}
          </p>

          <div className="my-5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] p-4 text-xs space-y-2 text-[#5A6478] text-left">
            <div className="flex justify-between">
              <span>Assessment:</span>
              <strong className="text-[#0A0E1A]">{quiz.title}</strong>
            </div>
            <div className="flex justify-between">
              <span>Security Violations:</span>
              <strong className="text-[#E5322D] font-mono">{strikes} / 3 allowed</strong>
            </div>
            <div className="flex justify-between">
              <span>Questions Answered:</span>
              <strong className="text-[#0A0E1A]">{Object.keys(answers).length} / {quiz.questions?.length || 0}</strong>
            </div>
            <div className="flex justify-between">
              <span>Final Score:</span>
              <strong className="text-[#E5322D] font-mono">0 Points (Disqualified)</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/quizzes")}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] text-white px-5 py-3 text-xs font-semibold hover:bg-[#D32F2F] transition"
          >
            <ArrowLeft size={14} />
            Return to Quizzes
          </button>
        </div>
      </div>
    );
  }

  // FULLSCREEN PROCTORING GATE
  if (!proctoringStarted && !result) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669] mb-4">
            <ShieldCheck size={34} />
          </div>
          <span className="inline-block rounded-full bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-wider text-[#E5322D] mb-2">
            Knight Anti-Cheat Proctoring Protocol
          </span>
          <h2 className="font-heading text-2xl font-extrabold text-[#0A0E1A]">{quiz.title}</h2>
          <p className="text-xs text-[#5A6478] mt-2 mb-6 leading-relaxed">
            This live assessment requires mandatory full-screen proctoring and active tab-switch monitoring.
          </p>

          <div className="space-y-3 text-left bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-4 mb-6 text-xs text-[#0A0E1A]">
            <div className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669] font-bold text-[10px]">1</span>
              <span><strong>Mandatory Fullscreen:</strong> Stay in fullscreen mode throughout the test.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-50 text-[#D97706] font-bold text-[10px]">2</span>
              <span><strong>Max 3 Violations:</strong> Exiting fullscreen or switching tabs triggers a strike. Exceeding 3 disqualifies your attempt.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#E5322D] font-bold text-[10px]">3</span>
              <span><strong>Shortcuts Locked:</strong> Developer inspect shortcuts and context menu are disabled.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2563EB] font-bold text-[10px]">4</span>
              <span><strong>Instant Review:</strong> Upon finishing, your score and detailed answer key are displayed.</span>
            </div>
          </div>

          {fullscreenError && (
            <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C] font-medium">
              {fullscreenError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate("/quizzes")}
              className="flex-1 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
            >
              Cancel &amp; Go Back
            </button>
            <button
              type="button"
              onClick={startProctoredQuiz}
              className="flex-[2] inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm"
            >
              <Zap size={15} />
              Allow Full Screen &amp; Begin
            </button>
          </div>
        </div>
      </div>
    );
  }

  // RESULT / REVIEW SCREEN
  if (result) {
    const score = result.score ?? 0;
    const totalPoints = result.totalPoints || 60;
    const percentage = Math.round((score / totalPoints) * 100);
    const isGrandmaster = percentage >= 80;
    const isKnight = percentage >= 60;

    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] py-10 px-4 sm:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-2xs text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#E5322D] mb-4">
              <Trophy size={32} />
            </div>

            <span
              className={`inline-block rounded-full border px-4 py-1 text-xs font-bold uppercase tracking-wider mb-2 ${
                isGrandmaster
                  ? "bg-purple-50 text-[#7E22CE] border-purple-200"
                  : isKnight
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                  : "bg-amber-50 text-[#B45309] border-amber-200"
              }`}
            >
              {isGrandmaster ? "Grandmaster Knight" : isKnight ? "Battle Knight Tier" : "Apprentice Tier"}
            </span>

            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#0A0E1A]">
              Assessment Completed!
            </h2>
            <p className="text-xs text-[#5A6478] mt-1">{quiz.title}</p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-6 py-4">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478]">
                  Total Score
                </p>
                <p className="font-heading text-3xl font-extrabold text-[#0A0E1A]">
                  {score}{" "}
                  <span className="text-base font-normal text-[#5A6478]">/ {totalPoints}</span>
                </p>
              </div>

              <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-6 py-4">
                <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#065F46]">
                  Accuracy
                </p>
                <p className="font-heading text-3xl font-extrabold text-[#059669]">{percentage}%</p>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                  setCurrentIdx(0);
                  loadQuiz();
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-5 py-2.5 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
              >
                <RotateCcw size={14} />
                Retake Assessment
              </button>

              <button
                type="button"
                onClick={() => navigate("/quizzes")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
              >
                All Quizzes
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {result.reviewDetails && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">
                  Detailed Answer Key &amp; Explanations
                </h3>
                <span className="text-xs font-mono font-semibold text-[#5A6478]">
                  {result.reviewDetails.filter((r) => r.isCorrect).length} of {result.reviewDetails.length} Correct
                </span>
              </div>

              {result.reviewDetails.map((rev, qIdx) => {
                const isCorrect = rev.isCorrect;

                return (
                  <div
                    key={rev.questionId || qIdx}
                    className={`rounded-2xl border bg-white p-6 shadow-2xs ${
                      isCorrect ? "border-[#A7F3D0]" : "border-[#FECACA]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#0A0E1A] bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 py-0.5 rounded-full">
                        Question {qIdx + 1}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          isCorrect ? "text-[#059669]" : "text-[#E5322D]"
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 size={14} /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle size={14} /> Incorrect
                          </>
                        )}
                      </span>
                    </div>

                    <h4 className="font-heading text-sm sm:text-base font-bold text-[#0A0E1A] leading-relaxed">
                      {rev.questionText}
                    </h4>

                    <div className="mt-4 space-y-2">
                      {(rev.options || []).map((opt) => {
                        const wasChosen = rev.userChoice === opt.id;
                        const isActualCorrect = rev.correctOptionId === opt.id;

                        let style = "border-[#E5E7EB] bg-[#F8FAFC] text-[#5A6478]";
                        if (isActualCorrect) {
                          style = "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] font-semibold";
                        } else if (wasChosen && !isActualCorrect) {
                          style = "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] line-through";
                        }

                        return (
                          <div
                            key={opt.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${style}`}
                          >
                            <span>{opt.text}</span>
                            {isActualCorrect && (
                              <span className="rounded-full bg-white text-[#059669] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold uppercase shrink-0">
                                Correct Answer
                              </span>
                            )}
                            {wasChosen && !isActualCorrect && (
                              <span className="rounded-full bg-white text-[#B91C1C] border border-[#FECACA] px-2 py-0.5 text-[10px] font-bold uppercase shrink-0">
                                Your Choice
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {rev.explanation && (
                      <div className="mt-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] p-3 text-xs text-[#5A6478]">
                        <strong className="text-[#0A0E1A]">Explanation: </strong>
                        {rev.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ACTIVE QUIZ VIEW
  const questions = quiz.questions || [];
  const currentQ = questions[currentIdx];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0A0E1A] pb-16">
      {/* Sticky Top Status Bar */}
      <div className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {confirmLeave ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-semibold">
                <span className="text-[#B91C1C]">Leave &amp; lose answers?</span>
                <button
                  type="button"
                  onClick={() => navigate("/quizzes")}
                  className="rounded-lg bg-[#E5322D] px-2 py-0.5 text-white font-bold hover:bg-[#D32F2F]"
                >
                  Leave
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[#5A6478] hover:text-[#0A0E1A]"
                >
                  Stay
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (answeredCount > 0) {
                    setConfirmLeave(true);
                  } else {
                    navigate("/quizzes");
                  }
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0A0E1A] truncate max-w-[200px] sm:max-w-md">
                {quiz.title}
              </h2>
              <p className="text-[11px] font-mono text-[#5A6478]">
                Question {currentIdx + 1} of {totalQuestions} · {answeredCount} answered
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
                strikes === 0
                  ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
                  : strikes <= 2
                  ? "bg-amber-50 text-[#B45309] border-amber-200"
                  : "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]"
              }`}
            >
              <ShieldCheck size={13} />
              <span>{strikes === 0 ? "GUARD ACTIVE" : `STRIKES: ${strikes}/3`}</span>
            </div>

            <div
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono font-bold border ${
                timeLeft < 120
                  ? "bg-[#FEF2F2] text-[#E5322D] border-[#FECACA]"
                  : "bg-[#F8FAFC] text-[#0A0E1A] border-[#E5E7EB]"
              }`}
            >
              <Clock size={14} className="text-[#E5322D]" />
              <span>{formatTime(timeLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowConfirmModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
            >
              <Send size={13} />
              Submit
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 mt-8">
        {submitError && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
            <span>{submitError}</span>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              className="rounded-lg px-2 py-1 text-[11px] font-bold hover:bg-white/70"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Stepper */}
        <div className="mb-6 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#5A6478] mb-2.5">
            Question Navigation
          </p>
          <div className="flex flex-wrap gap-2">
            {questions.map((q, idx) => {
              const isAnswered = answers[q.id] !== undefined;
              const isCurrent = idx === currentIdx;

              return (
                <button
                  type="button"
                  key={q.id || idx}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 w-9 rounded-xl text-xs font-mono font-bold transition flex items-center justify-center ${
                    isCurrent
                      ? "bg-[#E5322D] text-white shadow-2xs"
                      : isAnswered
                      ? "bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]"
                      : "bg-[#F8FAFC] border border-[#E5E7EB] text-[#5A6478] hover:text-[#0A0E1A]"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Question Card */}
        {currentQ ? (
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-2xs">
            <div className="flex items-center justify-between gap-4 mb-4">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#E5322D] bg-[#FEF2F2] border border-[#FECACA] px-3 py-1 rounded-full">
                Question {currentIdx + 1}
              </span>
              <span className="text-xs font-mono font-semibold text-[#5A6478]">
                {currentQ.points || 10} Point(s)
              </span>
            </div>

            <h3 className="font-heading text-lg sm:text-xl font-bold text-[#0A0E1A] leading-relaxed">
              {currentQ.text}
            </h3>

            <div className="mt-6 space-y-3">
              {(currentQ.options || []).map((opt, optIdx) => {
                const isSelected = answers[currentQ.id] === opt.id;
                const optLetter = String.fromCharCode(65 + optIdx);

                return (
                  <button
                    type="button"
                    key={opt.id || optIdx}
                    onClick={() => handleSelectOption(currentQ.id, opt.id)}
                    className={`w-full text-left flex items-center gap-4 rounded-xl border p-4 transition ${
                      isSelected
                        ? "border-[#E5322D] bg-[#FEF2F2] ring-1 ring-[#E5322D] text-[#0A0E1A]"
                        : "border-[#E5E7EB] bg-[#F8FAFC] text-[#0A0E1A] hover:border-[#CBD5E1] hover:bg-white"
                    }`}
                  >
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono font-bold text-xs transition ${
                        isSelected
                          ? "bg-[#E5322D] text-white"
                          : "bg-white border border-[#E5E7EB] text-[#5A6478]"
                      }`}
                    >
                      {isSelected ? <Check size={15} /> : optLetter}
                    </div>

                    <span className="text-sm font-medium">{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 pt-5 border-t border-[#E5E7EB] flex items-center justify-between">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                className={`inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] px-4 py-2 text-xs font-semibold transition ${
                  currentIdx === 0
                    ? "opacity-40 cursor-not-allowed text-[#94A3B8]"
                    : "bg-white text-[#0A0E1A] hover:bg-[#F8FAFC]"
                }`}
              >
                <ArrowLeft size={14} />
                Previous
              </button>

              {currentIdx < totalQuestions - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((prev) => Math.min(totalQuestions - 1, prev + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
                >
                  Next
                  <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#059669] px-5 py-2 text-xs font-semibold text-white hover:bg-[#047857] transition"
                >
                  Finish &amp; Submit
                  <CheckCircle2 size={14} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-sm text-[#5A6478]">
            No questions available for this assessment.
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center shadow-2xl">
            <HelpCircle className="mx-auto h-11 w-11 text-[#E5322D] mb-3" />
            <h3 className="font-heading text-lg font-bold text-[#0A0E1A]">Submit Assessment?</h3>
            {submitError && (
              <div className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs font-medium text-[#B91C1C]">
                {submitError}
              </div>
            )}
            <p className="text-xs text-[#5A6478] mt-1 mb-4">
              You have answered <strong className="text-[#E5322D]">{answeredCount}</strong> of{" "}
              <strong className="text-[#0A0E1A]">{totalQuestions}</strong> questions.
              {answeredCount < totalQuestions && (
                <span className="block text-[#D97706] font-semibold mt-1">
                  Unanswered questions receive 0 points.
                </span>
              )}
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
              >
                Review Answers
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={submitQuiz}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
              >
                <Check size={14} />
                {isSubmitting ? "Scoring..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warning Modal */}
      {showWarningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0E1A]/45 backdrop-blur-sm p-4">
          <div className="w-full max-w-[min(420px,calc(100vw-2rem))] rounded-2xl border border-amber-300 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-[#D97706] mb-3">
              <AlertTriangle size={28} />
            </div>
            <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold uppercase text-[#B45309] mb-2">
              Security Strike {strikes} of 3
            </span>
            <h3 className="font-heading text-xl font-bold text-[#0A0E1A]">
              Tab Switch / Fullscreen Exit Detected
            </h3>
            <p className="text-xs text-[#5A6478] mt-2 mb-4 leading-relaxed">
              {warningMessage || "You left fullscreen mode or switched away from this assessment window."}
              <strong className="text-[#B91C1C] mt-2 block font-semibold">
                {3 - strikes > 0
                  ? `${3 - strikes} warning(s) remaining before disqualification.`
                  : "FINAL WARNING: Next violation terminates your attempt."}
              </strong>
            </p>

            <button
              type="button"
              onClick={resumeFullscreenFromWarning}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5322D] px-6 py-3 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
            >
              <Zap size={14} />
              Resume Fullscreen &amp; Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
