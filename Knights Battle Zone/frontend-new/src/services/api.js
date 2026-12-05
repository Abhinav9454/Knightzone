import axios, { AxiosError } from "axios";

const API = axios.create({
  baseURL: "/api",
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ============================================================================
// GLOBAL IN-FLIGHT DEDUPLICATION + MAX-3-CALL ERROR RETRY & CIRCUIT GUARD
// 1) Same endpoint+params+payload fires only ONCE while an identical request is in flight.
// 2) On retryable error (network/timeout/408/429/5xx), retries with backoff up to 3 total calls.
// 3) If an endpoint reaches 3 failed calls inside a 15s window, further automatic calls pause
//    during cooldown instead of flooding the backend.
// ============================================================================
const MAX_TOTAL_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [350, 900];
const FAILURE_WINDOW_MS = 15000;
const FAILURE_COOLDOWN_MS = 15000;

const inFlightRequests = new Map();
const endpointFailures = new Map(); // key -> { count, firstAt, blockedUntil }

const stableStringify = (val) => {
  if (val == null) return "";
  if (typeof val === "string") return val;
  if (typeof FormData !== "undefined" && val instanceof FormData) return "__FORM_DATA__";
  try {
    if (Array.isArray(val)) return JSON.stringify(val);
    if (typeof val === "object") {
      const sorted = Object.keys(val)
        .sort()
        .reduce((acc, k) => {
          acc[k] = val[k];
          return acc;
        }, {});
      return JSON.stringify(sorted);
    }
    return String(val);
  } catch {
    return String(val);
  }
};

const getEndpointKey = (config) => {
  const method = String(config.method || "get").toUpperCase();
  const url = String(config.url || "");
  return `${method}:${url}`;
};

const getRequestKey = (config) => {
  const method = String(config.method || "get").toUpperCase();
  const url = String(config.url || "");
  const params = stableStringify(config.params);
  const data = stableStringify(config.data);
  return `${method}:${url}?${params}#${data}`;
};

const isRetryableError = (error, method) => {
  const status = error?.response?.status;
  // Never retry auth expiration (handled by 401 refresh flow) or deterministic 4xx client errors
  if (status && status < 500 && status !== 408 && status !== 429) {
    return false;
  }
  const upper = String(method || "GET").toUpperCase();
  // Safe idempotent methods retry on network, timeout, 408, 429, or 5xx.
  // Non-idempotent POST/PATCH retry only on network/gateway failures before execution (no response or 502/503/504/429).
  if (upper === "GET" || upper === "HEAD" || upper === "OPTIONS" || upper === "PUT" || upper === "DELETE") {
    return true;
  }
  return !status || status === 502 || status === 503 || status === 504 || status === 429;
};

const recordFailure = (endpointKey) => {
  const now = Date.now();
  const existing = endpointFailures.get(endpointKey);
  if (!existing || now - existing.firstAt > FAILURE_WINDOW_MS) {
    endpointFailures.set(endpointKey, { count: 1, firstAt: now, blockedUntil: 0 });
    return 1;
  }
  const nextCount = existing.count + 1;
  const blockedUntil = nextCount >= MAX_TOTAL_ATTEMPTS ? now + FAILURE_COOLDOWN_MS : existing.blockedUntil;
  endpointFailures.set(endpointKey, {
    count: nextCount,
    firstAt: existing.firstAt,
    blockedUntil,
  });
  return nextCount;
};

const clearFailure = (endpointKey) => {
  endpointFailures.delete(endpointKey);
};

const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const defaultAdapter = axios.getAdapter(API.defaults.adapter);

API.defaults.adapter = async (config) => {
  const isMultipart = typeof FormData !== "undefined" && config.data instanceof FormData;
  const bypassGuard = Boolean(config.bypassGuard || config._retry);
  const endpointKey = getEndpointKey(config);
  const requestKey = getRequestKey(config);

  if (!bypassGuard) {
    const failureState = endpointFailures.get(endpointKey);
    if (failureState && failureState.blockedUntil > Date.now()) {
      throw new AxiosError(
        `Request paused after ${MAX_TOTAL_ATTEMPTS} failed attempts. Please wait a moment and try again.`,
        "ERR_API_RETRY_LIMIT_REACHED",
        config
      );
    }
  }

  // Deduplicate simultaneous calls while the same request is still awaiting a reply
  if (!config.skipDedupe && !isMultipart && !config._retry && inFlightRequests.has(requestKey)) {
    const res = await inFlightRequests.get(requestKey);
    return { ...res };
  }

  const executeWithRetry = async () => {
    let lastError;
    const maxAttempts = config.maxAttempts ?? MAX_TOTAL_ATTEMPTS;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const res = await defaultAdapter(config);
        clearFailure(endpointKey);
        return res;
      } catch (err) {
        lastError = err;
        const shouldRetry = attempt < maxAttempts && isRetryableError(err, config.method);
        const upperMethod = String(config.method || "GET").toUpperCase();
        const status = err?.response?.status;
        const isClientValidation = status && status >= 400 && status < 500 && status !== 408 && status !== 429;
        if (upperMethod === "GET" || !isClientValidation) {
          recordFailure(endpointKey);
        }
        if (!shouldRetry) {
          throw err;
        }
        const delay = RETRY_DELAYS_MS[attempt - 1] ?? 1000;
        await sleepMs(delay);
      }
    }
    throw lastError;
  };

  if (config.skipDedupe || isMultipart || config._retry) {
    return executeWithRetry();
  }

  const pendingPromise = executeWithRetry().finally(() => {
    inFlightRequests.delete(requestKey);
  });
  inFlightRequests.set(requestKey, pendingPromise);

  const res = await pendingPromise;
  return { ...res };
};

