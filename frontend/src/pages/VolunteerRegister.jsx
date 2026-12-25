import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Loader2,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  Clock,
  HeartHandshake,
  AlertTriangle,
  Check,
  ArrowLeft
} from 'lucide-react';

const SKILLS = [
  { id: 'food', label: 'Food', icon: '🍱' },
  { id: 'cooking', label: 'Cooking', icon: '🍳' },
  { id: 'water', label: 'Water', icon: '💧' },
  { id: 'plumbing', label: 'Plumbing', icon: '🔧' },
  { id: 'medical', label: 'Medical', icon: '🏥' },
  { id: 'first_aid', label: 'First Aid', icon: '🩹' },
  { id: 'shelter', label: 'Shelter', icon: '🏠' },
  { id: 'construction', label: 'Repair', icon: '🏗️' },
  { id: 'education', label: 'Education', icon: '📚' },
  { id: 'teaching', label: 'Teaching', icon: '🧑‍🏫' },
  { id: 'driving', label: 'Transport', icon: '🚗' },
  { id: 'logistics', label: 'Logistics', icon: '📦' }
];

const QUICK_HOURS = [5, 10, 20, 30];

const VolunteerRegister = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    available_hours: 10,
    location_text: ''
  });
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  const handleSkillToggle = (skillId) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((s) => s !== skillId) : [...prev, skillId]
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!formData.location_text.trim() || formData.location_text.trim().length < 2) {
      setErrorMsg('Please enter your area or neighborhood.');
      return;
    }
    if (selectedSkills.length === 0) {
      setErrorMsg('Please select at least one skill so we can match you accurately.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      let finalPhone = formData.phone.replace(/\s+/g, '');
      if (!finalPhone.startsWith('+')) {
        if (!finalPhone.startsWith('91')) {
          finalPhone = `+91${finalPhone}`;
        } else {
          finalPhone = `+${finalPhone}`;
        }
      }

      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        phone: finalPhone,
        skills: selectedSkills,
        available_hours: parseFloat(formData.available_hours),
        location_text: formData.location_text
      };

      await api.post('/api/volunteers', payload);
      toast.success('Registration successful! You will be contacted when matched.');
      navigate('/login');
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || 'Registration failed.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex flex-col items-center justify-center px-4 py-10 text-gray-900 dark:text-gray-100 transition-colors">
      <div className="w-full max-w-2xl space-y-5">
        {/* Top brand / heading */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 text-white flex items-center justify-center mx-auto shadow-md">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            Join as a Volunteer
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
            Share your location, availability, and skills so we can match you with nearby community needs via WhatsApp.
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-6 sm:p-8">
          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200/80 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>{errorMsg}</p>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-6">
            {/* Section 1: Account & Location */}
            <div className="space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                1. Personal & Contact Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Priya Sharma"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    WhatsApp Phone Number <span className="text-red-500">*</span>
                  </label>
                  <div className="relative flex">
                    <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-gray-200 dark:border-gray-700 bg-slate-100 dark:bg-gray-800/80 text-xs font-bold text-gray-600 dark:text-gray-300">
                      +91
                    </span>
                    <div className="relative flex-1">
                      <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        maxLength={10}
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })
                        }
                        placeholder="9876543210"
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500 tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Min 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-gray-400 dark:hover:text-indigo-300 dark:hover:bg-gray-700 transition"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                  Your Area / Neighborhood <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={formData.location_text}
                    onChange={(e) => setFormData({ ...formData, location_text: e.target.value })}
                    placeholder="e.g. Bandra West, Mumbai"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition dark:text-white dark:placeholder-gray-500"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Required — used to match you with needs within 50 km.
                </p>
              </div>
            </div>

            <hr className="border-gray-100 dark:border-gray-800" />

            {/* Section 2: Availability & Skills */}
            <div className="space-y-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                2. Availability & Skills
              </h2>

              {/* Hours slider */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-gray-800/60 border border-gray-200/80 dark:border-gray-700/80">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-200">
                    <Clock className="w-4 h-4 text-indigo-500" />
                    Weekly Availability
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 tabular-nums">
                    {formData.available_hours} hrs / week
                  </span>
                </div>

                <input
                  type="range"
                  min="1"
                  max="40"
                  value={formData.available_hours}
                  onChange={(e) =>
                    setFormData({ ...formData, available_hours: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />

                <div className="flex items-center justify-between mt-2 gap-2 flex-wrap">
                  <span className="text-[11px] text-gray-400">1–40 hrs</span>
                  <div className="flex gap-1.5">
                    {QUICK_HOURS.map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setFormData({ ...formData, available_hours: hrs })}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition tabular-nums ${
                          Number(formData.available_hours) === hrs
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-slate-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        {hrs}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Skills Tile Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Select Your Skills <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {selectedSkills.length} selected
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SKILLS.map((skill) => {
                    const active = selectedSkills.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => handleSkillToggle(skill.id)}
                        className={`relative flex items-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all text-left ${
                          active
                            ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-500 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                            : 'bg-slate-50 dark:bg-gray-800/70 border-gray-200/80 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                        }`}
                      >
                        <span className="text-base shrink-0">{skill.icon}</span>
                        <span className="truncate flex-1">{skill.label}</span>
                        {active && (
                          <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {selectedSkills.length === 0 && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 font-medium">
                    Choose at least one skill to continue.
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || selectedSkills.length === 0}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating Your Profile...
                </>
              ) : (
                <>
                  <HeartHandshake className="w-4 h-4" />
                  Complete Volunteer Registration
                </>
              )}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center text-sm">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Already have an account? Log in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VolunteerRegister;
