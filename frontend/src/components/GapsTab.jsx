import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { AlertTriangle, Clock, RefreshCw, CheckCircle, MapPin } from 'lucide-react';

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

const GapsTab = ({ onSelectNeed }) => {
  const { data: gaps = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['gaps'],
    queryFn: async () => {
      const res = await api.get('/api/needs/gaps');
      return res.data.data || [];
    }
  });

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center space-y-3 flex-col bg-slate-50 dark:bg-gray-950/60">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-500 dark:text-gray-400 font-medium text-sm">Identifying gaps...</p>
      </div>
    );
  }

  if (gaps.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-gray-950/60 text-center">
        <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-500 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4">
          <CheckCircle className="w-8 h-8" />
        </div>
        <h3 className="text-gray-900 dark:text-white font-bold mb-1">No Service Gaps</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Every critical need has been matched or is under 6 hours old.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50 dark:bg-gray-950/60">
      <div className="flex justify-between items-start gap-2 bg-red-50 dark:bg-red-900/25 text-red-700 dark:text-red-300 p-3.5 rounded-xl text-xs border border-red-200/70 dark:border-red-800/60 font-medium">
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
          <p>These needs have been open for over 6 hours without an assigned volunteer.</p>
        </div>
        <button
          onClick={() => refetch()}
          className="p-1.5 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-lg transition-colors shrink-0"
          title="Refresh Gaps"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {gaps.map((gap) => (
        <div
          key={gap.id}
          onClick={() => onSelectNeed && onSelectNeed(gap.id)}
          className="bg-white dark:bg-gray-900 rounded-xl shadow-xs border border-gray-200/80 dark:border-gray-800 overflow-hidden hover:border-red-300 dark:hover:border-red-700 hover:shadow-sm transition-all cursor-pointer"
        >
          <div className="border-l-4 border-l-red-500 p-3.5">
            <div className="flex justify-between items-start gap-2 mb-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-xl bg-red-50 dark:bg-red-900/30 w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                  {CATEGORY_ICONS[gap.category] || CATEGORY_ICONS.other}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-gray-900 dark:text-white text-sm capitalize leading-tight truncate">
                    {gap.category} Need
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{gap.location_text || 'Unknown location'}</span>
                  </p>
                </div>
              </div>
              <span className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border border-red-200/70 dark:border-red-800/60 tabular-nums shrink-0">
                {gap.urgency_score}/10
              </span>
            </div>

            <div className="flex justify-between items-center text-[11px] bg-red-50/50 dark:bg-red-900/15 px-2.5 py-2 rounded-lg border border-red-100/80 dark:border-red-900/40 font-semibold">
              <div className="flex items-center gap-1.5 text-red-700 dark:text-red-300 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>Unmet for {Math.floor(Number(gap?.hours_open || 0))}h</span>
              </div>
              <span className="text-red-600/80 dark:text-red-400/80">Assign now →</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default GapsTab;
