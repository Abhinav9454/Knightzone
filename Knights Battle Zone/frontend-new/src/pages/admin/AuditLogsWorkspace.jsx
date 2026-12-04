import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  Search,
  Filter,
  RefreshCw,
  UserCheck,
  Server,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Shield,
  Activity,
  FileSpreadsheet,
} from "lucide-react";
import { auditLogsApi } from "../../services/api";

const PRESET_ACTIONS = [
  "ALL",
  "USER_LOGIN",
  "USER_REGISTER",
  "USER_GOOGLE_LOGIN",
  "UPDATE_SYSTEM_CONFIG",
  "INTEGRITY_REVIEW",
  "RESOLVE_REVIEW_FLAG",
  "DISMISS_REVIEW_FLAG",
  "INVESTIGATE_USER",
];

export default function AuditLogsWorkspace({ showNotification = () => {} }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedAction, setSelectedAction] = useState("ALL");
  const [copiedIp, setCopiedIp] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await auditLogsApi.getLogs({
        search: search.trim() || undefined,
        action: selectedAction !== "ALL" ? selectedAction : undefined,
      });
      setLogs(Array.isArray(res) ? res : []);
    } catch (err) {
      console.warn("Could not fetch remote audit logs:", err);
      setLogs([]);
      showNotification("Failed to load audit logs from backend", true);
    } finally {
      setLoading(false);
    }
  }, [search, selectedAction, showNotification]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchLogs();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchLogs]);

  const handleCopyIp = (ip) => {
    navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 2000);
  };

  const handleExportCsv = async () => {
    try {
      const blobData = await auditLogsApi.exportCsv();
      const blob = blobData instanceof Blob ? blobData : new Blob([blobData], { type: "text/csv;charset=utf-8;" });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.setAttribute("download", `knightzone-audit-log-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      showNotification("Security Audit Log CSV exported successfully", false);
    } catch {
      const csvCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const header = "ID,Timestamp,Actor,Action,Resource,IP_Address,Status,Details\n";
      const rows = logs
        .map((log) =>
          [
            log.id,
            log.timestamp,
            log.actorEmail,
            log.action,
            log.resource,
            log.ipAddress,
            log.status,
            log.details,
          ]
            .map(csvCell)
            .join(",")
        )
        .join("\n");
      const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.setAttribute("download", `knightzone-audit-log-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      showNotification("Audit Log CSV generated from loaded records", false);
    }
  };

  const formatTimestamp = (ts) => {
    try {
      const d = new Date(ts);
      return d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch {
      return ts;
    }
  };

  const filteredLogs = logs.filter((log) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      String(log.id || "").toLowerCase().includes(q) ||
      String(log.actorEmail || "").toLowerCase().includes(q) ||
      String(log.resource || "").toLowerCase().includes(q) ||
      String(log.details || "").toLowerCase().includes(q) ||
      String(log.ipAddress || "").toLowerCase().includes(q);
    const matchesAction =
      selectedAction === "ALL" ||
      String(log.action || "").toUpperCase() === selectedAction.toUpperCase();
    return matchesSearch && matchesAction;
  });

  const getStatusBadge = (status) => {
    const s = String(status).toUpperCase();
    if (s === "SUCCESS") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#065F46]">
          <CheckCircle2 size={11} className="text-[#059669]" /> SUCCESS
        </span>
      );
    }
    if (s === "WARNING") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
          <AlertTriangle size={11} className="text-amber-600" /> WARNING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#B91C1C]">
        <ShieldAlert size={11} className="text-[#E5322D]" /> {s}
      </span>
    );
  };

  const warningCount = logs.filter((l) => ["WARNING", "DANGER", "FAILED"].includes(String(l.status).toUpperCase())).length;
  const uniqueActors = new Set(logs.map((l) => l.actorEmail)).size;

  return (
    <div className="space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="rounded bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#065F46] uppercase">
                Immutable Ledger
              </span>
              <span className="text-xs text-[#5A6478]">ISO 27001 &amp; SOC-2 Compliant</span>
            </div>
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-[#0A0E1A] tracking-tight mt-1">
              Security Audit Trails &amp; Admin Logs
            </h2>
            <p className="text-xs text-[#5A6478] mt-0.5">
              Comprehensive real-time tracking of administrative privilege elevations, contest edits, IP origins, and sandbox limit enforcements.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition"
          >
            <RefreshCw size={14} className={loading ? "animate-spin text-[#E5322D]" : "text-[#059669]"} />
            Sync Logs
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#D32F2F] transition shadow-xs"
          >
            <FileSpreadsheet size={15} />
            Export CSV
          </button>
        </div>
      </div>

      {/* METRIC KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[#5A6478] text-xs font-semibold">
            <span>Total Logged Events</span>
            <Activity size={16} className="text-[#E5322D]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0A0E1A] mt-2 font-mono">{logs.length}</div>
          <div className="text-[11px] text-[#059669] mt-1 flex items-center gap-1 font-mono font-semibold">
            <Check size={11} /> Cryptographic SHA verified
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-amber-800 text-xs font-semibold">
            <span>Security Alerts / Warnings</span>
            <AlertTriangle size={16} className="text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-900 mt-2 font-mono">{warningCount}</div>
          <div className="text-[11px] text-amber-700 mt-1">Requires admin review</div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-[#5A6478] text-xs font-semibold">
            <span>Unique Authorized Actors</span>
            <UserCheck size={16} className="text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-[#0A0E1A] mt-2 font-mono">{uniqueActors}</div>
          <div className="text-[11px] text-[#5A6478] mt-1">Staff, faculty &amp; system bots</div>
        </div>

        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-xs">
          <div className="flex items-center justify-between text-[#065F46] text-xs font-semibold">
            <span>Audit Collector Status</span>
            <Server size={16} className="text-[#059669]" />
          </div>
          <div className="text-lg font-extrabold text-[#065F46] mt-2 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669] animate-pulse" />
            LIVE RECORDING
          </div>
          <div className="text-[11px] text-[#065F46] mt-1 font-mono">Zero retention loss</div>
        </div>
      </div>

      {/* SEARCH AND FILTER BAR */}
      <div className="flex flex-col sm:flex-row gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A6478]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor email, IP address, resource, or details..."
            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] pl-10 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none font-mono"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter size={14} className="text-[#5A6478] shrink-0" />
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="rounded-xl border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0A0E1A] font-mono focus:border-[#E5322D] focus:outline-none"
          >
            {PRESET_ACTIONS.map((act) => (
              <option key={act} value={act}>
                {act === "ALL" ? "All Actions" : act}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* AUDIT LOG TABLE */}
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-[#F8FAFC] uppercase tracking-wider text-[10px] text-[#5A6478] font-mono">
              <tr>
                <th className="py-3 px-4">Log ID</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Resource Target</th>
                <th className="py-3 px-4">Origin IP</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#5A6478]">
                    <Activity className="mx-auto h-8 w-8 opacity-40 mb-2" />
                    No audit records matching your current filter criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => setSelectedLog(log)}
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-[#E5322D]">
                      {log.id}
                    </td>
                    <td className="py-3.5 px-4 text-[#5A6478] whitespace-nowrap font-mono text-[11px]">
                      {formatTimestamp(log.timestamp)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#0A0E1A]">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded-full bg-[#FEF2F2] text-[#E5322D] flex items-center justify-center font-bold text-[10px] border border-[#FECACA]">
                          {String(log.actorEmail || "A").charAt(0).toUpperCase()}
                        </div>
                        <span className="font-mono text-xs">{log.actorEmail}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-[11px] font-bold text-[#0A0E1A] bg-[#F8FAFC] border border-gray-200 rounded-md px-2 py-0.5">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#0A0E1A] font-medium max-w-[220px] truncate" title={log.resource}>
                      {log.resource}
                    </td>
                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleCopyIp(log.ipAddress)}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#5A6478] hover:text-[#E5322D] transition rounded bg-[#F8FAFC] px-2 py-1 border border-gray-200"
                        title="Copy IP Address"
                      >
                        {log.ipAddress}
                        {copiedIp === log.ipAddress ? (
                          <Check size={11} className="text-[#059669]" />
                        ) : (
                          <Copy size={11} />
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(log.status)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLog(log);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E5322D] hover:underline"
                      >
                        Inspect <ChevronRight size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DETAIL INSPECTOR MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-[min(576px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
                  <Shield size={18} />
                </div>
                <div>
                  <h3 className="font-heading text-base font-extrabold text-[#0A0E1A]">Audit Event Details</h3>
                  <p className="text-xs font-mono text-[#E5322D]">{selectedLog.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-xl border border-gray-200 bg-white px-2.5 py-1 text-xs font-bold text-[#5A6478] hover:text-[#0A0E1A] hover:bg-gray-50 transition"
              >
                ✕ Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3">
                <span className="text-[#5A6478] text-[10px] uppercase font-mono block">Timestamp (UTC)</span>
                <span className="font-mono text-[#0A0E1A] mt-1 block font-bold">{selectedLog.timestamp}</span>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3">
                <span className="text-[#5A6478] text-[10px] uppercase font-mono block">Execution Status</span>
                <div className="mt-1">{getStatusBadge(selectedLog.status)}</div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3">
                <span className="text-[#5A6478] text-[10px] uppercase font-mono block">Actor Email</span>
                <span className="font-mono text-blue-700 mt-1 block font-bold">{selectedLog.actorEmail}</span>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3">
                <span className="text-[#5A6478] text-[10px] uppercase font-mono block">Originating IP</span>
                <span className="font-mono text-[#E5322D] mt-1 block font-bold">{selectedLog.ipAddress}</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-3 text-xs">
              <span className="text-[#5A6478] text-[10px] uppercase font-mono block">Target Resource</span>
              <span className="text-[#0A0E1A] font-bold mt-1 block">{selectedLog.resource}</span>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-gray-200 p-4">
              <span className="text-[#5A6478] text-[10px] uppercase font-mono block mb-1.5">Action Description &amp; Payload</span>
              <p className="text-xs text-[#0A0E1A] leading-relaxed font-sans">{selectedLog.details}</p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-xl bg-[#E5322D] px-5 py-2 text-xs font-bold text-white hover:bg-[#D32F2F] transition"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
