import React, { useState } from "react";
import {
  Users,
  Search,
  RefreshCw,
} from "lucide-react";
import { adminApi } from "../../services/api";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";

export default function UsersWorkspace({
  usersList = [],
  onRefresh = () => {},
  showNotification = () => {},
  currentUser = null,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [updatingUserId, setUpdatingUserId] = useState(null);
  const [demoteConfirmTarget, setDemoteConfirmTarget] = useState(null);

  const handleToggleUserRole = (usr) => {
    const newRole = (usr.role || "USER").toUpperCase() === "ADMIN" ? "USER" : "ADMIN";
    if (usr.id === currentUser?.id && newRole === "USER") {
      setDemoteConfirmTarget(usr);
      return;
    }
    executeRoleChange(usr, newRole);
  };

  const executeRoleChange = async (usr, newRole) => {
    try {
      setUpdatingUserId(usr.id);
      await adminApi.updateUserRole(usr.id, newRole);
      showNotification(`User "${usr.name || usr.username}" is now ${newRole}!`);
      setDemoteConfirmTarget(null);
      onRefresh();
    } catch (err) {
      showNotification(err.response?.data?.message || "Failed to update role", true);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredUsers = usersList.filter((u) => {
    const matchesSearch =
      (u.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (u.college || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "ALL" || (u.role || "USER").toUpperCase() === roleFilter;
    return matchesSearch && matchesRole;
  });

  const adminCount = usersList.filter((u) => (u.role || "USER").toUpperCase() === "ADMIN").length;
  const standardCount = usersList.length - adminCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-xl font-extrabold flex items-center gap-2.5 text-[#0A0E1A]">
            <Users size={22} className="text-[#E5322D]" /> Registered Knights &amp; Role Permissions
          </h2>
          <p className="text-xs mt-0.5 text-[#5A6478]">
            Manage user accounts, assign Administrator privileges, and review college representation.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0A0E1A] hover:bg-gray-50 transition shadow-2xs"
        >
          <RefreshCw size={14} className="text-[#059669]" /> Sync Users List
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#5A6478]">Total Knights Registered</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#0A0E1A]">{usersList.length}</div>
        </div>
        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-purple-700">Platform Administrators</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-purple-950">{adminCount}</div>
        </div>
        <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 shadow-xs">
          <div className="text-[11px] font-bold text-[#065F46]">Standard Competitive Users</div>
          <div className="text-2xl font-extrabold font-mono mt-1 text-[#065F46]">{standardCount}</div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-3 text-[#5A6478]" />
          <input
            type="text"
            placeholder="Search by name, email, or college..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-gray-200 bg-[#F8FAFC] pl-10 pr-4 py-2 text-xs text-[#0A0E1A] placeholder-[#5A6478] focus:border-[#E5322D] focus:bg-white focus:outline-none transition"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {["ALL", "USER", "ADMIN"].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition border ${
                roleFilter === r
                  ? "bg-[#E5322D] border-[#E5322D] text-white"
                  : "bg-[#F8FAFC] border-gray-200 text-[#5A6478] hover:text-[#0A0E1A]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-[#F8FAFC] font-bold uppercase tracking-wider text-[#5A6478]">
              <tr>
                <th className="p-4">User</th>
                <th className="p-4">Email</th>
                <th className="p-4">College / Affiliation</th>
                <th className="p-4">Skill Rating</th>
                <th className="p-4">Current Role</th>
                <th className="p-4 text-right">Switch Authority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#5A6478]">
                    No users found matching search criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((usr) => {
                  const isAdmin = (usr.role || "USER").toUpperCase() === "ADMIN";
                  return (
                    <tr key={usr.id} className="hover:bg-gray-50 transition">
                      <td className="p-4 font-bold text-[#0A0E1A] whitespace-nowrap">{usr.name || usr.username}</td>
                      <td className="p-4 font-mono text-[#5A6478] whitespace-nowrap">{usr.email}</td>
                      <td className="p-4 text-[#5A6478]">{usr.college || "Independent"}</td>
                      <td className="p-4 font-mono font-bold text-[#059669]">{usr.rating || 1000}</td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase border ${
                            isAdmin
                              ? "bg-purple-50 border-purple-200 text-purple-700"
                              : "bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]"
                          }`}
                        >
                          {usr.role || "USER"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUserRole(usr)}
                          disabled={updatingUserId === usr.id}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                            isAdmin
                              ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] hover:bg-emerald-100"
                              : "border-purple-200 bg-purple-50 text-purple-700 hover:bg-purple-100"
                          }`}
                        >
                          Make {isAdmin ? "USER" : "ADMIN"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ENTERPRISE CONFIRM ROLE REVOCATION MODAL */}
      <ConfirmDeleteModal
        isOpen={Boolean(demoteConfirmTarget)}
        onClose={() => setDemoteConfirmTarget(null)}
        onConfirm={() => executeRoleChange(demoteConfirmTarget, "USER")}
        title="Revoke Administrator Role?"
        itemType="Admin Privileges"
        itemId={demoteConfirmTarget?.id}
        itemName={demoteConfirmTarget?.name || demoteConfirmTarget?.username}
        loading={Boolean(updatingUserId)}
        warningMessage="CAUTION: You are revoking your own Administrator authority. Once confirmed, you will immediately lose access to Platform Administration, live tournaments management, problem editing, and proctoring logs."
      />
    </div>
  );
}
