import React, { useState, useEffect, useRef } from "react";
import WhatsAppChooserModal from '../components/WhatsAppChooserModal';
import { useTheme } from "../context/ThemeContext";
import { leadAPI } from "../api/lead";
import { useNavigate } from "react-router-dom";
import {
  Users, Phone, Mail, RefreshCw, AlertCircle,
  ChevronLeft, ChevronRight, Eye, UserCheck,
  Search, LayoutGrid, Table2, TrendingUp,
  PhoneCall, MessageCircle, Tag, X, FileText, Send, Calendar, Upload, ArrowRight, Truck, Plus, Star, CheckCircle2, Edit, ChevronDown, Check,
  MapPin
} from "lucide-react";
import { toast } from "sonner";

const STATUS_OPTS = ["all","new","assigned","interested","in_process","converted","closed","not_interested","call_done"];

const priorityConfig = {
  high:   { bg: "#fee2e2", color: "#b91c1c", border: "#fca5a5" },
  medium: { bg: "#fef3c7", color: "#b45309", border: "#fcd34d" },
  low:    { bg: "#d1fae5", color: "#065f46", border: "#6ee7b7" },
};
const statusConfig = {
  new:            { bg: "#f5f3ff", color: "#6d28d9", border: "#ddd6fe" },
  assigned:       { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
  interested:     { bg: "#ecfdf5", color: "#065f46", border: "#6ee7b7" },
  in_process:     { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
  converted:      { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
  closed:         { bg: "#f9fafb", color: "#374151", border: "#e5e7eb" },
  not_interested: { bg: "#fef2f2", color: "#991b1b", border: "#fecaca" },
  call_done:      { bg: "#e0f2fe", color: "#0369a1", border: "#bae6fd" },
};

const StatusBadge = ({ status }) => {
  const cfg = statusConfig[status?.toLowerCase()] || statusConfig.new;
  return (
    <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase border whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.color, borderColor: cfg.border }}>
      {status?.replace("_", " ") || "—"}
    </span>
  );
};

const PriorityBadge = ({ priority }) => {
  const cfg = priorityConfig[priority?.toLowerCase()] || priorityConfig.medium;
  return (
    <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase border whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.color, borderColor: cfg.border }}>
      {priority || "medium"}
    </span>
  );
};