// Attach Authorization token to requests
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("kbz_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshPromise = null;

const clearStoredAuth = () => {
  localStorage.removeItem("kbz_token");
  localStorage.removeItem("kbz_refresh_token");
  localStorage.removeItem("kbz_user");
  window.dispatchEvent(new CustomEvent("kbz:auth-cleared"));
};

// Response interceptor for handling 401 with silent refresh-token rotation
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response && error.response.status === 401 && originalRequest) {
      const url = originalRequest.url || "";
      const isAuthRequest =
        url.includes("/auth/login") ||
        url.includes("/auth/register") ||
        url.includes("/auth/refresh");

      if (!isAuthRequest && !originalRequest._retry) {
        const refreshToken = localStorage.getItem("kbz_refresh_token");
        if (refreshToken) {
          originalRequest._retry = true;
          try {
            if (!refreshPromise) {
              refreshPromise = axios
                .post("/api/auth/refresh", { refreshToken })
                .finally(() => {
                  refreshPromise = null;
                });
            }
            const refreshRes = await refreshPromise;
            const newToken = refreshRes.data?.token;
            if (newToken) {
              localStorage.setItem("kbz_token", newToken);
              if (refreshRes.data?.refreshToken) {
                localStorage.setItem("kbz_refresh_token", refreshRes.data.refreshToken);
              }
              if (refreshRes.data?.user) {
                localStorage.setItem("kbz_user", JSON.stringify(refreshRes.data.user));
              }
              window.dispatchEvent(
                new CustomEvent("kbz:auth-updated", { detail: refreshRes.data })
              );
              originalRequest.headers = originalRequest.headers || {};
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              return API(originalRequest);
            }
          } catch {
            // Refresh failed; fall through to clear session
          }
        }

        clearStoredAuth();

        const method = (originalRequest.method || "get").toLowerCase();
        const isMutation =
          method === "post" ||
          method === "put" ||
          method === "delete" ||
          method === "patch";
        const currentPath = window.location.pathname;
        const isRestrictedPath =
          currentPath.startsWith("/profile") || currentPath.startsWith("/admin");

        if (
          (isMutation || isRestrictedPath) &&
          currentPath !== "/login" &&
          currentPath !== "/register"
        ) {
          window.location.href = `/login?redirect=${encodeURIComponent(
            currentPath
          )}`;
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: async (credentials) => {
    const response = await API.post("/auth/login", credentials);
    if (response.data?.token) {
      localStorage.setItem("kbz_token", response.data.token);
      if (response.data?.refreshToken) {
        localStorage.setItem("kbz_refresh_token", response.data.refreshToken);
      }
      localStorage.setItem("kbz_user", JSON.stringify(response.data.user || { email: credentials.email }));
    }
    return response.data;
  },

  register: async (userData) => {
    const response = await API.post("/auth/register", userData);
    if (response.data?.token) {
      localStorage.setItem("kbz_token", response.data.token);
      if (response.data?.refreshToken) {
        localStorage.setItem("kbz_refresh_token", response.data.refreshToken);
      }
      localStorage.setItem("kbz_user", JSON.stringify(response.data.user || { email: userData.email, name: userData.name }));
    }
    return response.data;
  },

  logout: () => {
    const refreshToken = localStorage.getItem("kbz_refresh_token");
    if (refreshToken) {
      API.post("/auth/logout", { refreshToken }).catch(() => {});
    }
    localStorage.removeItem("kbz_token");
    localStorage.removeItem("kbz_refresh_token");
    localStorage.removeItem("kbz_user");
  },

  getCurrentUser: () => {
    try {
      const user = localStorage.getItem("kbz_user");
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  },

  getToken: () => localStorage.getItem("kbz_token"),

  forgotPassword: async (email) => {
    const response = await API.post("/auth/forgot-password", { email });
    return response.data;
  },

  resetPassword: async ({ token, newPassword }) => {
    const response = await API.post("/auth/reset-password", { token, newPassword });
    return response.data;
  },

  getMe: async () => {
    const response = await API.get("/auth/me");
    return response.data;
  },

  googleLogin: async (idToken) => {
    const response = await API.post("/auth/google", { idToken });
    if (response.data?.token) {
      localStorage.setItem("kbz_token", response.data.token);
      if (response.data?.refreshToken) {
        localStorage.setItem("kbz_refresh_token", response.data.refreshToken);
      }
      localStorage.setItem("kbz_user", JSON.stringify(response.data.user || {}));
    }
    return response.data;
  },
};

export const problemsApi = {
  getProblemSet: async ({ page = 0, size = 20, q, difficulty } = {}) => {
    const params = { page, size };
    if (q) params.q = q;
    if (difficulty && difficulty !== "All") params.difficulty = difficulty.toUpperCase();
    const response = await API.get("/problems/problem-set", { params });
    return response.data;
  },

  getProblem: async (id) => {
    const response = await API.get(`/problems/problem-set/${id}`);
    return response.data;
  },

  getMeta: async () => {
    const response = await API.get("/problems/problem-set/meta");
    return response.data;
  },
};

export const dashboardApi = {
  getSummary: async () => {
    const response = await API.get("/dashboard/summary");
    return response.data;
  },
};

export const contestsApi = {
  getAll: async (page = 0, size = 20) => {
    const response = await API.get("/contests", { params: { page, size } });
    return response.data;
  },

  getContest: async (id) => {
    const response = await API.get(`/contests/${id}`);
    return response.data;
  },

  registerForContest: async (id) => {
    const response = await API.post(`/contests/${id}/register`);
    return response.data;
  },

  getAccess: async (id) => {
    const response = await API.get(`/contests/${id}/access`);
    return response.data;
  },

  getProblems: async (contestId) => {
    const response = await API.get(`/problems/contest/${contestId}`);
    return response.data;
  },

  getLeaderboard: async (contestId) => {
    const response = await API.get(`/leaderboard/${contestId}`);
    return response.data;
  },

  getFirstSolvers: async (contestId) => {
    const response = await API.get(`/leaderboard/${contestId}/first-solvers`);
    return response.data;
  },
};

export const duelsApi = {
  getMyDuels: async () => {
    const response = await API.get("/duels");
    return response.data;
  },

  getById: async (id) => {
    const response = await API.get(`/duels/${id}`);
    return response.data;
  },

  createCustomRoom: async (data) => {
    const response = await API.post("/duels/rooms/create", data);
    return response.data;
  },

  joinCustomRoom: async (code) => {
    const response = await API.post("/duels/rooms/join", { code });
    return response.data;
  },

  getRoomByCode: async (code) => {
    const response = await API.get(`/duels/rooms/${code}`);
    return response.data;
  },

  joinMatchmaking: async (data) => {
    const response = await API.post("/duels/matchmaking", data);
    return response.data;
  },

  submit: async (id, data) => {
    const response = await API.post(`/duels/${id}/submit`, data);
    return response.data;
  },

  abandon: async (id) => {
    const response = await API.post(`/duels/${id}/abandon`);
    return response.data;
  },

  getGames: async () => {
    const response = await API.get("/duels/games");
    return response.data;
  },

  getLeaderboard: async (params = {}) => {
    const response = await API.get("/duels/leaderboard", { params });
    return response.data;
  },

  challenge: async (data) => {
    const response = await API.post("/duels", data);
    return response.data;
  },

  accept: async (id) => {
    const response = await API.post(`/duels/${id}/accept`);
    return response.data;
  },

  decline: async (id) => {
    const response = await API.post(`/duels/${id}/decline`);
    return response.data;
  },

  getReplay: async (duelId) => {
    const response = await API.get(`/duels/${duelId}/replay`);
    return response.data;
  },

  getInsights: async (duelId) => {
    const response = await API.get(`/duels/${duelId}/insights`);
    return response.data;
  },

  getAchievements: async () => {
    const response = await API.get("/duels/achievements");
    return response.data;
  },

  getUserAchievements: async (userId) => {
    const response = await API.get(`/duels/users/${userId}/achievements`);
    return response.data;
  },

  getAdvancedLeaderboard: async (limit = 20) => {
    const response = await API.get("/duels/advanced/leaderboard", { params: { limit } });
    return response.data;
  },

  getMatchQuality: async (params = {}) => {
    const response = await API.get("/duels/advanced/match-quality", { params });
    return response.data;
  },

  getFairPlaySummary: async () => {
    const response = await API.get("/duels/fairplay/summary");
    return response.data;
  },

  getFairPlayFlags: async (duelId) => {
    const response = await API.get("/duels/fairplay/flags", { params: { duelId } });
    return response.data;
  },

  getGameBySlug: async (slug) => {
    const response = await API.get(`/duels/games/${encodeURIComponent(slug)}`);
    return response.data;
  },

  getIntegrationStats: async (platform, username) => {
    const response = await API.get(`/duels/integrations/${encodeURIComponent(platform)}/${encodeURIComponent(username)}`);
    return response.data;
  },

  reportFairPlay: async (data) => {
    const response = await API.post("/duels/fairplay/report", data);
    return response.data;
  },

  getPlatformAnalytics: async () => {
    const response = await API.get("/duels/analytics/platform");
    return response.data;
  },
};

export const aiApi = {
  useAi: async (data) => {
    const response = await API.post("/ai/use", data);
    return response.data;
  },

  getQuota: async () => {
    const response = await API.get("/ai/quota");
    return response.data;
  },
};

export const leaderboardApi = {
  getGlobal: async (params = {}) => {
    const response = await API.get("/leaderboard", { params });
    return response.data;
  },

  getInterCollege: async () => {
    const response = await API.get("/inter-college/rankings/current");
    return response.data;
  },

  getColleges: async () => {
    const response = await API.get("/inter-college/colleges");
    return response.data;
  },
};

export const placementApi = {
  getReadiness: async () => {
    const response = await API.get("/placement/readiness");
    return response.data;
  },
};

export const resumeApi = {
  getStrength: async () => {
    const response = await API.get("/resume/strength");
    return response.data;
  },

  upload: async (formData) => {
    const response = await API.post("/resume/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  parseText: async (text) => {
    const response = await API.post("/resume/parse", { text });
    return response.data;
  },
};

export const mockInterviewApi = {
  getInterviews: async (params = {}) => {
    const response = await API.get("/interviews", { params });
    return response.data;
  },

  getInterview: async (id) => {
    const response = await API.get(`/interviews/${id}`);
    return response.data;
  },

  startAi: async (data) => {
    const response = await API.post("/interviews/ai", data);
    return response.data;
  },

  submitAiAnswer: async (data) => {
    const response = await API.post("/interviews/ai/submit", data);
    return response.data;
  },

  requestPeer: async (data) => {
    const response = await API.post("/interviews/peer", data);
    return response.data;
  },

  invitePeer: async (data) => {
    const response = await API.post("/interviews/peer/invite", data);
    return response.data;
  },

  randomPeerMatch: async (params = {}) => {
    const response = await API.post("/interviews/peer/match", null, { params });
    return response.data;
  },

  joinPeerSession: async (sessionId) => {
    const response = await API.post("/interviews/peer/join", null, { params: { sessionId } });
    return response.data;
  },

  getSession: async (sessionId) => {
    const response = await API.get(`/interviews/session/${sessionId}`);
    return response.data;
  },

  schedule: async (data) => {
    const response = await API.post("/interviews/schedule", data);
    return response.data;
  },

  addFeedback: async (id, data) => {
    const response = await API.put(`/interviews/${id}/feedback`, data);
    return response.data;
  },

  cancel: async (id) => {
    const response = await API.delete(`/interviews/${id}`);
    return response.data;
  },

  getQuestions: async (params = {}) => {
    const response = await API.get("/questions", { params });
    return response.data;
  },

  getMasteryProgress: async () => {
    const response = await API.get("/interviews/mastery/progress");
    return response.data;
  },

  recordMasterySession: async ({ trackId, interviewId, sessionScore }) => {
    const response = await API.post("/interviews/mastery/progress/session", {
      trackId,
      interviewId,
      sessionScore,
    });
    return response.data;
  },

  getUserAnalytics: async (userId) => {
    const response = await API.get(`/analytics/user/${userId}`);
    return response.data;
  },

  createQuestion: async (data) => {
    const response = await API.post("/questions", data);
    return response.data;
  },

  updateQuestion: async (id, data) => {
    const response = await API.put(`/questions/${id}`, data);
    return response.data;
  },

  deleteQuestion: async (id) => {
    const response = await API.delete(`/questions/${id}`);
    return response.data;
  },

  getOverallAnalytics: async () => {
    const response = await API.get("/analytics/overall");
    return response.data;
  },
};

export const badgesApi = {
  getAll: async () => {
    const response = await API.get("/badges");
    return response.data;
  },

  getUserBadges: async (userId) => {
    const response = await API.get(`/users/${userId}/badges`);
    return response.data;
  },
};

export const activityApi = {
  getCalendar: async () => {
    const response = await API.get("/activity/calendar");
    return response.data;
  },
};

export const teamsApi = {
  getAll: async () => {
    const response = await API.get("/teams");
    return response.data;
  },

  create: async (data) => {
    const response = await API.post("/teams", data);
    return response.data;
  },

  invite: async (teamId, userId) => {
    const response = await API.post(`/teams/${teamId}/invite`, { userId });
    return response.data;
  },
};

export const hintsApi = {
  getForProblem: async (problemId, userId) => {
    const response = await API.get(`/hints/problem/${problemId}`, {
      params: { userId },
    });
    return response.data;
  },

  getForUser: async (userId) => {
    const response = await API.get(`/hints/user/${userId}`);
    return response.data;
  },
};

export const adminApi = {
  getFlaggedSubmissions: async () => {
    const response = await API.get("/integrity/flagged");
    return response.data;
  },

  reviewFlaggedSubmission: async (id, action) => {
    const response = await API.post(`/integrity/${id}/review`, { action });
    return response.data;
  },

  getReviewFlags: async () => {
    const response = await API.get("/review-flags");
    return response.data;
  },

  resolveReviewFlag: async (id) => {
    const response = await API.post(`/review-flags/${id}/resolve`);
    return response.data;
  },

  dismissReviewFlag: async (id) => {
    const response = await API.post(`/review-flags/${id}/dismiss`);
    return response.data;
  },

  // Plagiarism & Code Similarity
  scanContestPlagiarism: async (contestId) => {
    const response = await API.post(`/admin/plagiarism/check/${contestId}`);
    return response.data;
  },

  getPlagiarismFlags: async () => {
    const response = await API.get("/admin/plagiarism/flags");
    return response.data;
  },

  getContestPlagiarismFlags: async (contestId) => {
    const response = await API.get(`/admin/plagiarism/contest/${contestId}`);
    return response.data;
  },

  resolvePlagiarismFlag: async (flagId, resolution = "RESOLVED") => {
    const response = await API.post(`/admin/plagiarism/resolve/${flagId}`, { resolution });
    return response.data;
  },

  getPlagiarismComparison: async (flagId) => {
    const response = await API.get(`/admin/plagiarism/comparison/${flagId}`);
    return response.data;
  },

  getSuspiciousUsers: async () => {
    const response = await API.get("/suspicious");
    return response.data;
  },

  investigateUser: async (userId) => {
    const response = await API.post(`/suspicious/${userId}/investigate`);
    return response.data;
  },

  getUsers: async () => {
    const response = await API.get("/users");
    return response.data;
  },

  getKnownSnippets: async () => {
    const response = await API.get("/admin/known-snippets");
    return response.data;
  },

  addKnownSnippet: async ({ snippetText, source }) => {
    const response = await API.post("/admin/known-snippets", { snippetText, source });
    return response.data;
  },

  deleteKnownSnippet: async (id) => {
    const response = await API.delete(`/admin/known-snippets/${id}`);
    return response.data;
  },

  listManualReviewFlags: async (status) => {
    const response = await API.get("/admin/review-flags", { params: status ? { status } : {} });
    return response.data;
  },

  createManualReviewFlag: async ({ submissionId, reason }) => {
    const response = await API.post("/admin/review-flags", { submissionId, reason });
    return response.data;
  },

  deleteManualReviewFlag: async (id) => {
    const response = await API.delete(`/admin/review-flags/${id}`);
    return response.data;
  },

  updateUserRole: async (id, role) => {
    const response = await API.put(`/users/${id}/role`, { role });
    return response.data;
  },

  createProblem: async (data) => {
    const response = await API.post("/problems/problem-set", data);
    return response.data;
  },

  deleteProblem: async (id) => {
    const response = await API.delete(`/problems/problem-set/${id}`);
    return response.data;
  },

  createContest: async (data) => {
    const response = await API.post("/contests", data);
    return response.data;
  },

  updateContest: async (id, data) => {
    const response = await API.put(`/contests/${id}`, data);
    return response.data;
  },

  deleteContest: async (id) => {
    const response = await API.delete(`/contests/${id}`);
    return response.data;
  },

  addProblemToContest: async (contestId, problemData) => {
    const response = await API.post(`/contests/${contestId}/problems`, problemData);
    return response.data;
  },

  createQuiz: async (data) => {
    const response = await API.post("/quizzes", data);
    return response.data;
  },

  updateQuiz: async (id, data) => {
    const response = await API.put(`/quizzes/${id}`, data);
    return response.data;
  },

  deleteQuiz: async (id) => {
    const response = await API.delete(`/quizzes/${id}`);
    return response.data;
  },

  createJob: async (data) => {
    const response = await API.post("/placement/jobs", data);
    return response.data;
  },

  updateJob: async (id, data) => {
    const response = await API.put(`/placement/jobs/${id}`, data);
    return response.data;
  },

  getJobApplications: async (jobId) => {
    const response = await API.get(`/placement/jobs/${jobId}/applications`);
    return response.data;
  },

  updateApplicationStatus: async (applicationId, status, comments = "") => {
    const response = await API.put(`/placement/applications/${applicationId}/status`, null, {
      params: { status, comments },
    });
    return response.data;
  },

  updateProblem: async (id, data) => {
    const response = await API.put(`/problems/problem-set/${id}`, data);
    return response.data;
  },
};

export const submissionsApi = {
  runCode: async ({ problemId, language, code }) => {
    const response = await API.post("/submissions/run", {
      problemId,
      language,
      code,
    });
    return response.data;
  },

  submitCode: async ({ problemId, language, code }) => {
    const response = await API.post("/submissions", {
      problemId,
      language,
      code,
    });
    return response.data;
  },

  getMySubmissions: async () => {
    const response = await API.get("/submissions/my");
    return response.data;
  },

  getByProblem: async (problemId) => {
    const response = await API.get(`/submissions/problem/${problemId}`);
    return response.data;
  },
};

export const quizzesApi = {
  getAll: async (page = 0, size = 20) => {
    const response = await API.get("/quizzes", { params: { page, size } });
    return response.data;
  },

  getById: async (id) => {
    const response = await API.get(`/quizzes/${id}`);
    return response.data;
  },

  submitAttempt: async (attempt) => {
    const response = await API.post("/quiz-attempts", attempt);
    return response.data;
  },

  getMyAttempts: async () => {
    const response = await API.get("/quiz-attempts/my");
    return response.data;
  },
};

export const clubsApi = {
  getAll: async () => {
    const response = await API.get("/clubs");
    return response.data;
  },

  getById: async (id) => {
    const response = await API.get(`/clubs/${id}`);
    return response.data;
  },

  createClub: async (data) => {
    const response = await API.post("/clubs", data);
    return response.data;
  },

  join: async (id) => {
    const response = await API.post(`/clubs/${id}/join`);
    return response.data;
  },

  leave: async (id) => {
    const response = await API.post(`/clubs/${id}/leave`);
    return response.data;
  },

  getPosts: async (id) => {
    const response = await API.get(`/clubs/${id}/posts`);
    return response.data;
  },

  createPost: async (id, data) => {
    const response = await API.post(`/clubs/${id}/posts`, data);
    return response.data;
  },

  getRankings: async (id) => {
    const response = await API.get(`/clubs/${id}/rankings`);
    return response.data;
  },

  getChallenges: async (id) => {
    const response = await API.get(`/clubs/${id}/challenges`);
    return response.data;
  },

  createChallenge: async (id, data) => {
    const response = await API.post(`/clubs/${id}/challenges`, data);
    return response.data;
  },

  submitChallengeAttempt: async (id, challengeId, data) => {
    const response = await API.post(`/clubs/${id}/challenges/${challengeId}/attempts`, data);
    return response.data;
  },

  getMessages: async (id) => {
    const response = await API.get(`/clubs/${id}/messages`);
    return response.data;
  },

  createMessage: async (id, data) => {
    const response = await API.post(`/clubs/${id}/messages`, data);
    return response.data;
  },

  deletePost: async (id, postId) => {
    const response = await API.delete(`/clubs/${id}/posts/${postId}`);
    return response.data;
  },

  deleteMessage: async (id, messageId) => {
    const response = await API.delete(`/clubs/${id}/messages/${messageId}`);
    return response.data;
  },

  muteMember: async (id, memberUserId, minutes = 60) => {
    const response = await API.post(`/clubs/${id}/members/${memberUserId}/mute`, { minutes });
    return response.data;
  },
};

export const jobsApi = {
  getAll: async () => {
    const response = await API.get("/placement/jobs");
    return response.data;
  },

  getById: async (id) => {
    const response = await API.get(`/placement/jobs/${id}`);
    return response.data;
  },

  apply: async (jobId, data) => {
    const response = await API.post(`/placement/jobs/${jobId}/apply`, data);
    return response.data;
  },

  getMyApplications: async () => {
    const response = await API.get("/placement/applications/my");
    return response.data;
  },
};

export const profileApi = {
  getMe: async () => {
    const response = await API.get("/users/me");
    return response.data;
  },

  getUserByToken: async (token) => {
    const response = await API.get(`/users/by-token/${encodeURIComponent(token)}`);
    return response.data;
  },

  getByUsername: async (username) => {
    const response = await API.get(`/users/profile/${encodeURIComponent(username)}`);
    return response.data;
  },

  getLeaderboard: async () => {
    const response = await API.get("/users/leaderboard");
    return response.data;
  },

  getPeers: async () => {
    const response = await API.get("/users/peers");
    return response.data;
  },

  updateProfile: async (data) => {
    const response = await API.put("/users/profile", data);
    return response.data;
  },

  uploadAvatar: async (formData) => {
    const response = await API.post("/users/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  removeAvatar: async () => {
    const response = await API.delete("/users/avatar");
    return response.data;
  },

  changePassword: async (data) => {
    const response = await API.put("/users/password", data);
    return response.data;
  },

  deleteAccount: async (confirmText = "DELETE") => {
    const response = await API.delete("/users/account", {
      data: { confirmText },
    });
    return response.data;
  },

  getSettings: async () => {
    const response = await API.get("/users/settings");
    return response.data;
  },

  updateSettings: async (data) => {
    const response = await API.put("/users/settings", data);
    return response.data;
  },

  getAchievements: async () => {
    const response = await API.get("/users/achievements");
    return response.data;
  },

  getActivity: async () => {
    const response = await API.get("/users/activity");
    return response.data;
  },

  getRatingHistory: async (userId) => {
    const response = await API.get(`/users/${userId}/rating-history`);
    return response.data;
  },
};

export const notificationsApi = {
  getForUser: async (userId) => {
    const response = await API.get("/placement/notifications", { params: { userId } });
    return response.data;
  },

  getNotifications: async (userId) => {
    const response = await API.get("/placement/notifications", { params: { userId } });
    return response.data;
  },

  getUnreadCount: async (userId) => {
    const response = await API.get("/placement/notifications/unread-count", { params: { userId } });
    return response.data;
  },

  markRead: async (notificationId = null, userId = null) => {
    const params = {};
    if (notificationId != null) params.notificationId = notificationId;
    if (userId != null) params.userId = userId;
    const response = await API.post("/placement/notifications/mark-read", null, { params });
    return response.data;
  },
};

export const interCollegeApi = {
  getCurrentRankings: async () => {
    const response = await API.get("/inter-college/rankings/current");
    return response.data;
  },

  getColleges: async () => {
    const response = await API.get("/inter-college/colleges");
    return response.data;
  },
};

export const contributionsApi = {
  getLeaderboard: async (limit = 10) => {
    const response = await API.get("/contributions/leaderboard", { params: { limit } });
    return response.data;
  },

  getTypes: async () => {
    const response = await API.get("/contributions/types");
    return response.data;
  },

  getUserSummary: async (userId) => {
    const response = await API.get(`/contributions/users/${userId}/summary`);
    return response.data;
  },

  getUserHistory: async (userId, limit = 40) => {
    const response = await API.get(`/contributions/users/${userId}/history`, { params: { limit } });
    return response.data;
  },

  addContribution: async (data) => {
    const response = await API.post("/contributions", data);
    return response.data;
  },
};

export const chatApi = {
  sendMessage: async ({ message, sessionId }) => {
    const response = await API.post("/chat", { message, sessionId });
    return response.data;
  },

  getHistory: async (sessionId) => {
    const response = await API.get("/chat/history", { params: { sessionId } });
    return response.data;
  },

  sendFeedback: async ({ sessionId, rating, comment }) => {
    const response = await API.post("/chat/feedback", { sessionId, rating, comment });
    return response.data;
  },
};

export const liveChatApi = {
  createConversation: async ({ priority = "NORMAL", category = "GENERAL_QUERY", summary = "", sourcePage = "" } = {}) => {
    const response = await API.post("/live-chat/conversations", {
      priority,
      category,
      summary,
      sourcePage,
    });
    return response.data;
  },

  getMyConversations: async () => {
    const response = await API.get("/live-chat/conversations/my");
    return response.data;
  },

  getConversation: async (conversationId) => {
    const response = await API.get(`/live-chat/conversations/${conversationId}`);
    return response.data;
  },

  getMessages: async (conversationId) => {
    const response = await API.get(`/live-chat/conversations/${conversationId}/messages`);
    return response.data;
  },

  sendMessage: async (conversationId, { message, messageType = "TEXT" }) => {
    const response = await API.post(`/live-chat/conversations/${conversationId}/messages`, {
      message,
      messageType,
    });
    return response.data;
  },

  closeConversation: async (conversationId) => {
    const response = await API.post(`/live-chat/conversations/${conversationId}/close`);
    return response.data;
  },

  submitFeedback: async (conversationId, { rating, feedback = "" }) => {
    const response = await API.post(`/live-chat/conversations/${conversationId}/feedback`, {
      rating,
      feedback,
    });
    return response.data;
  },

  getQueue: async () => {
    const response = await API.get("/live-chat/conversations/queue");
    return response.data;
  },

  assignConversation: async (conversationId) => {
    const response = await API.post(`/live-chat/conversations/${conversationId}/assign`);
    return response.data;
  },
};

export const proctoringApi = {
  logTabSwitch: async (contestId, userId) => {
    const response = await API.post(`/contests/${contestId}/tab-switch`, null, {
      params: { userId },
    });
    return response.data;
  },

  getTabSwitchCount: async (contestId, userId) => {
    const response = await API.get(`/contests/${contestId}/tab-switch-count`, {
      params: { userId },
    });
    return response.data;
  },

  logEvent: async (eventData) => {
    const response = await API.post("/proctoring/events", eventData);
    return response.data;
  },

  getViolations: async (contestId) => {
    const response = await API.get(`/proctoring/contest/${contestId}/violations`);
    return response.data;
  },
};

export const customJudgeApi = {
  executeCustom: async ({ language, code, input, timeLimitSeconds = 5, memoryMb = 256 }) => {
    const response = await API.post("/judge/run-custom", {
      language,
      code,
      input,
      timeLimitSeconds,
      memoryMb,
    });
    return response.data;
  },
};


export const streaksApi = {
  getMy: async () => {
    const response = await API.get("/streaks/my");
    return response.data;
  },

  activateFreeze: async () => {
    const response = await API.post("/streaks/freeze");
    return response.data;
  },

  getLeaderboard: async (limit = 10) => {
    const response = await API.get("/streaks/leaderboard", { params: { limit } });
    return response.data;
  },
};

export const discussionsApi = {
  getByProblem: async (problemId) => {
    const response = await API.get(`/discussions/problem/${problemId}`);
    return response.data;
  },

  create: async (data) => {
    const response = await API.post("/discussions", data);
    return response.data;
  },

  vote: async (id, delta = 1) => {
    const response = await API.post(`/discussions/${id}/vote`, { delta });
    return response.data;
  },
};

export const bookmarksApi = {
  getBookmarkedProblems: async () => {
    const response = await API.get("/bookmarks/problems");
    return response.data;
  },

  toggle: async (problemId) => {
    const response = await API.post(`/bookmarks/toggle/${problemId}`);
    return response.data;
  },
};

export const auditLogsApi = {
  getLogs: async ({ search, action } = {}) => {
    const response = await API.get("/audit-logs", { params: { search, action } });
    return response.data;
  },

  exportCsv: async () => {
    const response = await API.get("/audit-logs/export", { responseType: "blob" });
    return response.data;
  },

  exportCsvUrl: () => "/api/audit-logs/export",
};

export const systemConfigApi = {
  getConfig: async () => {
    const response = await API.get("/admin/config");
    return response.data;
  },

  getPublicConfig: async () => {
    const response = await API.get("/system/public-config");
    return response.data;
  },

  updateConfig: async (updates) => {
    const response = await API.post("/admin/config/maintenance", updates);
    return response.data;
  },
};

export const certificatesApi = {
  generate: async (contestId) => {
    const response = await API.post(`/certificates/generate/${contestId}`);
    return response.data;
  },

  verify: async (uuid) => {
    const response = await API.get(`/certificates/verify/${uuid}`);
    return response.data;
  },
};

export const trackerApi = {
  getConnections: async () => {
    const response = await API.get("/tracker/platforms");
    return response.data;
  },

  connectPlatform: async ({ platform, username, accessToken }) => {
    const response = await API.post("/tracker/platforms/connect", {
      platform,
      username,
      accessToken,
    });
    return response.data;
  },

  syncPlatform: async (platform) => {
    const response = await API.post(`/tracker/platforms/${platform}/sync`);
    return response.data;
  },

  syncAll: async () => {
    const response = await API.post("/tracker/sync-all");
    return response.data;
  },

  getSummary: async () => {
    const response = await API.get("/tracker/summary");
    return response.data;
  },

  getWeeklyInsights: async () => {
    const response = await API.get("/tracker/insights/weekly");
    return response.data;
  },

  getSkillGap: async (targetRole = "SDE") => {
    const response = await API.get("/tracker/insights/skill-gap", {
      params: { targetRole, useAi: false },
    });
    return response.data;
  },

  getReport: async () => {
    const response = await API.get("/tracker/report");
    return response.data;
  },
};

export const adaptiveApi = {
  recommendProblem: async (userId) => {
    const response = await API.get("/adaptive/problems/recommend", { params: { userId } });
    return response.data;
  },

  getUserSkill: async (userId) => {
    const response = await API.get(`/adaptive/skill/${userId}`);
    return response.data;
  },

  getSkillHistory: async (userId, limit = 10) => {
    const response = await API.get(`/adaptive/skill/${userId}/history`, { params: { limit } });
    return response.data;
  },

  updateSkill: async (userId, problemId, solved) => {
    const response = await API.post("/adaptive/skill/update", null, {
      params: { userId, problemId, solved },
    });
    return response.data;
  },
};

export const shadowRankingsApi = {
  getLeaderboard: async (contestId) => {
    const response = await API.get(`/contests/${contestId}/shadow-rankings`);
    return response.data;
  },

  getMyRank: async (contestId, userId) => {
    const response = await API.get(`/contests/${contestId}/shadow-rankings/users/${userId}/shadow-rank`);
    return response.data;
  },

  compute: async (contestId) => {
    const response = await API.post(`/contests/${contestId}/shadow-rankings/compute`);
    return response.data;
  },
};

export const placementPortalApi = {
  getStudentDashboard: async () => {
    const response = await API.get("/placement/student/dashboard");
    return response.data;
  },

  getStudentJobs: async () => {
    const response = await API.get("/placement/student/jobs");
    return response.data;
  },

  getStudentApplications: async () => {
    const response = await API.get("/placement/student/applications");
    return response.data;
  },

  getCompanyDashboard: async () => {
    const response = await API.get("/placement/company/dashboard");
    return response.data;
  },

  getTpoDashboard: async () => {
    const response = await API.get("/placement/tpo/dashboard");
    return response.data;
  },

  getTestsByJob: async (jobId) => {
    const response = await API.get("/placement/tests", { params: { jobId } });
    return response.data;
  },

  scheduleTest: async (testPayload) => {
    const response = await API.post("/placement/tests", testPayload);
    return response.data;
  },

  getPlacementDashboard: async () => {
    const response = await API.get("/placement/dashboard");
    return response.data;
  },

  getUserPlacementReadiness: async (userId, companyId) => {
    const response = await API.get(`/users/${userId}/placement-readiness`, {
      params: { companyId },
    });
    return response.data;
  },
};

export const votesApi = {
  vote: async ({ targetType, targetId, value }) => {
    const response = await API.post("/votes", { targetType, targetId, value });
    return response.data;
  },

  getNet: async (targetType, targetId) => {
    const response = await API.get(`/votes/${encodeURIComponent(targetType)}/${targetId}`);
    return response.data;
  },
};

export const healthApi = {
  getBasic: async () => {
    const response = await API.get("/health");
    return response.data;
  },

  getDetails: async () => {
    const response = await API.get("/health/details");
    return response.data;
  },
};

export default API;


