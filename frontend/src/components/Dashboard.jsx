import { useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Activity,
  Users,
  Clock,
  RefreshCw,
  CheckCircle2,
  HeartHandshake,
  AlertTriangle,
  Search,
  MapPin,
  Map as MapIcon,
  List,
  ShieldCheck,
  Plus,
  Download,
  X,
  ArrowUpDown
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

import UserMenu from './UserMenu';
import NeedsMap from './NeedsMap';
import NeedDetailPanel from './NeedDetailPanel';
import GapsTab from './GapsTab';
import VolunteersTab from './VolunteersTab';

const SKILLS = [
  'food',
  'cooking',
  'water',
  'plumbing',
  'medical',
  'first_aid',
  'shelter',
  'construction',
  'education',
  'teaching',
  'driving',
  'logistics'
];

const CATEGORY_ICONS = {
  food: '🍱',
  cooking: '🍳',
  water: '💧',
  plumbing: '🔧',
  medical: '🏥',
  first_aid: '🩹',
  shelter: '🏠',
  construction: '🏗️',
  education: '📚',
  teaching: '🧑‍🏫',
  driving: '🚗',
  logistics: '📦',
  other: '📋'
};

const STAT_CARDS = [
  {
    key: 'total_needs',
    label: 'Total Reported',
    icon: Activity,
    iconBg: 'bg-slate-100 dark:bg-slate-700/70',
    iconColor: 'text-slate-700 dark:text-slate-200',
    valueColor: 'text-gray-900 dark:text-white'
  },
  {
    key: 'resolved_needs',
    label: 'Needs Resolved',
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50 dark:bg-emerald-900/40',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    valueColor: 'text-emerald-700 dark:text-emerald-300'
  },
  {
    key: 'people_helped',
    label: 'People Helped',
    icon: HeartHandshake,
    iconBg: 'bg-indigo-50 dark:bg-indigo-900/40',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
    valueColor: 'text-indigo-700 dark:text-indigo-300'
  },
  {
    key: 'volunteers_deployed',
    label: 'Vols Deployed',
    icon: Users,
    iconBg: 'bg-amber-50 dark:bg-amber-900/40',
    iconColor: 'text-amber-600 dark:text-amber-400',
    valueColor: 'text-amber-700 dark:text-amber-300'
  }
];

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case 'open':
      return 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60';
    case 'assigned':
      return 'bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600';
    case 'confirmed':
      return 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200/70 dark:border-blue-800/60';
    case 'closed':
      return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60';
    default:
      return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-600';
  }
};

