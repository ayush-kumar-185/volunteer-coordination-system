import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Search,
  Phone,
  Clock,
  RefreshCw,
  Users,
  ToggleLeft,
  ToggleRight,
  Loader2
} from 'lucide-react';

const VolunteersTab = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'available' | 'busy'
  const [togglingId, setTogglingId] = useState(null);

  const { data: volunteers = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['volunteers'],
    queryFn: async () => {
      const res = await api.get('/api/volunteers');
      return res.data.data || [];
    }
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return volunteers.filter((v) => {
      const matchesAvail =
        availabilityFilter === 'all'
          ? true
          : availabilityFilter === 'available'
          ? v.is_available
          : !v.is_available;
      const matchesSearch =
        !q ||
        (v.name || '').toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q) ||
        (v.skills || []).some((s) => s.toLowerCase().includes(q));
      return matchesAvail && matchesSearch;
    });
  }, [volunteers, search, availabilityFilter]);

  const availableCount = useMemo(
    () => volunteers.filter((v) => v.is_available).length,
    [volunteers]
  );

  const handleToggleAvailability = async (vol) => {
    setTogglingId(vol.id);
    try {
      await api.patch(`/api/volunteers/${vol.id}/availability`, {
        is_available: !vol.is_available
      });
      toast.success(
        `${vol.name} marked as ${!vol.is_available ? 'available' : 'unavailable'}`
      );
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update availability');
    } finally {
      setTogglingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 p-3 space-y-2.5 bg-slate-50 dark:bg-gray-950/60 overflow-y-auto">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 rounded-xl bg-white dark:bg-gray-900 border border-gray-200/70 dark:border-gray-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Search & Availability Filter */}
      <div className="p-3 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill, phone..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 text-xs rounded-lg focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 outline-none transition"
            />
          </div>
          <button
            onClick={() => refetch()}
            className="p-1.5 rounded-lg bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-900 dark:hover:text-white transition"
            title="Refresh Volunteers"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {[
              { id: 'all', label: `All (${volunteers.length})` },
              { id: 'available', label: `Available (${availableCount})` },
              { id: 'busy', label: `Deployed (${volunteers.length - availableCount})` }
            ].map((chip) => (
              <button
                key={chip.id}
                onClick={() => setAvailabilityFilter(chip.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-bold transition tabular-nums ${
                  availabilityFilter === chip.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-slate-200 dark:hover:bg-gray-700'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Volunteer Cards */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50 dark:bg-gray-950/60">
        {filtered.length > 0 ? (
          filtered.map((vol) => (
            <div
              key={vol.id}
              className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 p-3.5 hover:border-gray-300 dark:hover:border-gray-700 transition shadow-xs"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                      vol.is_available
                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {(vol.name || 'V').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-gray-900 dark:text-white truncate">
                      {vol.name}
                    </p>
                    <a
                      href={`tel:${vol.phone}`}
                      className="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 tabular-nums"
                    >
                      <Phone className="w-3 h-3" />
                      {vol.phone}
                    </a>
                  </div>
                </div>

                <button
                  onClick={() => handleToggleAvailability(vol)}
                  disabled={togglingId === vol.id}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border transition shrink-0 ${
                    vol.is_available
                      ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100'
                      : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100'
                  }`}
                  title="Click to toggle availability"
                >
                  {togglingId === vol.id ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : vol.is_available ? (
                    <ToggleRight className="w-3.5 h-3.5" />
                  ) : (
                    <ToggleLeft className="w-3.5 h-3.5" />
                  )}
                  {vol.is_available ? 'Available' : 'Busy'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1 mb-2.5">
                {(vol.skills || []).slice(0, 4).map((skill) => (
                  <span
                    key={skill}
                    className="px-1.5 py-0.5 bg-slate-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-[10px] rounded font-semibold uppercase tracking-wide"
                  >
                    {skill.replace('_', ' ')}
                  </span>
                ))}
                {(vol.skills || []).length > 4 && (
                  <span className="text-[10px] text-gray-400 font-semibold px-1 py-0.5">
                    +{vol.skills.length - 4}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-800">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3 h-3" /> {vol.available_hours || 0} hrs/wk
                </span>
                <span className="tabular-nums">
                  {vol.latitude && vol.longitude ? 'GPS mapped' : 'No coords'}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12 px-4">
            <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 text-gray-400 flex items-center justify-center mx-auto mb-3">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
              No volunteers found
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Try changing your search or availability filter.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default VolunteersTab;

