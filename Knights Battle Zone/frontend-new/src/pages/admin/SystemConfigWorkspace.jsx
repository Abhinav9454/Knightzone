import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Power,
  ShieldAlert,
  Server,
  Cpu,
  Clock,
  Radio,
  Save,
  RotateCcw,
  Lock,
  Unlock,
  Sparkles,
  Megaphone,
  Sliders,
  RefreshCw,
} from "lucide-react";
import { systemConfigApi, healthApi } from "../../services/api";

const DEFAULT_CONFIG = {
  maintenanceMode: false,
  registrationOpen: true,
  aiHintsEnabled: true,
  sandboxCpuLimitPercent: 80,
  sandboxMemoryLimitMb: 512,
  sandboxTimeoutSeconds: 5,
  strictProctoringStrikes: 3,
  announcementBanner: "",
  lastModifiedBy: "",
  lastUpdatedAt: null,
};

export default function SystemConfigWorkspace({ showNotification = () => {} }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  const [initialConfig, setInitialConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showConfirmMaintenance, setShowConfirmMaintenance] = useState(false);
  const [healthDetails, setHealthDetails] = useState(null);

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const [res, healthRes] = await Promise.allSettled([
        systemConfigApi.getConfig(),
        healthApi.getDetails(),
      ]);
      if (res.status === "fulfilled" && res.value && typeof res.value === "object") {
        setConfig((prev) => ({ ...prev, ...res.value }));
        setInitialConfig(res.value);
      }
      if (healthRes.status === "fulfilled" && healthRes.value) {
        setHealthDetails(healthRes.value);
      }
    } catch (err) {
      console.warn("Could not fetch remote system config:", err);
      showNotification("Failed to load remote system configuration", true);
    } finally {
      setLoading(false);
    }
  }, [showNotification]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchConfig();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchConfig]);

  const handleToggleMaintenance = () => {
    if (!config.maintenanceMode) {
      // Prompt confirmation before entering maintenance mode
      setShowConfirmMaintenance(true);
    } else {
      // Exiting maintenance is immediately allowed
      setConfig((prev) => ({ ...prev, maintenanceMode: false }));
    }
  };

  const confirmEnterMaintenance = () => {
    setConfig((prev) => ({ ...prev, maintenanceMode: true }));
    setShowConfirmMaintenance(false);
    showNotification("Maintenance Mode activated. Non-admin traffic will be throttled.", false);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {
        maintenanceMode: Boolean(config.maintenanceMode),
        registrationOpen: Boolean(config.registrationOpen),
        aiHintsEnabled: Boolean(config.aiHintsEnabled),
        sandboxCpuLimitPercent: Number(config.sandboxCpuLimitPercent) || 80,
        sandboxMemoryLimitMb: Number(config.sandboxMemoryLimitMb) || 512,
        sandboxTimeoutSeconds: Number(config.sandboxTimeoutSeconds) || 5,
        strictProctoringStrikes: Number(config.strictProctoringStrikes) || 3,
        announcementBanner: config.announcementBanner || "",
      };

      const res = await systemConfigApi.updateConfig(payload);
      if (res?.config) {
        setConfig((prev) => ({ ...prev, ...res.config }));
      }
      showNotification("Global System Settings applied & deployed to Docker workers successfully!", false);
    } catch (err) {
      console.error("Failed to update system config:", err);
      showNotification("Error saving configuration changes", true);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (initialConfig) {
      setConfig({ ...DEFAULT_CONFIG, ...initialConfig });
      showNotification("Reverted to previous deployed configuration", false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
            <Sliders className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded bg-purple-50 border border-purple-200 px-2 py-0.5 text-[10px] font-bold tracking-wider text-purple-700 uppercase">
                Kernel &amp; Sandbox Control
              </span>
              <span className="text-xs text-[#5A6478]">
                Last modified by: <span className="font-mono font-bold text-[#0A0E1A]">{config.lastModifiedBy || "Not yet updated"}</span>
              </span>
            </div>
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#0A0E1A] tracking-tight mt-1">
              Global System Config &amp; Maintenance Mode
            </h2>
            <p className="text-xs text-[#5A6478] mt-0.5">
              Live operational toggles for maintenance freeze, student registrations, AI quota throttles, and Docker sandbox resource limits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchConfig}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
          >
            <RefreshCw size={14} className={loading ? "animate-spin text-[#E5322D]" : "text-[#059669]"} />
            Sync State
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? "Deploying..." : "Save & Deploy"}
          </button>
        </div>
      </div>

      {/* INFRASTRUCTURE HEALTH TELEMETRY */}
      {healthDetails && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-extrabold text-[#0A0E1A] flex items-center gap-2">
              <Server size={16} className="text-[#E5322D]" />
              Backend Infrastructure Health
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase ${
                String(healthDetails.status).toUpperCase() === "UP"
                  ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              {healthDetails.status || "UNKNOWN"}
            </span>
          </div>
          {healthDetails.components && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {Object.entries(healthDetails.components).map(([comp, state]) => (
                <div
                  key={comp}
                  className="flex items-center justify-between rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[#0A0E1A] truncate pr-2">{comp}</span>
                  <span
                    className={`font-mono font-bold text-[10px] ${
                      String(state).toUpperCase() === "UP" ? "text-[#059669]" : "text-[#E5322D]"
                    }`}
                  >
                    {state}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MASTER MAINTENANCE MODE CARD */}
      <div
        className={`rounded-2xl border p-6 transition-all shadow-xs ${
          config.maintenanceMode
            ? "border-[#FECACA] bg-[#FEF2F2]"
            : "border-[#A7F3D0] bg-[#ECFDF5]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border bg-white ${
                config.maintenanceMode
                  ? "border-[#FECACA] text-[#E5322D]"
                  : "border-[#A7F3D0] text-[#059669]"
              }`}
            >
              <Power className="h-7 w-7" />
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border bg-white ${
                  config.maintenanceMode
                    ? "text-[#B91C1C] border-[#FECACA]"
                    : "text-[#065F46] border-[#A7F3D0]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    config.maintenanceMode ? "bg-[#E5322D] animate-ping" : "bg-[#059669] animate-pulse"
                  }`}
                />
                {config.maintenanceMode ? "MAINTENANCE MODE ACTIVE" : "PLATFORM ONLINE & HEALTHY"}
              </span>
              <h3 className="font-heading text-xl font-extrabold text-[#0A0E1A] mt-1">
                {config.maintenanceMode
                  ? "Emergency Platform Freeze Activated"
                  : "Normal Production Operation"}
              </h3>
              <p className="text-xs text-[#5A6478] mt-0.5 max-w-xl">
                {config.maintenanceMode
                  ? "All contestant code submissions and contest lobbies are temporarily frozen. Only authorized administrators can browse and make database alterations."
                  : "All public contest APIs, code runner sandboxes, and student leaderboards are operational with zero throttling."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMaintenance}
            className={`px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition shadow-xs shrink-0 ${
              config.maintenanceMode
                ? "bg-[#059669] text-white hover:bg-[#047857]"
                : "bg-[#E5322D] text-white hover:bg-[#D32F2F]"
            }`}
          >
            {config.maintenanceMode ? "Exit Maintenance Mode" : "Activate Maintenance Mode"}
          </button>
        </div>
      </div>

      {/* OPERATIONAL TOGGLE SWITCHES GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Toggle 1: Registrations */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478]">
                Identity Gateway
              </span>
              {config.registrationOpen ? (
                <Unlock size={16} className="text-[#059669]" />
              ) : (
                <Lock size={16} className="text-amber-600" />
              )}
            </div>
            <h4 className="font-heading text-base font-extrabold text-[#0A0E1A] mt-2">New Student Registration</h4>
            <p className="text-xs text-[#5A6478] mt-1 leading-relaxed">
              When toggled off, registration for new students is locked. Existing users can still log in normally.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className={`text-xs font-mono font-bold ${config.registrationOpen ? "text-[#059669]" : "text-amber-700"}`}>
              {config.registrationOpen ? "Open to Public" : "Frozen (Invite-only)"}
            </span>
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, registrationOpen: !p.registrationOpen }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                config.registrationOpen ? "bg-[#059669]" : "bg-gray-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  config.registrationOpen ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Toggle 2: AI Hints & Gemini Quota */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478]">
                AI Intelligence
              </span>
              <Sparkles size={16} className="text-purple-600" />
            </div>
            <h4 className="font-heading text-base font-extrabold text-[#0A0E1A] mt-2">Gemini AI Hints &amp; Mock Engine</h4>
            <p className="text-xs text-[#5A6478] mt-1 leading-relaxed">
              Enable or disable AI hints and mock interview simulator dynamically to preserve API quotas or during contests.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-purple-700">
              {config.aiHintsEnabled ? "AI Features Active" : "AI Temporarily Disabled"}
            </span>
            <button
              type="button"
              onClick={() => setConfig((p) => ({ ...p, aiHintsEnabled: !p.aiHintsEnabled }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                config.aiHintsEnabled ? "bg-purple-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  config.aiHintsEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Toggle 3: Strict 3-Strike Proctoring */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#5A6478]">
                Integrity Engine
              </span>
              <ShieldAlert size={16} className="text-amber-600" />
            </div>
            <h4 className="font-heading text-base font-extrabold text-[#0A0E1A] mt-2">Strict 3-Strike Anti-Cheat</h4>
            <p className="text-xs text-[#5A6478] mt-1 leading-relaxed">
              Auto-disqualifies contest candidates who violate full-screen lock or tab switch policy {config.strictProctoringStrikes} times.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-amber-800">
              {config.strictProctoringStrikes}-Strike Auto-DQ
            </span>
            <span className="rounded bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-mono font-bold">
              ARMED
            </span>
          </div>
        </div>
      </div>

      {/* DOCKER RUNNER RESOURCE ALLOCATION */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-3 border-b border-gray-200 pb-4">
          <Server className="h-5 w-5 text-[#E5322D]" />
          <div>
            <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Docker Judge Sandbox Constraints</h3>
            <p className="text-xs text-[#5A6478]">
              Tune resource limits enforced by cgroups and Docker daemon on every candidate code compilation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Slider 1: Memory Limit */}
          <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#0A0E1A] font-semibold flex items-center gap-1.5">
                <Cpu size={14} className="text-blue-600" /> Memory Ceiling (RAM)
              </span>
              <span className="font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {config.sandboxMemoryLimitMb} MB
              </span>
            </div>
            <input
              type="range"
              min="128"
              max="1024"
              step="128"
              value={config.sandboxMemoryLimitMb}
              onChange={(e) => setConfig((p) => ({ ...p, sandboxMemoryLimitMb: Number(e.target.value) }))}
              className="w-full touch-none accent-[#E5322D] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#5A6478]">
              <span>128 MB</span>
              <span>512 MB (Default)</span>
              <span>1024 MB</span>
            </div>
          </div>

          {/* Slider 2: Execution Timeout */}
          <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#0A0E1A] font-semibold flex items-center gap-1.5">
                <Clock size={14} className="text-[#059669]" /> Execution Timeout (TLE)
              </span>
              <span className="font-mono font-bold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded">
                {config.sandboxTimeoutSeconds} Seconds
              </span>
            </div>
            <input
              type="range"
              min="2"
              max="15"
              step="1"
              value={config.sandboxTimeoutSeconds}
              onChange={(e) => setConfig((p) => ({ ...p, sandboxTimeoutSeconds: Number(e.target.value) }))}
              className="w-full touch-none accent-[#E5322D] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#5A6478]">
              <span>2s</span>
              <span>5s (Standard)</span>
              <span>15s</span>
            </div>
          </div>

          {/* Slider 3: CPU Limit */}
          <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#0A0E1A] font-semibold flex items-center gap-1.5">
                <Radio size={14} className="text-amber-600" /> Worker CPU Core Cap
              </span>
              <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                {config.sandboxCpuLimitPercent}%
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="100"
              step="10"
              value={config.sandboxCpuLimitPercent}
              onChange={(e) => setConfig((p) => ({ ...p, sandboxCpuLimitPercent: Number(e.target.value) }))}
              className="w-full touch-none accent-[#E5322D] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#5A6478]">
              <span>20%</span>
              <span>80% (Safe Cap)</span>
              <span>100%</span>
            </div>
          </div>
        </div>
      </div>

      {/* GLOBAL BROADCAST ANNOUNCEMENT BANNER */}
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-3">
          <Megaphone className="h-5 w-5 text-amber-600" />
          <div>
            <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Platform Broadcast Announcement</h3>
            <p className="text-xs text-[#5A6478]">
              Global banner message rendered across all candidate problem solving and dashboard headers.
            </p>
          </div>
        </div>

        <div>
          <textarea
            rows={2}
            value={config.announcementBanner}
            onChange={(e) => setConfig((p) => ({ ...p, announcementBanner: e.target.value }))}
            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] p-4 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none"
            placeholder="Type platform announcement..."
          />
        </div>

        {/* Live Preview */}
        {config.announcementBanner && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-center gap-3 text-xs text-amber-900">
            <span className="rounded bg-white border border-amber-200 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-800 shrink-0">
              Preview
            </span>
            <span>{config.announcementBanner}</span>
          </div>
        )}
      </div>

      {/* BOTTOM ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50 transition"
        >
          <RotateCcw size={14} />
          Revert Unsaved Changes
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs disabled:opacity-50"
        >
          <Save size={15} />
          {saving ? "Deploying Updates..." : "Save & Deploy Configuration"}
        </button>
      </div>

      {/* MAINTENANCE CONFIRMATION MODAL */}
      {showConfirmMaintenance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-[min(448px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[#FECACA] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-[#E5322D]">
              <div className="h-10 w-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Activate Maintenance Freeze?</h3>
                <p className="text-xs text-[#B91C1C]">Action affects all connected contestants</p>
              </div>
            </div>

            <p className="text-xs text-[#5A6478] leading-relaxed">
              Enabling Maintenance Mode will redirect public traffic and prevent ongoing contest submissions until you turn it back off. Are you sure you want to proceed?
            </p>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmMaintenance(false)}
                className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-[#5A6478] hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmEnterMaintenance}
                className="rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] shadow-xs"
              >
                Yes, Freeze Platform
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