const Dashboard = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('needs'); // 'needs' | 'gaps' | 'volunteers'
  const [mobileView, setMobileView] = useState('list');
  const [selectedNeedId, setSelectedNeedId] = useState(null);
  const [sseStatus, setSseStatus] = useState('connecting');

  // Filter & Sort States
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('all'); // 'all' | 'high' | 'med' | 'low'
  const [sortBy, setSortBy] = useState('urgency'); // 'urgency' | 'newest' | 'people' | 'reports'

  const { data: needs = [], isFetching: loadingNeeds } = useQuery({
    queryKey: ['needs'],
    queryFn: async () => {
      const res = await api.get('/api/needs');
      return res.data.data || [];
    }
  });

  const { data: stats = {}, isFetching: loadingStats } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const res = await api.get('/api/needs/stats');
      return res.data.data || {};
    }
  });

  const { data: gaps = [] } = useQuery({
    queryKey: ['gaps'],
    queryFn: async () => {
      const res = await api.get('/api/needs/gaps');
      return res.data.data || [];
    }
  });

  const refreshAll = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['needs'] });
    queryClient.invalidateQueries({ queryKey: ['stats'] });
    queryClient.invalidateQueries({ queryKey: ['gaps'] });
    queryClient.invalidateQueries({ queryKey: ['volunteers'] });
  }, [queryClient]);

  useRealtimeEvents(refreshAll, true, setSseStatus);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    Boolean(categoryFilter) ||
    Boolean(statusFilter) ||
    urgencyFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('');
    setStatusFilter('');
    setUrgencyFilter('all');
  };

  const filteredNeeds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = needs.filter((n) => {
      const matchesStatus = statusFilter ? n.status === statusFilter : true;
      const matchesCat = categoryFilter ? n.category === categoryFilter : true;
      const matchesUrgency =
        urgencyFilter === 'all'
          ? true
          : urgencyFilter === 'high'
          ? n.urgency_score >= 8
          : urgencyFilter === 'med'
          ? n.urgency_score >= 5 && n.urgency_score < 8
          : n.urgency_score < 5;
      const matchesSearch =
        !q ||
        (n.location_text || '').toLowerCase().includes(q) ||
        (n.description || '').toLowerCase().includes(q) ||
        (n.category || '').toLowerCase().includes(q);
      return matchesStatus && matchesCat && matchesUrgency && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at);
      if (sortBy === 'people') return (b.people_affected || 0) - (a.people_affected || 0);
      if (sortBy === 'reports') return (b.report_count || 1) - (a.report_count || 1);
      // default: urgency then newest
      if (b.urgency_score !== a.urgency_score) return b.urgency_score - a.urgency_score;
      return new Date(b.created_at) - new Date(a.created_at);
    });
  }, [needs, statusFilter, categoryFilter, urgencyFilter, searchQuery, sortBy]);

  const selectedNeed = useMemo(
    () => needs.find((n) => n.id === selectedNeedId),
    [needs, selectedNeedId]
  );

  const resolutionRate = useMemo(() => {
    const total = Number(stats.total_needs) || 0;
    const resolved = Number(stats.resolved_needs) || 0;
    return total > 0 ? Math.round((resolved / total) * 100) : 0;
  }, [stats.total_needs, stats.resolved_needs]);

  const handleExportCSV = () => {
    if (filteredNeeds.length === 0) {
      toast.error('No needs to export');
      return;
    }
    const headers = [
      'ID',
      'Category',
      'Urgency',
      'Status',
      'Location',
      'People Affected',
      'Report Count',
      'Source',
      'Description',
      'Created At'
    ];
    const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredNeeds.map((n) =>
      [
        n.id,
        n.category,
        n.urgency_score,
        n.status,
        n.location_text,
        n.people_affected,
        n.report_count || 1,
        n.source_channel,
        n.description,
        n.created_at
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relief-needs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredNeeds.length} needs to CSV`);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-50 dark:bg-gray-950 overflow-hidden text-gray-900 dark:text-gray-100 transition-colors">
      {/* Header & KPI Strip */}
      <header className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-md z-50 relative shrink-0 border-b border-gray-200/80 dark:border-gray-800 shadow-sm">
        <div className="flex justify-between items-center py-3 px-4 sm:px-6 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg tracking-tight text-gray-900 dark:text-white leading-none truncate">
                Relief Command Center
              </h1>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="relative flex h-2 w-2">
                  {sseStatus === 'connected' && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      sseStatus === 'connected'
                        ? 'bg-emerald-500'
                        : sseStatus === 'reconnecting'
                        ? 'bg-amber-500'
                        : 'bg-gray-400'
                    }`}
                  ></span>
                </span>
                <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  {sseStatus === 'connected'
                    ? 'Live SSE connected'
                    : sseStatus === 'reconnecting'
                    ? 'Reconnecting live stream...'
                    : 'Connecting...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Admin Action Buttons */}
            <Link
              to="/report"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              New Report
            </Link>

            <button
              onClick={handleExportCSV}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 bg-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-700 transition"
              title="Export filtered needs as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>

            {/* Mobile List/Map Toggle */}
            <div className="flex md:hidden bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg border border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setMobileView('list')}
                className={`p-1.5 rounded-md transition ${
                  mobileView === 'list'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-500 dark:text-gray-400'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMobileView('map')}
                className={`p-1.5 rounded-md transition ${
                  mobileView === 'map'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-500 dark:text-gray-400'
                }`}
                title="Map View"
              >
                <MapIcon className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={refreshAll}
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 rounded-lg border border-gray-200/80 dark:border-gray-700 transition"
              title="Refresh Data"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingNeeds || loadingStats ? 'animate-spin' : ''}`}
              />
              <span className="hidden xl:inline">Refresh</span>
            </button>
            <UserMenu />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 px-4 sm:px-6 pb-3.5">
          {STAT_CARDS.map(({ key, label, icon: Icon, iconBg, iconColor, valueColor }) => (
            <div
              key={key}
              className="bg-white dark:bg-gray-800/80 border border-gray-200/80 dark:border-gray-700/80 rounded-xl px-3.5 py-2.5 flex items-center gap-3 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-5 h-5 ${iconColor}`} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 truncate">
                    {label}
                  </p>
                  {key === 'resolved_needs' && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {resolutionRate}%
                    </span>
                  )}
                </div>
                {loadingStats && stats[key] === undefined ? (
                  <div className="h-6 w-12 mt-0.5 bg-gray-200 dark:bg-gray-700 animate-pulse rounded" />
                ) : (
                  <p className={`text-xl font-extrabold leading-tight tabular-nums ${valueColor}`}>
                    {stats[key] ?? 0}
                  </p>
                )}
                {key === 'resolved_needs' && (
                  <div className="w-full h-1 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${resolutionRate}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Map Panel */}
        <div
          className={`${
            mobileView === 'map' ? 'block w-full' : 'hidden'
          } md:block md:w-1/2 lg:w-[60%] xl:w-[64%] h-full relative`}
        >
          <NeedsMap
            needs={filteredNeeds}
            selectedNeedId={selectedNeedId}
            onSelectNeed={(id) => {
              setSelectedNeedId(id);
              setMobileView('list');
            }}
          />
        </div>

        {/* Sidebar Panel */}
        <div
          className={`${
            mobileView === 'list' ? 'flex w-full' : 'hidden'
          } md:flex md:w-1/2 lg:w-[40%] xl:w-[36%] bg-white dark:bg-gray-900 h-full flex-col border-l border-gray-200/80 dark:border-gray-800 shadow-[-8px_0_24px_rgba(15,23,42,0.06)] z-10 relative`}
        >
          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 p-2 gap-1.5 bg-slate-50 dark:bg-gray-900/80 border-b border-gray-200/80 dark:border-gray-800 shrink-0">
            <button
              onClick={() => setActiveTab('needs')}
              className={`py-2 px-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
                activeTab === 'needs'
                  ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm border border-gray-200 dark:border-gray-700'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-transparent'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Needs</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 tabular-nums">
                {filteredNeeds.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('gaps')}
              className={`py-2 px-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
                activeTab === 'gaps'
                  ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 shadow-sm border border-red-200/70 dark:border-red-800/70'
                  : 'text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 border border-transparent'
              }`}
            >
              {gaps.length > 0 ? (
                <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">Gaps</span>
              {gaps.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white tabular-nums">
                  {gaps.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('volunteers')}
              className={`py-2 px-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
                activeTab === 'volunteers'
                  ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-sm border border-indigo-200/70 dark:border-indigo-800/70'
                  : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Team</span>
            </button>
          </div>

          {activeTab === 'needs' ? (
            <div className="flex flex-col h-full overflow-hidden">
              {/* Search, Quick Urgency Chips & Filters */}
              <div className="p-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-2 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search location, description..."
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 text-xs rounded-lg focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 outline-none transition"
                    />
                  </div>
                  <div className="relative shrink-0">
                    <ArrowUpDown className="w-3 h-3 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="pl-6 pr-2 py-1.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs rounded-lg outline-none"
                      title="Sort needs"
                    >
                      <option value="urgency">Urgent</option>
                      <option value="newest">Newest</option>
                      <option value="people">Affected</option>
                      <option value="reports">Reports</option>
                    </select>
                  </div>
                </div>

                {/* Quick Urgency Filter Chips */}
                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'high', label: 'Critical 8+' },
                      { id: 'med', label: 'Med 5–7' },
                      { id: 'low', label: 'Low 1–4' }
                    ].map((chip) => (
                      <button
                        key={chip.id}
                        onClick={() => setUrgencyFilter(chip.id)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
                          urgencyFilter === chip.id
                            ? chip.id === 'high'
                              ? 'bg-red-600 text-white'
                              : chip.id === 'med'
                              ? 'bg-amber-500 text-white'
                              : chip.id === 'low'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-gray-700'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  {hasActiveFilters && (
                    <button
                      onClick={clearFilters}
                      className="inline-flex items-center gap-0.5 text-[10px] font-bold text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                    >
                      <X className="w-3 h-3" /> Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs rounded-lg focus:ring-2 focus:ring-indigo-500/40 px-2.5 py-1.5 outline-none transition"
                  >
                    <option value="">All Categories</option>
                    {SKILLS.map((skill) => (
                      <option key={skill} value={skill} className="dark:bg-gray-800">
                        {skill.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </option>
                    ))}
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs rounded-lg focus:ring-2 focus:ring-indigo-500/40 px-2.5 py-1.5 outline-none transition"
                  >
                    <option value="">All Status</option>
                    <option value="open">Open</option>
                    <option value="assigned">Assigned</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>

              {/* Needs List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50 dark:bg-gray-950/60">
                {loadingNeeds && needs.length === 0 ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className="h-28 rounded-xl bg-white dark:bg-gray-800 border border-gray-200/70 dark:border-gray-800 animate-pulse"
                      />
                    ))}
                  </div>
                ) : filteredNeeds.length > 0 ? (
                  filteredNeeds.map((need) => {
                    const isSelected = selectedNeedId === need.id;
                    const isHigh = need.urgency_score >= 8;
                    const isMed = need.urgency_score >= 5 && need.urgency_score < 8;

                    return (
                      <div
                        key={need.id}
                        onClick={() => setSelectedNeedId(need.id)}
                        className={`group bg-white dark:bg-gray-900 rounded-xl border transition-all cursor-pointer overflow-hidden ${
                          isSelected
                            ? 'border-indigo-500 dark:border-indigo-400 ring-2 ring-indigo-500/20 shadow-md'
                            : 'border-gray-200/80 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 hover:shadow-sm'
                        }`}
                      >
                        <div
                          className={`border-l-4 p-3.5 ${
                            isHigh
                              ? 'border-l-red-500'
                              : isMed
                              ? 'border-l-amber-500'
                              : 'border-l-emerald-500'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2 mb-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-lg bg-slate-100 dark:bg-gray-800 w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                                {CATEGORY_ICONS[need.category] || CATEGORY_ICONS.other}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-gray-900 dark:text-white text-sm capitalize leading-tight truncate">
                                  {need.category} Need
                                </p>
                                <span
                                  className={`inline-block text-[11px] font-bold mt-0.5 tabular-nums ${
                                    isHigh
                                      ? 'text-red-600 dark:text-red-400'
                                      : isMed
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  {isHigh ? 'Critical' : isMed ? 'Medium' : 'Low'} · {need.urgency_score}/10
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${getStatusBadgeClasses(
                                need.status
                              )}`}
                            >
                              {need.status}
                            </span>
                          </div>

                          <p className="text-xs text-gray-600 dark:text-gray-300 flex items-center gap-1.5 truncate">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            <span className="truncate">{need.location_text || 'Location not specified'}</span>
                          </p>

                          <div className="flex justify-between items-center mt-3 pt-2.5 border-t border-gray-100 dark:border-gray-800 text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-gray-800 px-2 py-0.5 rounded-md tabular-nums">
                                <Users className="w-3 h-3" /> {need.people_affected || 0} affected
                              </span>
                              {need.report_count > 1 && (
                                <span className="px-1.5 py-0.5 rounded-md bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-[10px] font-bold tabular-nums">
                                  {need.report_count}x
                                </span>
                              )}
                            </div>
                            <span className="tabular-nums">
                              {need.created_at ? `${formatDistanceToNow(new Date(need.created_at))} ago` : '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-14 px-6">
                    <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-400 flex items-center justify-center mx-auto mb-3">
                      <Search className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                      No matching needs
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Try adjusting your search or filter criteria.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'gaps' ? (
            <GapsTab onSelectNeed={setSelectedNeedId} />
          ) : (
            <VolunteersTab />
          )}

          {/* Need Detail Panel Slide-over */}
          {selectedNeedId && (
            <NeedDetailPanel
              key={selectedNeedId}
              need={selectedNeed}
              onClose={() => setSelectedNeedId(null)}
              onRefreshRequired={refreshAll}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
