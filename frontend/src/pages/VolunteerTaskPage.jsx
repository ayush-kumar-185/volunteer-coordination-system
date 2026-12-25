import { useState, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  MapPin,
  Users,
  Check,
  X,
  Clock,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import UserMenu from '../components/UserMenu';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';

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

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case 'confirmed':
      return 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70';
    case 'assigned':
      return 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
    case 'closed':
    case 'completed':
      return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70';
    default:
      return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-600';
  }
};

const VolunteerTaskPage = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [processingAction, setProcessingAction] = useState(null); // 'confirm' | 'reject' | 'complete' | null

  const { data: tasks = [], isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['volunteerTasks', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const res = await api.get(`/api/volunteers/${user.id}/tasks`);
      return res.data.data || [];
    }
  });

  const handleRealtime = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['volunteerTasks', user?.id] });
  }, [queryClient, user?.id]);

  useRealtimeEvents(handleRealtime, Boolean(user?.id));

  const activeTask = useMemo(
    () => tasks.find((t) => t.status === 'assigned' || t.status === 'confirmed'),
    [tasks]
  );

  const historyTasks = useMemo(
    () => tasks.filter((t) => t.id !== activeTask?.id),
    [tasks, activeTask]
  );

  const stats = useMemo(() => {
    const completed = tasks.filter((t) => t.status === 'closed' || t.status === 'completed');
    const peopleHelped = completed.reduce((sum, t) => sum + (Number(t.people_affected) || 0), 0);
    return {
      activeCount: activeTask ? 1 : 0,
      completedCount: completed.length,
      peopleHelped
    };
  }, [tasks, activeTask]);

  const getMapsLink = (task) => {
    if (task.latitude && task.longitude) {
      return `https://maps.google.com/?q=${task.latitude},${task.longitude}`;
    }
    return `https://maps.google.com/?q=${encodeURIComponent(task.location_text || '')}`;
  };

  const handleAction = async (action, successMessage) => {
    if (!activeTask) return;
    setProcessingAction(action);
    try {
      await api.post(`/api/needs/${activeTask.id}/${action}`);
      toast.success(successMessage);
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to ${action} task.`);
    } finally {
      setProcessingAction(null);
    }
  };

  const isHigh = (activeTask?.urgency_score || 0) >= 8;
  const isMed = (activeTask?.urgency_score || 0) >= 5 && (activeTask?.urgency_score || 0) < 8;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex flex-col text-gray-900 dark:text-gray-100 transition-colors">
      {/* Header */}
      <header className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-b border-gray-200/80 dark:border-gray-800 sticky top-0 z-20 shadow-xs">
        <div className="max-w-lg mx-auto px-4 py-3 flex justify-between items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-base tracking-tight text-gray-900 dark:text-white leading-none truncate">
                My Assignments
              </h1>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                  Live updates active
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              className="p-2 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-gray-800 dark:hover:bg-gray-700 transition"
              title="Refresh assignments"
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-5 pb-16 space-y-5">
        {/* Mini Stats Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 p-3 text-center shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Active
            </p>
            <p className="text-xl font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
              {stats.activeCount}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 p-3 text-center shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Completed
            </p>
            <p className="text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {stats.completedCount}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 p-3 text-center shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Helped
            </p>
            <p className="text-xl font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5">
              {stats.peopleHelped}
            </p>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-3.5 bg-red-50 dark:bg-red-900/25 border border-red-200/80 dark:border-red-800/60 text-red-700 dark:text-red-300 rounded-xl text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Failed to fetch assignments.</span>
            </div>
            <button onClick={() => refetch()} className="underline font-bold shrink-0">
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="space-y-3">
            <div className="h-56 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-800 animate-pulse" />
            <div className="h-20 bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 animate-pulse" />
          </div>
        ) : (
          <>
            {/* Active Assignment */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Active Assignment
              </h2>

              {activeTask ? (
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 overflow-hidden">
                  <div
                    className={`h-1.5 w-full ${
                      isHigh ? 'bg-red-500' : isMed ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />

                  <div className="p-5 space-y-4">
                    {/* Title & Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-3xl bg-slate-100 dark:bg-gray-800 w-12 h-12 rounded-xl flex items-center justify-center shrink-0">
                          {CATEGORY_ICONS[activeTask.category] || CATEGORY_ICONS.other}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-gray-900 dark:text-white capitalize text-lg leading-tight truncate">
                            {activeTask.category} Needed
                          </h3>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getStatusBadgeClasses(
                              activeTask.status
                            )}`}
                          >
                            {activeTask.status === 'assigned' ? 'Awaiting confirmation' : activeTask.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Google Maps Location Button */}
                    <a
                      href={getMapsLink(activeTask)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/25 border border-indigo-200/70 dark:border-indigo-800/60 hover:border-indigo-400 dark:hover:border-indigo-600 transition group"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 truncate">
                          {activeTask.location_text || 'Open location on map'}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                        Maps <ExternalLink className="w-3 h-3" />
                      </span>
                    </a>

                    {/* Description */}
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed bg-slate-50 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-700/80 rounded-xl p-3.5">
                      {activeTask.description}
                    </p>

                    {/* Metrics */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div
                        className={`rounded-xl px-3 py-2.5 border ${
                          isHigh
                            ? 'bg-red-50/70 dark:bg-red-900/20 border-red-200/70 dark:border-red-800/60'
                            : isMed
                            ? 'bg-amber-50/70 dark:bg-amber-900/20 border-amber-200/70 dark:border-amber-800/60'
                            : 'bg-emerald-50/70 dark:bg-emerald-900/20 border-emerald-200/70 dark:border-emerald-800/60'
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Urgency
                        </p>
                        <p
                          className={`text-sm font-extrabold tabular-nums mt-0.5 ${
                            isHigh
                              ? 'text-red-700 dark:text-red-300'
                              : isMed
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isHigh ? 'Critical' : isMed ? 'Medium' : 'Low'} · {activeTask.urgency_score}/10
                        </p>
                      </div>
                      <div className="rounded-xl px-3 py-2.5 bg-slate-50 dark:bg-gray-800/70 border border-gray-200/80 dark:border-gray-700">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Affected
                        </p>
                        <p className="text-sm font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5 flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-indigo-500" />
                          {activeTask.people_affected || 0} people
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="space-y-2.5 pt-1">
                      {activeTask.status === 'assigned' && (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            onClick={() => handleAction('confirm', 'Assignment accepted!')}
                            disabled={Boolean(processingAction)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm disabled:opacity-50"
                          >
                            {processingAction === 'confirm' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                            Accept Task
                          </button>
                          <button
                            onClick={() => handleAction('reject', 'Task declined. Reopening for others.')}
                            disabled={Boolean(processingAction)}
                            className="bg-white dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/70 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                          >
                            {processingAction === 'reject' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <X className="w-4 h-4" />
                            )}
                            Decline
                          </button>
                        </div>
                      )}

                      <button
                        onClick={() =>
                          handleAction('complete', 'Task completed! Thank you for your service.')
                        }
                        disabled={Boolean(processingAction)}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-50"
                      >
                        {processingAction === 'complete' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                        DONE — Mark Complete
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-200/80 dark:border-gray-800 p-8 flex flex-col items-center text-center">
                  <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-3">
                    <Clock className="w-7 h-7" />
                  </div>
                  <h3 className="text-gray-900 dark:text-white font-bold mb-1">
                    You're on Standby
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs">
                    No active assignments right now. This page updates automatically when a coordinator matches you to a need.
                  </p>
                </div>
              )}
            </section>

            {/* Task History */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Task History
                </h2>
                <span className="text-[11px] font-semibold text-gray-400 tabular-nums">
                  {historyTasks.length} {historyTasks.length === 1 ? 'record' : 'records'}
                </span>
              </div>

              {historyTasks.length > 0 ? (
                <div className="space-y-2.5">
                  {historyTasks.map((task) => {
                    const displayDate = task.resolved_at || task.created_at;
                    return (
                      <div
                        key={task.id}
                        className="bg-white dark:bg-gray-900 p-3.5 rounded-xl shadow-xs border border-gray-200/80 dark:border-gray-800 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl bg-slate-100 dark:bg-gray-800 w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                            {CATEGORY_ICONS[task.category] || CATEGORY_ICONS.other}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 dark:text-white text-sm capitalize truncate">
                              {task.category}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{task.location_text || 'Unknown'}</span>
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getStatusBadgeClasses(
                              task.status
                            )}`}
                          >
                            {task.status}
                          </span>
                          <p className="text-[11px] text-gray-400 mt-1 tabular-nums">
                            {displayDate ? new Date(displayDate).toLocaleDateString() : '—'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-gray-400 italic text-center py-6 bg-white dark:bg-gray-900 rounded-xl border border-dashed border-gray-200 dark:border-gray-800">
                  No completed tasks yet
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default VolunteerTaskPage;
