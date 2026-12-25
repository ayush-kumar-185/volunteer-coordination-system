import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Loader2,
  MapPin,
  Users,
  FileText,
  Camera,
  UploadCloud,
  X,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Send,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import UserMenu from '../components/UserMenu';

const CATEGORIES = [
  { id: 'food', label: 'Food', icon: '🍱' },
  { id: 'water', label: 'Water', icon: '💧' },
  { id: 'medical', label: 'Medical', icon: '🏥' },
  { id: 'shelter', label: 'Shelter', icon: '🏠' },
  { id: 'education', label: 'Education', icon: '📚' },
  { id: 'cooking', label: 'Cooking', icon: '🍳' },
  { id: 'plumbing', label: 'Plumbing', icon: '🔧' },
  { id: 'first_aid', label: 'First Aid', icon: '🩹' },
  { id: 'construction', label: 'Repair', icon: '🏗️' },
  { id: 'teaching', label: 'Teaching', icon: '🧑‍🏫' },
  { id: 'driving', label: 'Transport', icon: '🚗' },
  { id: 'logistics', label: 'Logistics', icon: '📦' }
];

const QUICK_PEOPLE = [5, 15, 30, 50, 100];

const Report = () => {
  const { user } = useAuth();
  const [mode, setMode] = useState('text'); // 'text' | 'photo'

  // Text form state
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('food');
  const [urgency, setUrgency] = useState(5);
  const [people, setPeople] = useState('');
  const [description, setDescription] = useState('');

  // Photo form state
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const fileInputRef = useRef(null);

  // Submission state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastResult, setLastResult] = useState(null);

  const isHigh = urgency >= 8;
  const isMed = urgency >= 5 && urgency < 8;

  const resetTextForm = () => {
    setLocation('');
    setCategory('food');
    setUrgency(5);
    setPeople('');
    setDescription('');
    setErrorMsg('');
  };

  const clearPhoto = () => {
    setPhotoFile(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = (file) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Only JPEG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Image must be smaller than 5 MB.');
      return;
    }
    setErrorMsg('');
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleTextSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setLastResult(null);

    const raw_text = `Location: ${location}. Category: ${category}. Urgency: ${urgency}/10. People affected: ${people}. Description: ${description}`;

    try {
      const res = await api.post('/api/ingest', { raw_text, source_channel: 'form' });
      const merged = Boolean(res.data?.merged);
      setLastResult({
        merged,
        message: merged
          ? `Merged with an existing report (reported ${res.data?.data?.report_count || 2}x).`
          : 'Report logged and broadcasted live to the dashboard.'
      });
      toast.success(merged ? 'Merged with existing report' : 'Report submitted successfully');
      resetTextForm();
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || 'Failed to submit report.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoSubmit = async (e) => {
    e.preventDefault();
    if (!photoFile) {
      setErrorMsg('Please select an image to upload.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setLastResult(null);

    const formData = new FormData();
    formData.append('image', photoFile);

    try {
      const res = await api.post('/api/ingest/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const merged = Boolean(res.data?.merged);
      setLastResult({
        merged,
        message: merged
          ? `Photo report merged with an existing need (reported ${res.data?.data?.report_count || 2}x).`
          : 'Photo analyzed with AI and sent live to the dashboard.'
      });
      toast.success(merged ? 'Merged with existing report' : 'Photo report submitted');
      clearPhoto();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not process photo report.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex flex-col text-gray-900 dark:text-gray-100 transition-colors">
      {/* Header */}
      <header className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border-b border-gray-200/80 dark:border-gray-800 sticky top-0 z-20 shadow-xs">
        <div className="max-w-xl mx-auto px-4 py-3 flex justify-between items-center gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {user?.role === 'ngo_admin' && (
              <Link
                to="/dashboard"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition shrink-0"
                title="Back to Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
            )}
            <div className="min-w-0">
              <h1 className="font-extrabold text-base sm:text-lg tracking-tight text-gray-900 dark:text-white leading-tight truncate">
                Submit Community Need
              </h1>
              <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 truncate">
                Dispatches live to coordinators & nearby volunteers
              </p>
            </div>
          </div>
          <UserMenu />
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-6 pb-12 space-y-4">
        {/* Segmented Mode Switcher */}
        <div className="flex p-1 gap-1 bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-800 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setMode('text');
              setErrorMsg('');
            }}
            className={`flex-1 py-2.5 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              mode === 'text'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:bg-slate-50 dark:hover:bg-gray-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            Text Report
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('photo');
              setErrorMsg('');
            }}
            className={`flex-1 py-2.5 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              mode === 'photo'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:bg-slate-50 dark:hover:bg-gray-800'
            }`}
          >
            <Camera className="w-4 h-4" />
            Photo Scan (AI)
          </button>
        </div>

        {/* Success Banner */}
        {lastResult && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/25 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="flex-1">
              <p className="font-bold">{lastResult.merged ? 'Duplicate merged' : 'Report received'}</p>
              <p className="opacity-90 mt-0.5">{lastResult.message}</p>
            </div>
            <button onClick={() => setLastResult(null)} className="opacity-60 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Error Banner */}
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200/80 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-medium">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <p className="flex-1">{errorMsg}</p>
          </div>
        )}

        {/* Form Card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-6">
          {mode === 'text' ? (
            <form onSubmit={handleTextSubmit} className="space-y-5">
              {/* Location */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                  Location <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Dharavi Sector 4, Mumbai"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500"
                  />
                </div>
              </div>

              {/* Category Tiles */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                  Category <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                          active
                            ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-500 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                            : 'bg-slate-50 dark:bg-gray-800/70 border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                        }`}
                      >
                        <span className="text-lg mb-0.5">{cat.icon}</span>
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* People Affected */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                  People Affected <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Users className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      required
                      min="1"
                      value={people}
                      onChange={(e) => setPeople(e.target.value)}
                      placeholder="Estimated count"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500 tabular-nums"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {QUICK_PEOPLE.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPeople(String(num))}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold border transition tabular-nums ${
                          String(people) === String(num)
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-slate-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Urgency Slider */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Urgency Level
                  </label>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums border ${
                      isHigh
                        ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/70'
                        : isMed
                        ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                        : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                    }`}
                  >
                    {isHigh ? 'Critical' : isMed ? 'Medium' : 'Low'} · {urgency}/10
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={urgency}
                  onChange={(e) => setUrgency(parseInt(e.target.value, 10))}
                  className={`w-full cursor-pointer ${
                    isHigh ? 'accent-red-500' : isMed ? 'accent-amber-500' : 'accent-emerald-500'
                  }`}
                />
                <div className="flex justify-between text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                  <span>1 · Minor</span>
                  <span>5 · Urgent</span>
                  <span>10 · Life-threatening</span>
                </div>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Situation Details <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] text-gray-400 tabular-nums">
                    {description.length} chars
                  </span>
                </div>
                <textarea
                  required
                  rows="3"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what is needed, any landmarks, vulnerable groups (children, elderly), or immediate risks..."
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none resize-none transition dark:text-white dark:placeholder-gray-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing & Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Submit Report
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePhotoSubmit} className="space-y-5">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/25 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-indigo-800 dark:text-indigo-200">
                <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <p>
                  Upload a photo of a handwritten or printed note (English or Hindi). Gemini Vision extracts location, category, urgency, and affected count automatically.
                </p>
              </div>

              {photoPreview ? (
                <div className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-slate-100 dark:bg-gray-800">
                  <img
                    src={photoPreview}
                    alt="Report preview"
                    className="w-full max-h-72 object-contain"
                  />
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-gray-900/75 text-white hover:bg-gray-900 transition"
                    title="Remove photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileSelect(e.dataTransfer.files?.[0]);
                  }}
                  className="flex flex-col items-center justify-center py-12 px-4 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50 hover:border-indigo-400 dark:hover:border-indigo-600 cursor-pointer transition text-center"
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
                    Click to upload or drag & drop <span className="text-red-500">*</span>
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    JPEG, PNG, or WebP · Max 5 MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileSelect(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={loading || !photoFile}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Scanning Photo with AI...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    Extract & Submit Report
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default Report;
