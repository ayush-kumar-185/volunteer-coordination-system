import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  X,
  MessageCircle,
  Mic,
  Camera,
  FileText,
  Loader2,
  UserMinus,
  ShieldAlert,
  CheckCircle,
  Navigation,
  MapPin,
  Users,
  RefreshCw,
  ExternalLink,
  Copy,
  RotateCcw
} from 'lucide-react';

const ICONS = {
  whatsapp: <MessageCircle className="w-3.5 h-3.5" />,
  voice: <Mic className="w-3.5 h-3.5" />,
  photo: <Camera className="w-3.5 h-3.5" />,
  form: <FileText className="w-3.5 h-3.5" />
};

const getStatusBadgeClasses = (status) => {
  switch (status) {
    case 'open':
      return 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70';
    case 'assigned':
      return 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600';
    case 'confirmed':
      return 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/70';
    case 'closed':
      return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70';
    default:
      return 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-600';
  }
};

const NeedDetailPanel = ({ need, onClose, onRefreshRequired }) => {
  const [actionLoading, setActionLoading] = useState(false);
  const [dispatchedVolunteers, setDispatchedVolunteers] = useState(new Set());

  const {
    data: matches = [],
    isFetching: loadingMatches,
    refetch: fetchMatches
  } = useQuery({
    queryKey: ['matches', need?.id],
    enabled: Boolean(need && need.status === 'open'),
    queryFn: async () => {
      try {
        const res = await api.get(`/api/needs/${need.id}/matches`);
        return res.data.data?.matches || [];
      } catch {
        toast.error('Failed to find matches');
        return [];
      }
    }
  });

  if (!need) return null;

  const mapsLink =
    need.latitude && need.longitude
      ? `https://maps.google.com/?q=${need.latitude},${need.longitude}`
      : `https://maps.google.com/?q=${encodeURIComponent(need.location_text || '')}`;

  const handleCopySummary = async () => {
    const text =
      `[${need.category.toUpperCase()} NEED | Urgency ${need.urgency_score}/10 | ${need.status.toUpperCase()}]\n` +
      `Location: ${need.location_text || 'Not specified'}\n` +
      `People Affected: ${need.people_affected || 0}\n` +
      `Details: ${need.description}\n` +
      `Map: ${mapsLink}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Need summary copied!');
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleDispatch = async (volunteerId) => {
    setActionLoading(true);
    try {
      await api.post(`/api/needs/${need.id}/dispatch`, { volunteer_id: volunteerId });
      toast.success('Volunteer notified via WhatsApp');
      setDispatchedVolunteers((prev) => new Set([...prev, volunteerId]));
      onRefreshRequired();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Dispatch failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleComplete = async () => {
    setActionLoading(true);
    try {
      await api.post(`/api/needs/${need.id}/complete`);
      toast.success('Need marked as resolved!');
      onRefreshRequired();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Completion failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReopen = async () => {
    setActionLoading(true);
    try {
      await api.post(`/api/needs/${need.id}/reject`);
      toast.success('Need reopened and volunteer freed');
      onRefreshRequired();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not reopen need');
    } finally {
      setActionLoading(false);
    }
  };

  const isHigh = need.urgency_score >= 8;
  const isMed = need.urgency_score >= 5 && need.urgency_score < 8;

  return (
    <div className="absolute top-0 right-0 h-full w-full sm:w-[400px] bg-white dark:bg-gray-900 shadow-2xl z-20 flex flex-col border-l border-gray-200 dark:border-gray-800 transition-colors">
      {/* Top urgency stripe */}
      <div
        className={`h-1 w-full shrink-0 ${
          isHigh ? 'bg-red-500' : isMed ? 'bg-amber-500' : 'bg-emerald-500'
        }`}
      />

      {/* Header */}
      <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex justify-between items-start gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <h2 className="font-extrabold text-gray-900 dark:text-white text-lg capitalize leading-tight">
              {need.category} Need
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getStatusBadgeClasses(
                need.status
              )}`}
            >
              {need.status}
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 font-medium flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{need.location_text || 'Location not specified'}</span>
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition shrink-0"
          title="Close Panel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Quick utility actions */}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open in Maps
          </a>
          <button
            onClick={handleCopySummary}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Summary
          </button>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className={`rounded-xl p-3 border ${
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
              className={`text-lg font-extrabold tabular-nums mt-0.5 ${
                isHigh
                  ? 'text-red-700 dark:text-red-300'
                  : isMed
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {need.urgency_score}/10
            </p>
          </div>
          <div className="rounded-xl p-3 bg-slate-50 dark:bg-gray-800/70 border border-gray-200/80 dark:border-gray-700">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Affected
            </p>
            <p className="text-lg font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-500" />
              {need.people_affected || 0}
            </p>
          </div>
        </div>

        {/* Description */}
        <div className="bg-slate-50 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-700/80 rounded-xl p-3.5 text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
          {need.description}
        </div>

        {/* Meta chips */}
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-medium">
            {ICONS[need.source_channel] || ICONS.form}
            <span className="capitalize">{need.source_channel || 'form'}</span>
          </span>
          {need.report_count > 1 && (
            <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 font-bold">
              <ShieldAlert className="w-3.5 h-3.5" />
              Reported {need.report_count}x
            </span>
          )}
        </div>

        <hr className="border-gray-100 dark:border-gray-800" />

        {/* Status Actions */}
        {need.status === 'assigned' || need.status === 'confirmed' ? (
          <div className="bg-slate-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl p-4 text-center space-y-3">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white mb-1">Volunteer Deployed</h3>
              <p className="text-xs text-gray-600 dark:text-gray-300">
                {need.status === 'confirmed'
                  ? 'Volunteer has confirmed and is handling this task.'
                  : 'Waiting for volunteer confirmation via WhatsApp.'}
              </p>
            </div>
            <div className="space-y-2">
              {(need.status === 'assigned' || need.status === 'confirmed') && (
                <button
                  onClick={handleComplete}
                  disabled={actionLoading}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm"
                >
                  {actionLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  Mark Resolved
                </button>
              )}
              {need.status === 'assigned' && (
                <button
                  onClick={handleReopen}
                  disabled={actionLoading}
                  className="w-full py-2 bg-white dark:bg-gray-900 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/60 text-xs font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Unassign & Reopen
                </button>
              )}
            </div>
          </div>
        ) : need.status === 'open' ? (
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">Top Volunteer Matches</h3>
              <button
                onClick={() => fetchMatches()}
                disabled={loadingMatches}
                className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1 hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loadingMatches ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {loadingMatches ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-gray-100 dark:bg-gray-800 animate-pulse rounded-xl"
                  />
                ))}
              </div>
            ) : matches.length > 0 ? (
              <div className="space-y-3">
                {matches.map((vol) => (
                  <div
                    key={vol.id}
                    className="border border-gray-200 dark:border-gray-700 rounded-xl p-4 bg-white dark:bg-gray-800/70 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-all"
                  >
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 dark:text-white text-sm truncate">
                          {vol.name}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                          <Navigation className="w-3 h-3 shrink-0" />
                          {vol.distance_km !== null && vol.distance_km !== undefined
                            ? `${Number(vol.distance_km).toFixed(1)} km away`
                            : 'Distance unknown'}
                        </p>
                      </div>
                      <span className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 font-extrabold text-[11px] px-2 py-0.5 rounded-lg tabular-nums shrink-0">
                        {vol.match_score}% match
                      </span>
                    </div>

                    {/* Match score bar */}
                    <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden mb-3">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full"
                        style={{ width: `${Math.min(Math.max(vol.match_score || 0, 5), 100)}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3.5">
                      {(vol.skills || []).slice(0, 3).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 bg-slate-100 dark:bg-gray-700/80 text-gray-700 dark:text-gray-200 text-[10px] rounded-md uppercase tracking-wider font-bold"
                        >
                          {skill.replace('_', ' ')}
                        </span>
                      ))}
                      {(vol.skills || []).length > 3 && (
                        <span className="px-1.5 py-0.5 text-gray-400 text-[10px] font-semibold">
                          +{vol.skills.length - 3}
                        </span>
                      )}
                    </div>

                    {dispatchedVolunteers.has(vol.id) ? (
                      <button
                        disabled
                        className="w-full py-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Notified via WhatsApp
                      </button>
                    ) : (
                      <button
                        onClick={() => handleDispatch(vol.id)}
                        disabled={actionLoading}
                        className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm text-xs font-bold rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                      >
                        {actionLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Dispatch Volunteer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-slate-50 dark:bg-gray-800/50 rounded-xl border border-dashed border-gray-200 dark:border-gray-700">
                <UserMinus className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
                  No available volunteers matched.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-emerald-50/60 dark:bg-emerald-900/20 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl p-4 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            This need has been resolved.
          </div>
        )}
      </div>
    </div>
  );
};

export default NeedDetailPanel;
