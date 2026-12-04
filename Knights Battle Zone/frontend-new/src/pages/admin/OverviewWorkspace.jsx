import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Trophy,
  Code2,
  HelpCircle,
  Briefcase,
  LifeBuoy,
  ShieldAlert,
  Users,
  Plus,
  ArrowRight,
  Server,
  Zap,
  RefreshCw,
} from "lucide-react";
import API from "../../services/api";

const isLiveWindow = (item, nowMs) => {
  const start = item.startTime ? new Date(item.startTime).getTime() : null;
  const end = item.endTime ? new Date(item.endTime).getTime() : null;
  return start !== null && end !== null && nowMs >= start && nowMs <= end;
};

export default function OverviewWorkspace({
  contests = [],
  problems = [],
  quizzes = [],
  jobs = [],
  supportQueue = [],
  flaggedSubmissions = [],
  reviewFlags = [],
  usersList = [],
  setActiveTab = () => {},
  onOpenContestStudio = () => {},
  onOpenProblemStudio = () => {},
  onOpenQuizStudio = () => {},
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [healthState, setHealthState] = useState({
    loading: true,
    overall: "CHECKING",
    components: {},
    error: false,
  });

  const loadHealthDetails = useCallback(async () => {
    try {
      const res = await API.get("/health/details");
      return {
        loading: false,
        overall: res.data?.status || "UP",
        components: res.data?.components || { api: "UP" },
        error: false,
      };
    } catch {
      try {
        const res = await API.get("/health");
        return {
          loading: false,
          overall: res.data?.status || "UP",
          components: { api: res.data?.status || "UP" },
          error: false,
        };
      } catch {
        return {
          loading: false,
          overall: "UNREACHABLE",
          components: { api: "DOWN" },
          error: true,
        };
      }
    }
  }, []);

  const checkHealth = useCallback(async () => {
    setHealthState((prev) => ({ ...prev, loading: true, error: false }));
    const next = await loadHealthDetails();
    setHealthState(next);
  }, [loadHealthDetails]);

  useEffect(() => {
    let active = true;
    loadHealthDetails().then((next) => {
      if (active) setHealthState(next);
    });
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [loadHealthDetails]);

  const liveContestsCount = useMemo(
    () => contests.filter((c) => isLiveWindow(c, nowMs)).length,
    [contests, nowMs]
  );

  const liveQuizzesCount = useMemo(
    () => quizzes.filter((q) => isLiveWindow(q, nowMs)).length,
    [quizzes, nowMs]
  );

  const kpis = [
    {
      label: "Active Live Contests",
      value: liveContestsCount,
      sub: `${contests.length} total tournaments`,
      icon: Trophy,
      tab: "contests",
      color: "text-amber-600 bg-amber-50 border-amber-200",
    },
    {
      label: "Problem Bank",
      value: problems.length,
      sub: "Across Easy, Medium & Hard",
      icon: Code2,
      tab: "problems",
      color: "text-indigo-600 bg-indigo-50 border-indigo-200",
    },
    {
      label: "Live Quizzes",
      value: liveQuizzesCount,
      sub: `${quizzes.length} assessment sets`,
      icon: HelpCircle,
      tab: "quizzes",
      color: "text-[#059669] bg-[#ECFDF5] border-[#A7F3D0]",
    },
    {
      label: "Live Support Queue",
      value: supportQueue.length,
      sub: "Incoming user tickets",
      icon: LifeBuoy,
      tab: "support",
      color: "text-teal-600 bg-teal-50 border-teal-200",
    },
    {
      label: "Career Placement Drives",
      value: jobs.length,
      sub: "Active campus job postings",
      icon: Briefcase,
      tab: "jobs",
      color: "text-blue-600 bg-blue-50 border-blue-200",
    },
    {
      label: "Integrity Flags",
      value: flaggedSubmissions.length + reviewFlags.length,
      sub: "Requires moderator review",
      icon: ShieldAlert,
      tab: "integrity",
      color: "text-[#E5322D] bg-[#FEF2F2] border-[#FECACA]",
    },
    {
      label: "Registered Knights",
      value: usersList.length,
      sub: "Campus coders & engineers",
      icon: Users,
      tab: "users",
      color: "text-purple-600 bg-purple-50 border-purple-200",
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Cards Grid */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#5A6478]">
            Enterprise Platform Telemetry
          </h2>
          <span className="text-xs text-[#5A6478]">Real-time synchronized across all services</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <div
                key={idx}
                onClick={() => setActiveTab(kpi.tab)}
                className="group rounded-2xl border border-gray-200 bg-white p-5 cursor-pointer transition hover:-translate-y-0.5 hover:border-[#E5322D]/50 hover:shadow-md shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${kpi.color}`}>
                      <Icon size={20} />
                    </div>
                    <span className="text-[10px] font-bold uppercase flex items-center gap-1 text-[#5A6478] group-hover:text-[#E5322D] transition">
                      Manage <ArrowRight size={10} />
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold font-mono text-[#0A0E1A]">{kpi.value}</div>
                  <div className="text-xs font-bold mt-1 text-[#0A0E1A]">{kpi.label}</div>
                </div>
                <div className="text-[11px] mt-3 border-t border-gray-100 pt-2 text-[#5A6478]">
                  {kpi.sub}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Launch Studios Row */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-xs space-y-4">
        <h3 className="font-heading text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 text-[#0A0E1A]">
          <Zap size={16} className="text-[#E5322D]" /> Quick Studio Authoring Launchers
        </h3>
        <p className="text-xs max-w-xl text-[#5A6478]">
          Directly jump into full-page authoring studios to create new tournaments, code challenges, or assessment quizzes without navigating menus.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenContestStudio}
            className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-left transition group hover:border-[#E5322D] hover:bg-[#FEF2F2]/50"
          >
            <div>
              <div className="font-bold text-xs text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                Tournament Studio
              </div>
              <div className="text-[10px] mt-0.5 text-[#5A6478]">Author &amp; schedule live tournament</div>
            </div>
            <Plus size={16} className="text-[#E5322D]" />
          </button>

          <button
            type="button"
            onClick={onOpenProblemStudio}
            className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-left transition group hover:border-[#E5322D] hover:bg-[#FEF2F2]/50"
          >
            <div>
              <div className="font-bold text-xs text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                Problem Bank Studio
              </div>
              <div className="text-[10px] mt-0.5 text-[#5A6478]">Author challenge with test cases</div>
            </div>
            <Plus size={16} className="text-[#E5322D]" />
          </button>

          <button
            type="button"
            onClick={onOpenQuizStudio}
            className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-left transition group hover:border-[#E5322D] hover:bg-[#FEF2F2]/50"
          >
            <div>
              <div className="font-bold text-xs text-[#0A0E1A] group-hover:text-[#E5322D] transition">
                Quiz Architect Studio
              </div>
              <div className="text-[10px] mt-0.5 text-[#5A6478]">Build MCQ assessment &amp; timer</div>
            </div>
            <Plus size={16} className="text-[#E5322D]" />
          </button>
        </div>
      </div>

      {/* Microservice Architecture Status */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-heading text-xs font-extrabold uppercase tracking-wider flex items-center gap-2 text-[#0A0E1A]">
            <Server size={14} className={healthState.overall === "UP" ? "text-[#059669]" : "text-amber-600"} />
            Platform Infrastructure Health
            <span className="text-[10px] font-mono text-[#5A6478]">({healthState.overall})</span>
          </h3>
          <button
            type="button"
            onClick={checkHealth}
            disabled={healthState.loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#5A6478] hover:text-[#0A0E1A] disabled:opacity-50"
          >
            <RefreshCw size={12} className={healthState.loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            {
              service: "Spring Backend API",
              detail: "Core REST & Auth Service",
              status: healthState.components.api || (healthState.loading ? "CHECKING" : "UNKNOWN"),
            },
            {
              service: "Primary Database",
              detail: "JDBC DataSource Indicator",
              status:
                healthState.components.databaseHealthIndicator ||
                healthState.components.db ||
                (healthState.loading ? "CHECKING" : "UNKNOWN"),
            },
            {
              service: "Redis Cache & Rate Limiter",
              detail: "Redis Ping Indicator",
              status:
                healthState.components.redisHealthIndicator ||
                healthState.components.redis ||
                (healthState.loading ? "CHECKING" : "UNKNOWN"),
            },
            {
              service: "Code Judge Executor",
              detail: "Remote Judge Health Probe",
              status:
                healthState.components.judgeServiceHealthIndicator ||
                (healthState.loading ? "CHECKING" : "UNKNOWN"),
            },
          ].map((srv, idx) => {
            const up = srv.status === "UP" || srv.status === "HEALTHY";
            const down = srv.status === "DOWN" || srv.status === "UNREACHABLE";
            return (
              <div key={idx} className="rounded-xl border border-gray-200 bg-[#F8FAFC] p-3 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0A0E1A] text-xs">{srv.service}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      up
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : down
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-gray-100 text-gray-600 border border-gray-200"
                    }`}
                  >
                    {srv.status}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[#5A6478]">{srv.detail}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
