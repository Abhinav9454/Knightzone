import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";

import Navbar from "./components/Navbar";
import AppLayout from "./components/AppLayout";

const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Problems = lazy(() => import("./pages/Problems"));
const Contests = lazy(() => import("./pages/Contests"));
const ContestDetails = lazy(() => import("./pages/ContestDetails"));
const Arena = lazy(() => import("./pages/Arena"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const ProblemDetails = lazy(() => import("./pages/ProblemDetails"));
const Quizzes = lazy(() => import("./pages/Quizzes"));
const QuizAttempt = lazy(() => import("./pages/QuizAttempt"));
const Clubs = lazy(() => import("./pages/Clubs"));
const ClubDetails = lazy(() => import("./pages/ClubDetails"));
const Teams = lazy(() => import("./pages/Teams"));
const Jobs = lazy(() => import("./pages/Jobs"));
const MockInterviews = lazy(() => import("./pages/MockInterviews"));
const ResumeBuilder = lazy(() => import("./pages/ResumeBuilder"));
const ResumeStrength = lazy(() => import("./pages/ResumeStrength"));
const InterCollege = lazy(() => import("./pages/InterCollege"));
const Contributions = lazy(() => import("./pages/Contributions"));
const Profile = lazy(() => import("./pages/Profile"));
const PublicProfile = lazy(() => import("./pages/PublicProfile"));
const Admin = lazy(() => import("./pages/Admin"));
const LiveChatHub = lazy(() => import("./pages/LiveChatHub"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate"));
const NotFound = lazy(() => import("./pages/NotFound"));

const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-[#F4F5F8]">
    <div className="flex items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#5A6478] shadow-2xs">
      <span className="h-3.5 w-3.5 rounded-full border-2 border-[#E5322D] border-t-transparent animate-spin" />
      Loading view...
    </div>
  </div>
);

const RouteProtectedRoutes = ({ children }) => {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.key || location.pathname}>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </ErrorBoundary>
  );
};

const App = () => {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <RouteProtectedRoutes>
          <Routes>
          {/* Public homepage */}
          <Route
            path="/"
            element={
              <>
                <Navbar />
                <Home />
              </>
            }
          />

          {/* Authentication */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ForgotPassword />} />

          {/* Main application layout */}
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/problems" element={<Problems />} />
            <Route path="/contests" element={<Contests />} />
            <Route path="/contests/:id" element={<ContestDetails />} />
            <Route path="/arena" element={<Arena />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/problems/:id" element={<ProblemDetails />} />

            {/* Modules */}
            <Route path="/quizzes" element={<Quizzes />} />
            <Route path="/quizzes/:id" element={<QuizAttempt />} />
            <Route path="/clubs" element={<Clubs />} />
            <Route path="/clubs/:id" element={<ClubDetails />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/inter-college" element={<InterCollege />} />
            <Route path="/contributions" element={<Contributions />} />
            <Route path="/mock-interviews" element={<MockInterviews />} />
            <Route path="/interviews" element={<MockInterviews />} />
            <Route path="/resume-builder" element={<ResumeBuilder />} />
            <Route path="/resume-strength" element={<ResumeStrength />} />
            <Route path="/chat" element={<LiveChatHub />} />
            <Route path="/live-chat" element={<LiveChatHub />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/u/:username" element={<PublicProfile />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/:tab" element={<Admin />} />
          </Route>

          {/* Public Certificate Verification (Recruiters & Verification Engine) */}
          <Route path="/verify-cert" element={<VerifyCertificate />} />
          <Route path="/verify-cert/:uuid" element={<VerifyCertificate />} />
          <Route path="/verify-certificate/:uuid" element={<VerifyCertificate />} />

          {/* Catch-all 404 Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </RouteProtectedRoutes>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default App;