export default function AssignedLeads() {
  const { themeColors: c } = useTheme();
  const navigate = useNavigate();
  const isDark = c.mode === "dark";

  const [leads, setLeads]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [page, setPage]       = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal]     = useState(0);
  const [search, setSearch]   = useState("");
  const [status, setStatus]   = useState("all");
  const [selectedTags, setSelectedTags] = useState([]);
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState("");
  const tagDropdownRef = useRef(null);

  const [dateFilter, setDateFilter]             = useState("");
  const [view, setView]       = useState("table");
  const [callTab, setCallTab] = useState("pending");
  const [waModalLead, setWaModalLead] = useState(null);

  const [remarkModal, setRemarkModal]   = useState(false);
  const [remarkLead, setRemarkLead]     = useState(null);
  const [remarkForm, setRemarkForm] = useState({ note: "", followUpDate: "", status: "" });
  const [addingRemark, setAddingRemark] = useState(false);

  const [docModal, setDocModal]         = useState(false);
  const [docLead, setDocLead]           = useState(null);
  const [docFile, setDocFile]           = useState(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [transferModal, setTransferModal]   = useState(false);
  const [transferLead, setTransferLead]     = useState(null);
  const [transferring, setTransferring]     = useState(false);

  const [meetingModal, setMeetingModal]   = useState(false);
  const [meetingLead, setMeetingLead]     = useState(null);
  const [meetingForm, setMeetingForm] = useState({ title: "", date: "", notes: "" });
  const [schedulingMeeting, setSchedulingMeeting] = useState(false);

  const [addLeadModal, setAddLeadModal] = useState(false);
  const [salesUsers, setSalesUsers]     = useState([]);
  const [settings, setSettings]         = useState({ leadSources: [], leadTags: [], priorities: [] });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [addLeadForm, setAddLeadForm]   = useState({ name: "", phone: "", email: "", address: "", source: "", priority: "medium", assignedTo: "", remark: "", tags: [] });
  const [addingLead, setAddingLead]     = useState(false);

  const PAGE_SIZE = 50;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target)) {
        setTagDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [tabCounts, setTabCounts] = useState({ pending: 0, done: 0, total: 0 });

  const fetchTabCounts = async () => {
    try {
      const [pendingRes, doneRes] = await Promise.allSettled([
        leadAPI.getAllLeads({ limit: 1, isCallDone: "false" }),
        leadAPI.getAllLeads({ limit: 1, isCallDone: "true" })
      ]);
      const pending = pendingRes.status === "fulfilled" ? (pendingRes.value?.total || 0) : 0;
      const done = doneRes.status === "fulfilled" ? (doneRes.value?.total || 0) : 0;
      setTabCounts({ pending, done, total: pending + done });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchTabCounts();
  }, []);

  useEffect(() => { fetchLeads(1); }, [status, callTab, dateFilter, selectedTags]);

  const fetchLeads = async (pageNum = page) => {
    try {
      setLoading(true); setError(null);
      const params = { page: pageNum, limit: PAGE_SIZE };
      if (status !== "all") params.status = status;
      if (dateFilter) params.createdAt = dateFilter;
      if (selectedTags.length > 0) params.tag = selectedTags.join(",");
      params.isCallDone = callTab === "done" ? "true" : "false";
      if (search.trim()) params.search = search.trim();

      const [leadsRes, settingsRes] = await Promise.allSettled([
        leadAPI.getAllLeads(params),
        leadAPI.getSettings()
      ]);
      
      if (leadsRes.status === "fulfilled") {
        setLeads(leadsRes.value?.data?.leads || []);
        const fetchedTotal = leadsRes.value?.total || 0;
        setTotal(fetchedTotal);
        setTotalPages(leadsRes.value?.pages || 1);
        setPage(pageNum);

        // Update active tab count
        if (callTab === "pending") {
          setTabCounts(prev => ({ ...prev, pending: fetchedTotal, total: fetchedTotal + prev.done }));
        } else {
          setTabCounts(prev => ({ ...prev, done: fetchedTotal, total: prev.pending + fetchedTotal }));
        }
      } else {
        throw new Error("Failed to load leads");
      }

      if (settingsRes.status === "fulfilled") {
        const s = settingsRes.value?.data?.settings || settingsRes.value?.settings || {};
        setSettings(prev => ({ ...prev, leadTags: s.leadTags || [] }));
      }
    } catch {
      setError("Failed to load leads.");
      toast.error("Failed to load leads.");
    } finally { setLoading(false); }
  };

  const openAddLeadModal = async () => {
    setAddLeadForm({ name: "", phone: "", email: "", address: "", source: "", priority: "medium", assignedTo: "", remark: "", tags: [] });
    setSettings({ leadSources: [], leadTags: [], priorities: [] });
    setSettingsLoading(true);
    setAddLeadModal(true);

    // Settings aur Users alag-alag fetch karo — ek fail ho toh doosra block na ho
    const [settingsRes, usersRes] = await Promise.allSettled([
      leadAPI.getSettings(),
      leadAPI.getSalesUsers(),
    ]);

    // Settings
    if (settingsRes.status === "fulfilled") {
      console.log("settingsRes value:", settingsRes.value);
      const s = settingsRes.value?.data?.settings || settingsRes.value?.settings || {};
      const sources    = s.leadSources || [];
      const tags       = s.leadTags    || [];
      const priorities = s.priorities  || [];
      setSettings({ leadSources: sources, leadTags: tags, priorities });
      setAddLeadForm(f => ({ ...f, source: sources[0] || "", priority: priorities[0] || "" }));
    } else {
      console.error("Settings error:", settingsRes.reason);
    }

    // Sales Users (403 aaye toh quietly ignore karo)
    if (usersRes.status === "fulfilled") {
      setSalesUsers(usersRes.value?.data?.users || usersRes.value?.users || []);
    } else {
      setSalesUsers([]);
    }

    setSettingsLoading(false);
  };

  const handleAddLead = async (e) => {
    e.preventDefault();
    if (!addLeadForm.name.trim() || !addLeadForm.phone.trim()) return toast.error("Name and phone required.");
    setAddingLead(true);
    try {
      const payload = {
        name: addLeadForm.name.trim(),
        phone: addLeadForm.phone.trim(),
        email: addLeadForm.email.trim() || undefined,
        address: addLeadForm.address.trim() || undefined,
        source: addLeadForm.source,
        priority: addLeadForm.priority,
        remark: addLeadForm.remark.trim() || undefined,
        tags: addLeadForm.tags.length > 0 ? addLeadForm.tags : undefined,
        assignedTo: addLeadForm.assignedTo || undefined,
      };
      await leadAPI.createLead(payload);
      toast.success("Lead added successfully!");
      setAddLeadModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add lead.");
    } finally { setAddingLead(false); }
  };

  const openRemarkModal = (lead, e) => {
    e?.stopPropagation();
    setRemarkLead(lead);
    setRemarkForm({ note: "", followUpDate: "", status: "" });
    setRemarkModal(true);
  };

  const openDocModal = (lead, e) => {
    e?.stopPropagation();
    setDocLead(lead);
    setDocFile(null);
    setDocModal(true);
  };

  const openTransferModal = (lead, e) => {
    e?.stopPropagation();
    if (lead.status === "closed") {
      toast.error("Cannot transfer closed leads to accounts!");
      return;
    }
    setTransferLead(lead);
    setTransferModal(true);
  };

  const openStatusModal = (lead, e) => {
    e?.stopPropagation();
    setStatusLead(lead);
    setNewStatus(lead.status);
    setStatusModal(true);
  };

  const handleAddRemark = async (e) => {
    e.preventDefault();
    if (!remarkForm.note.trim()) return toast.error("Note is required.");
    setAddingRemark(true);
    try {
      const payload = {
        note: remarkForm.note.trim(),
        ...(remarkForm.status && { status: remarkForm.status }),
        ...(remarkForm.followUpDate && {
          followUpDate: new Date(remarkForm.followUpDate).toISOString(),
        }),
      };
      await leadAPI.addRemark(remarkLead._id, payload);
      toast.success("Remark added successfully!");
      setRemarkModal(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add remark.");
    } finally {
      setAddingRemark(false);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docFile) return toast.error("Please select a file.");
    setUploadingDoc(true);
    try {
      await leadAPI.uploadSaleDocuments(docLead._id, docFile);
      toast.success("Sale documents uploaded successfully!");
      setDocModal(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to upload documents.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (transferLead?.status === "closed") {
      toast.error("Cannot transfer closed leads to accounts!");
      setTransferModal(false);
      return;
    }
    setTransferring(true);
    try {
      await leadAPI.transferToAccounts(transferLead._id);
      toast.success("Lead transferred to accounts successfully!");
      setTransferModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to transfer lead.");
    } finally {
      setTransferring(false);
    }
  };

  const openMeetingModal = (lead, e) => {
    e?.stopPropagation();
    setMeetingLead(lead);
    setMeetingForm({ title: "", date: "", notes: "" });
    setMeetingModal(true);
  };

  const handleScheduleMeeting = async (e) => {
    e.preventDefault();
    if (!meetingForm.title || !meetingForm.date) return toast.error("Title and date required.");
    setSchedulingMeeting(true);
    try {
      const dateObj = new Date(meetingForm.date);
      const payload = {
        note: `[Meeting] ${meetingForm.title}${meetingForm.notes ? " - " + meetingForm.notes : ""}`,
        followUpDate: dateObj.toISOString(),
        tags: ["Meeting Scheduled"],
      };
      await leadAPI.addRemark(meetingLead._id, payload);
      toast.success("Meeting scheduled successfully!");
      setMeetingModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to schedule meeting.");
    } finally {
      setSchedulingMeeting(false);
    }
  };

  const [statusModal, setStatusModal]       = useState(false);
  const [statusLead, setStatusLead]         = useState(null);
  const [newStatus, setNewStatus]           = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!newStatus || newStatus === statusLead.status) {
      return toast.error("Please select a different status.");
    }
    setUpdatingStatus(true);
    try {
      await leadAPI.updateLead(statusLead._id, { status: newStatus });
      toast.success("Lead status updated successfully!");
      setStatusModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMarkCallDone = async (lead, e) => {
    e?.stopPropagation();
    try {
      await leadAPI.updateLead(lead._id, { isCallDone: true });
      toast.success("Lead marked as call done!");
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to mark call done.");
    }
  };

  const [priorityModal, setPriorityModal]       = useState(false);
  const [priorityLead, setPriorityLead]         = useState(null);
  const [newPriority, setNewPriority]           = useState("");
  const [updatingPriority, setUpdatingPriority] = useState(false);

  const openPriorityModal = (lead, e) => {
    e?.stopPropagation();
    setPriorityLead(lead);
    setNewPriority(lead.priority || "medium");
    setPriorityModal(true);
  };

  const handleUpdatePriority = async (e) => {
    e.preventDefault();
    if (!newPriority || newPriority === priorityLead.priority) {
      return toast.error("Please select a different priority.");
    }
    setUpdatingPriority(true);
    try {
      await leadAPI.updateLead(priorityLead._id, { priority: newPriority });
      toast.success("Lead priority updated successfully!");
      setPriorityModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update priority.");
    } finally {
      setUpdatingPriority(false);
    }
  };

  const [editModal, setEditModal]       = useState(false);
  const [editLead, setEditLead]         = useState(null);
  const [editForm, setEditForm]         = useState({
    name: "", phone: "", email: "", address: "", city: "", state: "", pinCode: "", source: "", status: "new", priority: "medium", tags: ""
  });
  const [updatingLead, setUpdatingLead] = useState(false);

  const openEditModal = (lead, e) => {
    e?.stopPropagation();
    setEditLead(lead);
    setEditForm({
      name: lead.name || "",
      phone: lead.phone || "",
      email: lead.email || "",
      address: lead.address || "",
      city: lead.city || "",
      state: lead.state || "",
      pinCode: lead.pinCode || "",
      source: lead.source || "",
      status: lead.status || "new",
      priority: lead.priority || "medium",
      tags: Array.isArray(lead.tags) ? lead.tags.join(", ") : (lead.tags || ""),
    });
    setEditModal(true);
  };

  const handleUpdateLead = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim() || !editForm.phone.trim()) {
      return toast.error("Name and Phone are required.");
    }
    setUpdatingLead(true);
    try {
      const payload = {
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        email: editForm.email.trim(),
        address: editForm.address.trim(),
        city: editForm.city.trim(),
        state: editForm.state.trim(),
        pinCode: editForm.pinCode.trim(),
        source: editForm.source.trim(),
        status: editForm.status,
        priority: editForm.priority,
        tags: editForm.tags ? editForm.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
      };
      await leadAPI.updateLead(editLead._id, payload);
      toast.success("Lead updated successfully!");
      setEditModal(false);
      fetchLeads();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update lead.");
    } finally {
      setUpdatingLead(false);
    }
  };

  const handleSearch = (e) => {
    setSearch(e.target.value);
  };

  const handleSearchSubmit = (e) => {
    if (e.key === "Enter" || e.type === "click") {
      fetchLeads(1);
    }
  };

  // No client-side filter needed — all filters are server-side
  const paginated = leads;

  const stats = [
    { label: "Pending Calls", value: tabCounts.pending, color: "#f59e0b", bg: "#fef3c7", icon: PhoneCall },
    { label: "Call Done",     value: tabCounts.done,    color: "#10b981", bg: "#d1fae5", icon: CheckCircle2 },
    { label: "Total Assigned", value: tabCounts.total || total, color: c.primary, bg: `${c.primary}12`, icon: Users },
    { label: "Page",          value: `${page}/${totalPages}`, color: "#6b7280", bg: "#f9fafb", icon: RefreshCw },
  ];

  const inputSt = { backgroundColor: c.background, color: c.text, borderColor: c.border };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
      <div className="w-10 h-10 rounded-full border-4 border-t-transparent animate-spin"
        style={{ borderColor: c.border, borderTopColor: c.primary }} />
      <p className="text-sm font-semibold" style={{ color: c.textSecondary }}>Loading leads…</p>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
      <AlertCircle size={40} color="#dc2626" />
      <p style={{ color: c.text }}>{error}</p>
      <button onClick={fetchLeads} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white"
        style={{ backgroundColor: c.primary }}>
        <RefreshCw size={14} className="inline mr-2" /> Retry
      </button>
    </div>
  );

  return (
    <div className="w-full pb-20 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2" style={{ color: c.text }}>
            <UserCheck size={26} style={{ color: c.primary }} /> Assigned Leads
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: c.textSecondary }}>
            {callTab === "pending"
              ? `${total} pending call leads waiting (${tabCounts.total || total} total leads assigned to you)`
              : `${total} completed call leads (${tabCounts.total || total} total leads assigned to you)`}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={openAddLeadModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: c.primary, color: "#fff" }}>
            <Plus size={15} /> Add Lead
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map(({ label, value, color, bg, icon: Icon }) => (
          <div key={label}
            className="rounded-2xl border p-4 flex flex-col gap-1 hover:-translate-y-0.5 transition-all shadow-sm"
            style={{ backgroundColor: isDark ? c.surface : bg, borderColor: c.border }}>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: isDark ? c.textSecondary : color }}>{label}</p>
              <Icon size={14} style={{ color, opacity: 0.7 }} />
            </div>
            <p className="text-3xl font-black" style={{ color: isDark ? c.text : color }}>{value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-3 mb-2">
        <button onClick={() => setCallTab("pending")}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all border cursor-pointer"
          style={{
            backgroundColor: callTab === "pending" ? c.primary : "transparent",
            color: callTab === "pending" ? "#fff" : c.textSecondary,
            borderColor: callTab === "pending" ? c.primary : c.border
          }}>
          <PhoneCall size={15} />
          Pending Calls ({tabCounts.pending})
        </button>
        <button onClick={() => setCallTab("done")}
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all border cursor-pointer"
          style={{
            backgroundColor: callTab === "done" ? c.primary : "transparent",
            color: callTab === "done" ? "#fff" : c.textSecondary,
            borderColor: callTab === "done" ? c.primary : c.border
          }}>
          <CheckCircle2 size={15} />
          Call Done ({tabCounts.done})
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 p-4 rounded-2xl border"
        style={{ backgroundColor: c.surface, borderColor: c.border }}>
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: c.textSecondary }} />
          <input value={search} onChange={e => { setSearch(e.target.value); if (e.target.value === "") fetchLeads(1); }}
            onKeyDown={e => e.key === "Enter" && fetchLeads(1)}
            placeholder="Search by name, phone, email... (press Enter)"
            className="w-full pl-9 pr-8 py-2.5 rounded-xl border text-sm outline-none"
            style={inputSt} />
          {search && (
            <button onClick={() => { setSearch(""); fetchLeads(1); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:opacity-80"
              style={{ color: c.textSecondary }}>
              <X size={14} />
            </button>
          )}
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value); }}
          className="px-4 py-2.5 rounded-xl border text-sm font-semibold outline-none"
          style={inputSt}>
          {STATUS_OPTS.map(s => (
            <option key={s} value={s}>{s === "all" ? "All Status" : s.replace("_", " ").toUpperCase()}</option>
          ))}
        </select>
        {settings.leadTags?.length > 0 && (
          <div className="relative" ref={tagDropdownRef}>
            <button
              type="button"
              onClick={() => setTagDropdownOpen(!tagDropdownOpen)}
              className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all min-w-[145px] cursor-pointer"
              style={{
                ...inputSt,
                borderColor: selectedTags.length > 0 ? c.primary : c.border,
                backgroundColor: selectedTags.length > 0 && isDark ? `${c.primary}15` : (selectedTags.length > 0 ? `${c.primary}08` : inputSt.backgroundColor),
              }}
            >
              <div className="flex items-center gap-1.5 truncate">
                <Tag size={13} style={{ color: selectedTags.length > 0 ? c.primary : c.textSecondary }} />
                <span className="truncate" style={{ color: selectedTags.length > 0 ? c.primary : c.text }}>
                  {selectedTags.length === 0
                    ? "ALL TAGS"
                    : selectedTags.length === 1
                    ? selectedTags[0].toUpperCase()
                    : `${selectedTags.length} TAGS`}
                </span>
              </div>
              <ChevronDown size={14} className={`transition-transform duration-200 shrink-0 ${tagDropdownOpen ? "rotate-180" : ""}`} style={{ color: c.textSecondary }} />
            </button>

            {tagDropdownOpen && (
              <div
                className="absolute left-0 top-full mt-2 w-64 max-h-80 rounded-2xl border shadow-2xl z-50 flex flex-col overflow-hidden"
                style={{ backgroundColor: c.surface, borderColor: c.border }}
              >
                {/* Header with Search & Reset */}
                <div className="p-2.5 border-b flex flex-col gap-2" style={{ borderColor: c.border }}>
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: c.textSecondary }}>
                      Filter by Tags ({selectedTags.length})
                    </span>
                    {selectedTags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => { setSelectedTags([]); setPage(1); }}
                        className="text-[10px] font-bold text-red-500 hover:underline cursor-pointer"
                      >
                        Reset All
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search tags..."
                      value={tagSearch}
                      onChange={e => setTagSearch(e.target.value)}
                      className="w-full pl-7 pr-6 py-1.5 text-xs rounded-lg border outline-none font-medium"
                      style={inputSt}
                    />
                    <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2" style={{ color: c.textSecondary }} />
                    {tagSearch && (
                      <button type="button" onClick={() => setTagSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer">
                        <X size={11} style={{ color: c.textSecondary }} />
                      </button>
                    )}
                  </div>
                </div>

                {/* List of tag checkboxes */}
                <div className="overflow-y-auto p-1.5 space-y-0.5 flex-1 max-h-52">
                  <button
                    type="button"
                    onClick={() => { setSelectedTags([]); setPage(1); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer"
                    style={{
                      backgroundColor: selectedTags.length === 0 ? (isDark ? `${c.primary}20` : `${c.primary}10`) : "transparent",
                      color: selectedTags.length === 0 ? c.primary : c.text,
                    }}
                  >
                    <span>ALL TAGS</span>
                    {selectedTags.length === 0 && <CheckCircle2 size={13} style={{ color: c.primary }} />}
                  </button>

                  {settings.leadTags
                    .filter(t => t.toLowerCase().includes(tagSearch.toLowerCase()))
                    .map(t => {
                      const isSelected = selectedTags.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setSelectedTags(prev => {
                              const next = isSelected ? prev.filter(item => item !== t) : [...prev, t];
                              return next;
                            });
                            setPage(1);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer"
                          style={{
                            backgroundColor: isSelected ? (isDark ? `${c.primary}20` : `${c.primary}10`) : "transparent",
                            color: isSelected ? c.primary : c.text,
                          }}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <div
                              className="w-3.5 h-3.5 rounded border flex items-center justify-center transition-all shrink-0"
                              style={{
                                borderColor: isSelected ? c.primary : c.border,
                                backgroundColor: isSelected ? c.primary : "transparent",
                              }}
                            >
                              {isSelected && <Check size={10} color="#fff" strokeWidth={3} />}
                            </div>
                            <span className="truncate">{t.toUpperCase()}</span>
                          </div>
                          {isSelected && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ backgroundColor: `${c.primary}25`, color: c.primary }}>
                              Selected
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}
        <input 
          type="date"
          value={dateFilter}
          onChange={e => { setDateFilter(e.target.value); }}
          className="px-4 py-2.5 rounded-xl border text-sm font-semibold outline-none w-full sm:w-auto min-w-[140px]"
          style={{ ...inputSt, cursor: "pointer" }}
        />
        <div className="flex gap-1 p-1 rounded-xl border" style={{ backgroundColor: c.background, borderColor: c.border }}>
          {[["table", "Table", Table2], ["card", "Cards", LayoutGrid]].map(([v, label, Icon]) => (
            <button key={v} onClick={() => setView(v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
              style={{
                backgroundColor: view === v ? c.surface : "transparent",
                color: view === v ? c.primary : c.textSecondary,
                border: view === v ? `1px solid ${c.border}` : "1px solid transparent",
              }}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>

      {paginated.length === 0 && (
        <div className="py-20 text-center rounded-2xl border" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <Users size={40} className="mx-auto mb-3" style={{ color: c.textSecondary }} />
          <p className="font-bold text-lg" style={{ color: c.text }}>No leads found</p>
          <p className="text-sm mt-1" style={{ color: c.textSecondary }}>Try adjusting your search or filter</p>
        </div>
      )}

      {paginated.length > 0 && view === "table" && (
        <div className="rounded-2xl border overflow-hidden" style={{ backgroundColor: c.surface, borderColor: c.border }}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1200px]">
              <thead>
                <tr style={{ backgroundColor: isDark ? `${c.background}99` : `${c.background}80`, borderBottom: `1px solid ${c.border}` }}>
                  {[["#",""], "Name","Phone","Email","Source","Status","Priority","Assigned To","Created At","Actions"].map((h,i) => (
                    <th key={i} className="px-4 py-3.5 text-[11px] font-black uppercase tracking-wider whitespace-nowrap"
                      style={{ color: c.textSecondary }}>{typeof h === 'string' ? h : h[0]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((lead, idx) => (
                  <tr key={lead._id}
                    className="border-b transition-colors duration-150 cursor-pointer"
                    style={{ borderColor: c.border }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = isDark ? `${c.primary}10` : `${c.primary}06`}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = "transparent"}
                    onClick={() => navigate(`/lead-details/${lead._id}`)}>

                    <td className="px-4 py-3 text-xs font-bold" style={{ color: c.textSecondary }}>
                      {(page - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-black" style={{ color: c.text }}>{lead.name || "—"}</p>
                        {lead.isReassigned && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-orange-500 text-white tracking-wide uppercase">
                            REASSIGNED
                          </span>
                        )}
                      </div>
                      {(lead.city || lead.state || lead.pinCode || lead.address) && (
                        <p className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 mt-0.5">
                          <MapPin size={11} className="shrink-0" />
                          {lead.city || lead.address} {lead.state ? `, ${lead.state}` : ''} {lead.pinCode ? `(${lead.pinCode})` : ''}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                      <a href={`tel:${lead.phone}`}
                        className="flex items-center gap-1.5 text-sm font-semibold hover:underline"
                        style={{ color: c.text }}>
                        <Phone size={12} color="#10b981" /> {lead.phone || "—"}
                      </a>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-sm truncate max-w-[150px]" style={{ color: c.textSecondary }}>{lead.email || "—"}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs font-semibold" style={{ color: c.textSecondary }}>{lead.source || "—"}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap"><StatusBadge status={lead.status} /></td>
                    <td className="px-4 py-3 whitespace-nowrap"><PriorityBadge priority={lead.priority} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {lead.assignedTo ? (
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0"
                            style={{ backgroundColor: "#ede9fe", color: "#7c3aed" }}>
                            {lead.assignedTo?.name?.[0]?.toUpperCase() || "U"}
                          </div>
                          <span className="text-xs font-semibold truncate max-w-[90px]" style={{ color: c.text }}>
                            {lead.assignedTo?.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs italic" style={{ color: c.textSecondary }}>Unassigned</span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {lead.createdAt ? (
                        <div>
                          <p className="text-xs font-bold" style={{ color: c.text }}>
                            {new Date(lead.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                          </p>
                          <p className="text-[11px]" style={{ color: c.textSecondary }}>
                            {new Date(lead.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                          </p>
                        </div>
                      ) : <span className="text-xs" style={{ color: c.textSecondary }}>—</span>}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center gap-1">
                        <button onClick={() => navigate(`/lead-details/${lead._id}`)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#f5f3ff", borderColor: "#ddd6fe", color: "#7c3aed" }}
                          title="View Details">
                          <Eye size={13} />
                        </button>
                        <button onClick={e => openEditModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#eff6ff", borderColor: "#bfdbfe", color: "#2563eb" }}
                          title="Edit Lead">
                          <Edit size={13} />
                        </button>
                        <button onClick={e => openStatusModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#eef2ff", borderColor: "#c7d2fe", color: "#4338ca" }}
                          title="Update Status">
                          <Tag size={13} />
                        </button>
                        <button onClick={e => openPriorityModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#fef3c7", borderColor: "#fcd34d", color: "#b45309" }}
                          title="Update Priority">
                          <Star size={13} />
                        </button>
                        <button onClick={e => openRemarkModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#fffbeb", borderColor: "#fcd34d", color: "#b45309" }}
                          title="Add Remark">
                          <FileText size={13} />
                        </button>
                        <button onClick={e => openDocModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#f0fdf4", borderColor: "#86efac", color: "#16a34a" }}
                          title="Sale Documents">
                          <Upload size={13} />
                        </button>
                        <button onClick={e => { e.stopPropagation(); navigate(`/delivery/${lead._id}`); }}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#fef3c7", borderColor: "#fed7aa", color: "#b45309" }}
                          title="Manage Delivery">
                          <Truck size={13} />
                        </button>
                        <button onClick={e => openMeetingModal(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#fef3c7", borderColor: "#fed7aa", color: "#b45309" }}
                          title="Schedule Meeting">
                          <Calendar size={13} />
                        </button>
                        <a href={`tel:${lead.phone}`}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#eff6ff", borderColor: "#bfdbfe", color: "#2563eb" }}
                          title="Call">
                          <PhoneCall size={13} />
                        </a>
                        <button onClick={e => handleMarkCallDone(lead, e)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ backgroundColor: "#e0f2fe", borderColor: "#bae6fd", color: "#0369a1" }}
                          title="Mark Call Done">
                          <CheckCircle2 size={13} />
                        </button>
                        {lead.integrations?.whatsappLink && (
                          <button onClick={() => setWaModalLead(lead)}
                            className="p-2 rounded-lg border transition-all hover:scale-105"
                            style={{ backgroundColor: "#f0fdf4", borderColor: "#bbf7d0", color: "#16a34a" }}
                            title="WhatsApp">
                            <MessageCircle size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {paginated.length > 0 && view === "card" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginated.map(lead => {
            const pCfg = priorityConfig[lead.priority?.toLowerCase()] || priorityConfig.medium;
            return (
              <div key={lead._id}
                className="rounded-2xl border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer"
                style={{ backgroundColor: c.surface, borderColor: c.border }}
                onClick={() => navigate(`/lead-details/${lead._id}`)}>
                <div className="h-1.5 w-full" style={{ backgroundColor: pCfg.color }} />
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap"><p className="font-black text-base truncate" style={{ color: c.text }}>{lead.name}</p>{lead.isReassigned && (<span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-orange-500 text-white tracking-wide uppercase">REASSIGNED</span>)}</div>
                      <p className="text-xs" style={{ color: c.textSecondary }}>{lead.source || "—"}</p>
                      {(lead.city || lead.state || lead.pinCode || lead.address) && (
                        <p className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 mt-0.5">
                          <MapPin size={11} className="shrink-0" />
                          {lead.city || lead.address} {lead.state ? `, ${lead.state}` : ''} {lead.pinCode ? `(${lead.pinCode})` : ''}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={lead.status} />
                  </div>
                  <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: c.text }}>
                    <Phone size={12} color="#10b981" /> {lead.phone}
                  </p>
                  {lead.email && (
                    <p className="flex items-center gap-2 text-xs truncate" style={{ color: c.textSecondary }}>
                      <Mail size={12} /> {lead.email}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: c.border }}>
                    <PriorityBadge priority={lead.priority} />
                    {lead.assignedTo && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black"
                          style={{ backgroundColor: "#ede9fe", color: "#7c3aed" }}>
                          {lead.assignedTo?.name?.[0]?.toUpperCase()}
                        </div>
                        <span className="text-xs font-semibold" style={{ color: c.textSecondary }}>
                          {lead.assignedTo?.name}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2" onClick={e => e.stopPropagation()}>
                    <button onClick={() => navigate(`/lead-details/${lead._id}`)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: `${c.primary}12`, borderColor: `${c.primary}30`, color: c.primary }}>
                      <Eye size={12} /> View
                    </button>
                    <button onClick={e => openEditModal(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#eff6ff", borderColor: "#bfdbfe", color: "#2563eb" }}>
                      <Edit size={12} /> Edit
                    </button>
                    <button onClick={e => openStatusModal(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#eef2ff", borderColor: "#c7d2fe", color: "#4338ca" }}>
                      <Tag size={12} /> Status
                    </button>
                    <button onClick={e => openPriorityModal(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#fef3c7", borderColor: "#fcd34d", color: "#b45309" }}>
                      <Star size={12} /> Priority
                    </button>
                    <button onClick={e => openRemarkModal(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#fffbeb", borderColor: "#fcd34d", color: "#b45309" }}>
                      <FileText size={12} /> Remark
                    </button>
                    <button onClick={e => openMeetingModal(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#fef3c7", borderColor: "#fed7aa", color: "#b45309" }}>
                      <Calendar size={12} /> Meeting
                    </button>
                    <button onClick={e => handleMarkCallDone(lead, e)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold hover:opacity-80 min-w-[70px]"
                      style={{ backgroundColor: "#e0f2fe", borderColor: "#bae6fd", color: "#0369a1" }}>
                      <CheckCircle2 size={12} /> Call Done
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-sm" style={{ color: c.textSecondary }}>
            Page <b style={{ color: c.text }}>{page}</b> of <b style={{ color: c.text }}>{totalPages}</b> — <b style={{ color: c.text }}>{total}</b> total leads
          </p>
          <div className="flex gap-1.5">
            <PageBtn onClick={() => fetchLeads(page - 1)} disabled={page === 1} c={c}>
              <ChevronLeft size={15} />
            </PageBtn>
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              const n = totalPages <= 7 ? i + 1 : Math.max(1, page - 3) + i;
              if (n > totalPages) return null;
              return (
                <button key={n} onClick={() => fetchLeads(n)}
                  className="w-8 h-8 rounded-lg text-xs font-bold transition-all"
                  style={{ backgroundColor: page === n ? c.primary : c.background, color: page === n ? "#fff" : c.text, border: `1px solid ${page === n ? c.primary : c.border}` }}>
                  {n}
                </button>
              );
            })}
            <PageBtn onClick={() => fetchLeads(page + 1)} disabled={page === totalPages} c={c}>
              <ChevronRight size={15} />
            </PageBtn>
          </div>
        </div>
      )}

      {/* STATUS, PRIORITY, REMARK, DOC, TRANSFER MODALS... */}
      {priorityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setPriorityModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#fef3c7", color: "#b45309" }}>
                  <Star size={16} />
                </div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Update Lead Priority</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{priorityLead?.name} · {priorityLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setPriorityModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleUpdatePriority} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-3" style={{ color: c.textSecondary }}>Select New Priority *</label>
                <div className="grid grid-cols-3 gap-3">
                  {Object.keys(priorityConfig).map(p => {
                    const cfg = priorityConfig[p];
                    const isSelected = newPriority === p;
                    return (
                      <button key={p} type="button" onClick={() => setNewPriority(p)} className="flex items-center justify-center gap-2 p-3 rounded-xl border transition-all"
                        style={{ backgroundColor: isSelected ? (isDark ? `${cfg.color}20` : cfg.bg) : c.background, borderColor: isSelected ? cfg.color : c.border, color: isSelected ? cfg.color : c.text, boxShadow: isSelected ? `0 0 0 2px ${cfg.color}25` : "none" }}>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isSelected ? cfg.color : c.border }} />
                        <span className="text-xs font-bold">{p.toUpperCase()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setPriorityModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={updatingPriority || !newPriority} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90" style={{ backgroundColor: "#b45309", color: "#fff" }}>
                  {updatingPriority ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Updating…</> : <><Star size={14} /> Update Priority</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setStatusModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#eef2ff", color: "#4338ca" }}>
                  <Tag size={16} />
                </div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Update Lead Status</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{statusLead?.name} · {statusLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setStatusModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleUpdateStatus} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-3" style={{ color: c.textSecondary }}>Select New Status *</label>
                <div className="grid grid-cols-2 gap-3">
                  {STATUS_OPTS.filter(s => s !== "all" && s !== "call_done" && s !== "converted" && s !== "closed").map(s => {
                    const cfg = statusConfig[s];
                    const isSelected = newStatus === s;
                    return (
                      <button key={s} type="button" onClick={() => setNewStatus(s)} className="flex items-center justify-center gap-2 p-3 rounded-xl border transition-all"
                        style={{ backgroundColor: isSelected ? (isDark ? `${cfg.color}20` : cfg.bg) : c.background, borderColor: isSelected ? cfg.color : c.border, color: isSelected ? cfg.color : c.text, boxShadow: isSelected ? `0 0 0 2px ${cfg.color}25` : "none" }}>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isSelected ? cfg.color : c.border }} />
                        <span className="text-xs font-bold">{s.replace("_", " ").toUpperCase()}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setStatusModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={updatingStatus || !newStatus} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90" style={{ backgroundColor: "#4338ca", color: "#fff" }}>
                  {updatingStatus ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Updating…</> : <><Tag size={14} /> Update Status</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {remarkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && setRemarkModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#fffbeb", color: "#b45309" }}><FileText size={16} /></div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Add Remark</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{remarkLead?.name} · {remarkLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setRemarkModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleAddRemark} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Note / Remark *</label>
                <textarea value={remarkForm.note} onChange={e => setRemarkForm(f => ({ ...f, note: e.target.value }))} rows={4} required placeholder="e.g. Discuss solar panel integration details." className="w-full p-3 rounded-xl border text-sm outline-none resize-none" style={{ backgroundColor: c.background, color: c.text, borderColor: c.border }} autoFocus />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Update Status (Optional)</label>
                <select value={remarkForm.status} onChange={e => setRemarkForm(f => ({ ...f, status: e.target.value }))} className="w-full p-3 rounded-xl border text-sm font-semibold outline-none" style={{ backgroundColor: c.background, color: c.text, borderColor: c.border }}>
                  <option value="">No Change</option>
                  <option value="new">New</option>
                  <option value="assigned">Assigned</option>
                  <option value="interested">Interested</option>
                  <option value="in_process">In Process</option>
                  <option value="converted">Converted</option>
                  <option value="closed">Closed</option>
                  <option value="not_interested">Not Interested</option>
                  <option value="call_done">Call Done</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}><Calendar size={10} className="inline mr-1" />Follow-up Date & Time</label>
                <input type="datetime-local" value={remarkForm.followUpDate} onChange={e => setRemarkForm(f => ({ ...f, followUpDate: e.target.value }))} className="w-full p-3 rounded-xl border text-sm outline-none" style={{ backgroundColor: c.background, color: c.text, borderColor: c.border }} />
              </div>

              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setRemarkModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={addingRemark || !remarkForm.note.trim()} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90" style={{ backgroundColor: "#f59e0b", color: "#fff" }}>
                  {addingRemark ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving…</> : <><Send size={14} /> Add Remark</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {docModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && setDocModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#f0fdf4", color: "#16a34a" }}><Upload size={16} /></div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Sale Documents</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{docLead?.name} · {docLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setDocModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleUploadDocument} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Upload Agreement File *</label>
                <div className="relative">
                  <input type="file" onChange={e => setDocFile(e.target.files?.[0] || null)} required accept="image/*,.pdf,.doc,.docx" className="hidden" id="agreementFile" />
                  <label htmlFor="agreementFile" className="flex items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all hover:opacity-80" style={{ borderColor: c.border, backgroundColor: `${c.primary}05` }}>
                    <Upload size={20} style={{ color: c.primary }} />
                    <div>
                      <p className="text-sm font-bold" style={{ color: c.text }}>{docFile ? docFile.name : "Click to upload file"}</p>
                      <p className="text-[10px]" style={{ color: c.textSecondary }}>PDF, DOC, DOCX, or Images</p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setDocModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={uploadingDoc || !docFile} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90" style={{ backgroundColor: "#16a34a", color: "#fff" }}>
                  {uploadingDoc ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Uploading…</> : <><Send size={14} /> Upload Documents</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {transferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && setTransferModal(false)}>
          <div className="w-full max-w-md rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#f0fdf4", color: "#16a34a" }}><ArrowRight size={16} /></div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Transfer to Accounts</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{transferLead?.name} · {transferLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setTransferModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 rounded-xl border" style={{ backgroundColor: "#f0fdf4", borderColor: "#86efac" }}>
                <p className="text-sm font-semibold" style={{ color: "#16a34a" }}>Transfer this lead to the accounts team for follow-up?</p>
                <p className="text-xs mt-2" style={{ color: c.textSecondary }}>The lead will be moved to accounts department and you'll lose access to manage it.</p>
              </div>

              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button onClick={() => setTransferModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button onClick={handleTransfer} disabled={transferring} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 hover:opacity-90 transition-all" style={{ backgroundColor: "#16a34a", color: "#fff" }}>
                  {transferring ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Transferring…</> : <><Send size={14} /> Transfer</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {addLeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setAddLeadModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl flex flex-col" style={{ backgroundColor: c.surface, maxHeight: '90vh' }}>
            <div className="flex items-center justify-between px-6 py-4 border-b"
              style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${c.primary}18`, color: c.primary }}>
                  <Plus size={16} />
                </div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Add New Lead</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>Fill details to create a new lead</p>
                </div>
              </div>
              <button onClick={() => setAddLeadModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleAddLead} className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Name *</label>
                  <input value={addLeadForm.name} onChange={e => setAddLeadForm(f => ({ ...f, name: e.target.value }))}
                    required placeholder="Full name" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} autoFocus />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Phone *</label>
                  <input value={addLeadForm.phone} onChange={e => setAddLeadForm(f => ({ ...f, phone: e.target.value }))}
                    type="tel" maxLength={10} pattern="[0-9]{10}"
                    required placeholder="10-digit number" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Email</label>
                  <input type="email" value={addLeadForm.email} onChange={e => setAddLeadForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="email@example.com" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Address</label>
                  <input type="text" value={addLeadForm.address} onChange={e => setAddLeadForm(f => ({ ...f, address: e.target.value }))}
                    placeholder="Address" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Source</label>
                  <select value={addLeadForm.source} onChange={e => setAddLeadForm(f => ({ ...f, source: e.target.value }))}
                    className="w-full p-3 rounded-xl border text-sm font-semibold outline-none" style={inputSt}
                    disabled={settingsLoading}>
                    <option value="">{settingsLoading ? "Loading..." : "— Select Source —"}</option>
                    {settings.leadSources.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Priority</label>
                  <select value={addLeadForm.priority} onChange={e => setAddLeadForm(f => ({ ...f, priority: e.target.value }))}
                    className="w-full p-3 rounded-xl border text-sm font-semibold outline-none" style={inputSt}
                    disabled={settingsLoading}>
                    {settingsLoading
                      ? <option>Loading...</option>
                      : settings.priorities.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)
                    }
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-black uppercase tracking-wider" style={{ color: c.textSecondary }}>Tags (Multi-select)</label>
                  {addLeadForm.tags?.length > 0 && (
                    <button type="button" onClick={() => setAddLeadForm(f => ({ ...f, tags: [] }))} className="text-[10px] font-bold text-red-500 hover:underline">
                      Clear ({addLeadForm.tags.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 p-3 rounded-xl border min-h-[48px]" style={{ ...inputSt, borderColor: c.border }}>
                  {settingsLoading
                    ? <span className="text-xs" style={{ color: c.textSecondary }}>Loading tags…</span>
                    : settings.leadTags?.length > 0 ? (
                        settings.leadTags.map(tag => {
                          const selected = (addLeadForm.tags || []).includes(tag);
                          return (
                            <button key={tag} type="button"
                              onClick={() => setAddLeadForm(f => {
                                const cur = f.tags || [];
                                return {
                                  ...f,
                                  tags: selected ? cur.filter(t => t !== tag) : [...cur, tag]
                                };
                              })}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all flex items-center gap-1.5"
                              style={{
                                backgroundColor: selected ? c.primary : c.background,
                                color: selected ? "#fff" : c.textSecondary,
                                borderColor: selected ? c.primary : c.border,
                              }}>
                              {selected && <CheckCircle2 size={11} />}
                              {tag}
                            </button>
                          );
                        })
                      ) : (
                        <span className="text-xs" style={{ color: c.textSecondary }}>No tags available</span>
                      )
                  }
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Remark</label>
                <input value={addLeadForm.remark} onChange={e => setAddLeadForm(f => ({ ...f, remark: e.target.value }))}
                  placeholder="e.g. Initial discussion done" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
              </div>

              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setAddLeadModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={addingLead || !addLeadForm.name.trim() || !addLeadForm.phone.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90"
                  style={{ backgroundColor: c.primary, color: "#fff" }}>
                  {addingLead ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Adding…</> : <><Plus size={14} /> Add Lead</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {meetingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={e => e.target === e.currentTarget && setMeetingModal(false)}>
          <div className="w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden" style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#fef3c7", color: "#b45309" }}><Calendar size={16} /></div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Schedule Meeting</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>{meetingLead?.name} · {meetingLead?.phone}</p>
                </div>
              </div>
              <button onClick={() => setMeetingModal(false)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}><X size={15} /></button>
            </div>

            <form onSubmit={handleScheduleMeeting} className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Meeting Title *</label>
                <input type="text" value={meetingForm.title} onChange={e => setMeetingForm(f => ({ ...f, title: e.target.value }))}
                  required placeholder="e.g. Product Demo, Follow-up Call" className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Date & Time *</label>
                <input type="datetime-local" value={meetingForm.date} onChange={e => setMeetingForm(f => ({ ...f, date: e.target.value }))}
                  required className="w-full p-3 rounded-xl border text-sm outline-none" style={inputSt} />
              </div>

              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider mb-2" style={{ color: c.textSecondary }}>Notes (Optional)</label>
                <textarea value={meetingForm.notes} onChange={e => setMeetingForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Agenda, discussion points, etc." rows={3} className="w-full p-3 rounded-xl border text-sm outline-none resize-none" style={inputSt} />
              </div>

              <div className="flex gap-3 pt-2 border-t" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setMeetingModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-bold border" style={{ borderColor: c.border, color: c.textSecondary }}>Cancel</button>
                <button type="submit" disabled={schedulingMeeting || !meetingForm.title || !meetingForm.date} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90" style={{ backgroundColor: "#b45309", color: "#fff" }}>
                  {schedulingMeeting ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Scheduling…</> : <><Send size={14} /> Schedule Meeting</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ── EDIT LEAD MODAL ── */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={e => e.target === e.currentTarget && setEditModal(false)}>
          <div className="w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            style={{ backgroundColor: c.surface }}>
            <div className="flex items-center justify-between px-6 py-4 border-b shrink-0"
              style={{ borderColor: c.border, backgroundColor: isDark ? `${c.background}99` : `${c.background}70` }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${c.primary}18`, color: c.primary }}>
                  <Edit size={18} />
                </div>
                <div>
                  <h3 className="font-black text-base" style={{ color: c.text }}>Edit Lead</h3>
                  <p className="text-xs" style={{ color: c.textSecondary }}>Update details for {editLead?.name}</p>
                </div>
              </div>
              <button onClick={() => setEditModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-red-100"
                style={{ backgroundColor: "#fee2e2", color: "#dc2626" }}>
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleUpdateLead} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Full Name *</label>
                  <input type="text" value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                    required placeholder="e.g. Rahul Sharma" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Phone Number *</label>
                  <input type="tel" value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))}
                    required placeholder="e.g. 9876543210" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Email Address</label>
                  <input type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="e.g. rahul@example.com" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Source</label>
                  <input type="text" value={editForm.source} onChange={e => setEditForm(f => ({ ...f, source: e.target.value }))}
                    placeholder="e.g. Direct, Google Ads" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>City</label>
                  <input type="text" value={editForm.city} onChange={e => setEditForm(f => ({ ...f, city: e.target.value }))}
                    placeholder="e.g. Lucknow" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>State</label>
                  <input type="text" value={editForm.state} onChange={e => setEditForm(f => ({ ...f, state: e.target.value }))}
                    placeholder="e.g. Uttar Pradesh" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>PIN Code</label>
                  <input type="text" value={editForm.pinCode} onChange={e => setEditForm(f => ({ ...f, pinCode: e.target.value }))}
                    placeholder="e.g. 226001" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Full Address</label>
                  <textarea rows={2} value={editForm.address} onChange={e => setEditForm(f => ({ ...f, address: e.target.value }))}
                    placeholder="e.g. House No., Street, Landmark" className="w-full p-3 rounded-xl border text-sm outline-none resize-none font-medium" style={inputSt} />
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Status</label>
                  <select value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}
                    className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt}>
                    <option value="new">New</option>
                    <option value="assigned">Assigned</option>
                    <option value="interested">Interested</option>
                    <option value="in_process">In Process</option>
                    <option value="converted">Converted</option>
                    <option value="closed">Closed</option>
                    <option value="not_interested">Not Interested</option>
                    <option value="call_done">Call Done</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider mb-1.5" style={{ color: c.textSecondary }}>Priority</label>
                  <select value={editForm.priority} onChange={e => setEditForm(f => ({ ...f, priority: e.target.value }))}
                    className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt}>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-black uppercase tracking-wider" style={{ color: c.textSecondary }}>Tags (Multi-select)</label>
                    {editForm.tags && (
                      <button type="button" onClick={() => setEditForm(f => ({ ...f, tags: "" }))} className="text-[10px] font-bold text-red-500 hover:underline">
                        Clear all
                      </button>
                    )}
                  </div>
                  {settings.leadTags?.length > 0 ? (
                    <div className="flex flex-wrap gap-2 p-3 rounded-xl border min-h-[48px]" style={{ ...inputSt, borderColor: c.border }}>
                      {settings.leadTags.map(tag => {
                        const currentTagsList = editForm.tags
                          ? (Array.isArray(editForm.tags) ? editForm.tags : editForm.tags.split(",").map(t => t.trim()).filter(Boolean))
                          : [];
                        const selected = currentTagsList.includes(tag);
                        return (
                          <button key={tag} type="button"
                            onClick={() => {
                              const nextTags = selected
                                ? currentTagsList.filter(t => t !== tag)
                                : [...currentTagsList, tag];
                              setEditForm(f => ({ ...f, tags: nextTags.join(", ") }));
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all flex items-center gap-1.5"
                            style={{
                              backgroundColor: selected ? c.primary : c.background,
                              color: selected ? "#fff" : c.textSecondary,
                              borderColor: selected ? c.primary : c.border,
                            }}>
                            {selected && <CheckCircle2 size={11} />}
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input type="text" value={editForm.tags} onChange={e => setEditForm(f => ({ ...f, tags: e.target.value }))}
                      placeholder="e.g. Hot Lead, Follow Up, Interested" className="w-full p-3 rounded-xl border text-sm outline-none font-medium" style={inputSt} />
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t shrink-0" style={{ borderColor: c.border }}>
                <button type="button" onClick={() => setEditModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold border hover:opacity-80 transition-all"
                  style={{ borderColor: c.border, color: c.textSecondary }}>
                  Cancel
                </button>
                <button type="submit" disabled={updatingLead || !editForm.name.trim() || !editForm.phone.trim()}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all hover:opacity-90 shadow-md"
                  style={{ backgroundColor: c.primary, color: "#fff" }}>
                  {updatingLead ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving…</>
                  ) : (
                    <><CheckCircle2 size={15} /> Save Changes</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <WhatsAppChooserModal link={waModalLead?.integrations?.whatsappLink} phone={waModalLead?.phone} isOpen={!!waModalLead} onClose={() => setWaModalLead(null)} />
    </div>
  );
}

function PageBtn({ children, onClick, disabled, c }) {
  return (
    <button onClick={onClick} disabled={disabled} className="w-8 h-8 rounded-lg flex items-center justify-center border transition-all disabled:opacity-40" style={{ backgroundColor: c.background, borderColor: c.border, color: c.text }}>
      {children}
    </button>
      
  );
}
