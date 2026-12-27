import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  Clock,
  Dumbbell,
  ExternalLink,
  Heart,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { WeekdayKey, Workout } from '../types/workout';
import { PLATFORM_LABELS, polishWorkoutWithServerAi, resolveDisplayImageUrl } from '../services/workoutParser';
import {
  autoDetectDifficulty,
  autoDetectEquipment,
  autoDetectWorkoutCategory,
  getWorkoutCategoryMeta,
} from '../services/workoutCategorizer';
import { useWorkoutStore } from '../store/useWorkoutStore';

interface WorkoutDetailViewProps {
  workout: Workout;
  onBack: () => void;
}

const DAYS: WeekdayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function WorkoutDetailView({ workout, onBack }: WorkoutDetailViewProps) {
  const {
    schedule,
    toggleFavorite,
    deleteWorkout,
    updateWorkout,
    addScheduledSession,
    removeScheduledSession,
  } = useWorkoutStore();

  const [checkedMoves, setCheckedMoves] = useState<Record<number, boolean>>({});
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [notes, setNotes] = useState(workout.notes || '');
  const [polishing, setPolishing] = useState(false);
  const [polishMsg, setPolishMsg] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const fallbackPhoto = workout.photos?.find((p) => p && p !== workout.imageUrl);
  const rawHero = !imgFailed ? workout.imageUrl : !fallbackFailed ? fallbackPhoto : undefined;
  const displayImg = resolveDisplayImageUrl(rawHero);

  const handlePolishWithAi = async () => {
    const sourceText = [workout.title, workout.description].filter(Boolean).join('\n\n');
    if (!sourceText.trim() && !(workout.photos && workout.photos.length)) return;
    setPolishing(true);
    setPolishMsg('');
    try {
      const result = await polishWorkoutWithServerAi(sourceText, workout.photos || []);
      if (result) {
        const nextTitle = result.title || workout.title;
        const nextDesc = result.summary || workout.description;
        const nextExercises = result.exercises.length ? result.exercises : workout.exercises;
        const combined = `${nextTitle} ${nextDesc} ${nextExercises.map((e) => e.name).join(' ')}`;
        updateWorkout(workout.id, {
          title: nextTitle,
          description: nextDesc,
          durationMin: result.durationMin || workout.durationMin,
          exercises: nextExercises,
          category: autoDetectWorkoutCategory({
            title: nextTitle,
            description: nextDesc,
            exercises: nextExercises.map((e) => e.name),
          }),
          equipment: autoDetectEquipment(combined),
          difficulty: autoDetectDifficulty(combined),
        });
        setPolishMsg('Polished!');
      } else {
        setPolishMsg('AI unavailable');
      }
    } finally {
      setPolishing(false);
      setTimeout(() => setPolishMsg(''), 2500);
    }
  };

  useEffect(() => {
    if (!timerRunning || timerSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSec]);

  const startTimer = (seconds: number) => {
    setTimerSec(seconds);
    setTimerRunning(true);
  };

  const toggleDayInRoutine = (day: WeekdayKey) => {
    const existing = schedule.find((s) => s.day === day && s.workoutId === workout.id);
    if (existing) {
      removeScheduledSession(existing.id);
    } else {
      addScheduledSession(day, '08:00', workout.id, true);
    }
  };

  const plat = PLATFORM_LABELS[workout.platform];
  const cat = getWorkoutCategoryMeta(workout.category);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="btn-platinum px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Workouts
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePolishWithAi}
            disabled={polishing}
            className="btn-steel-shimmer px-4 py-2.5 rounded-2xl font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {polishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {polishing ? 'Polishing...' : polishMsg || 'Polish With AI'}
          </button>
          <button
            type="button"
            onClick={() => toggleFavorite(workout.id)}
            aria-label="Favorite"
            className="btn-platinum w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <Heart className={`w-5 h-5 ${workout.isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              deleteWorkout(workout.id);
              onBack();
            }}
            aria-label="Delete workout"
            className="btn-platinum w-11 h-11 rounded-2xl flex items-center justify-center text-rose-500 cursor-pointer"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Hero + Extracted Photo Gallery */}
      <section className="sculpted-tray rounded-3xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-5">
          <div className="md:col-span-2 bg-slate-900 min-h-[220px]">
            {displayImg ? (
              <img
                src={displayImg}
                alt={workout.title}
                onError={() => {
                  if (!imgFailed) setImgFailed(true);
                  else setFallbackFailed(true);
                }}
                className="w-full h-full object-cover max-h-80"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-sky-900 to-emerald-900 text-white py-10">
                <span className="text-6xl mb-2">{cat.emoji}</span>
                <span className="text-sm font-bold opacity-80">{plat.label}</span>
              </div>
            )}
          </div>

          <div className="md:col-span-3 p-5 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${plat.badgeClass}`}>{plat.label}</span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/12 text-sky-500">
                  {cat.emoji} {workout.category}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-500">
                  {workout.difficulty}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{workout.title}</h1>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                By <strong>{workout.creator || workout.sourceSite}</strong> &middot; {workout.equipment}
              </p>

              {workout.description && (
                <p className="mt-3 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                  {workout.description}
                </p>
              )}

              <div className="flex flex-wrap gap-4 mt-4 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-500" />
                  {workout.durationMin} min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Dumbbell className="w-4 h-4 text-sky-500" />
                  {workout.exercises.length} exercises
                </span>
              </div>
            </div>

            <a
              href={workout.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-steel-shimmer py-3.5 px-5 rounded-2xl font-bold text-base inline-flex items-center justify-center gap-2"
            >
              Watch Original {plat.label} Workout
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {workout.photos.length > 1 && (
          <div className="p-4 sm:p-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs font-bold uppercase tracking-wider mb-2.5" style={{ color: 'var(--text-secondary)' }}>
              Extracted Workout Photos ({workout.photos.length})
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {workout.photos.map((photo, idx) => (
                <a key={idx} href={photo} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <img
                    src={photo}
                    alt={`Workout reference ${idx + 1}`}
                    className="h-24 w-36 object-cover rounded-2xl border border-white/15 shadow-sm hover:scale-105 transition"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 1-Tap Add to Weekly Routine */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-base sm:text-lg">
          <CalendarCheck2 className="w-5 h-5 text-sky-500" />
          Add to My Weekly Routine (tap any day)
        </div>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((day) => {
            const active = schedule.some((s) => s.day === day && s.workoutId === workout.id);
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDayInRoutine(day)}
                className={`px-4 py-2.5 rounded-2xl text-sm font-bold cursor-pointer transition ${
                  active ? 'btn-steel-shimmer' : 'btn-platinum opacity-80 hover:opacity-100'
                }`}
              >
                {active ? `✓ ${day}` : day}
              </button>
            );
          })}
        </div>
      </section>

      {/* Guided Rest Timer + Exercise Checklist */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">Exercise Checklist</h2>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase" style={{ color: 'var(--text-secondary)' }}>
              Rest / Round Timer:
            </span>
            {[
              { label: '30s', sec: 30 },
              { label: '45s', sec: 45 },
              { label: '60s', sec: 60 },
              { label: '2m Rd', sec: 120 },
              { label: '3m Rd', sec: 180 },
            ].map((p) => (
              <button
                key={p.sec}
                type="button"
                onClick={() => startTimer(p.sec)}
                className="btn-platinum px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3 text-sky-500" />
                {p.label}
              </button>
            ))}
            {timerSec > 0 && (
              <span className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white font-extrabold text-sm inline-flex items-center gap-2">
                {timerSec}s
                <button type="button" onClick={() => { setTimerRunning(false); setTimerSec(0); }} aria-label="Reset timer" className="cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>
        </div>

        {workout.exercises.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            No move list extracted — tap <strong>Watch Original {plat.label} Workout</strong> above to follow along!
          </p>
        ) : (
          <div className="space-y-2.5">
            {workout.exercises.map((ex, idx) => {
              const done = !!checkedMoves[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCheckedMoves((p) => ({ ...p, [idx]: !p[idx] }))}
                  className={`w-full text-left flex items-center gap-3.5 p-3.5 rounded-2xl transition cursor-pointer ${
                    done ? 'opacity-50 line-through' : 'sculpted-card'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0 font-bold text-sm ${
                      done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-sky-500/50 text-sky-500'
                    }`}
                  >
                    {done ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                  </span>

                  {ex.photoUrl && (
                    <img src={ex.photoUrl} alt={ex.name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-base">{ex.name}</div>
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {ex.sets} sets &times; {ex.reps} {ex.restSec ? `· ${ex.restSec}s rest` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <label className="block text-xs font-bold uppercase tracking-wider mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Personal Notes / Weights Used
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              updateWorkout(workout.id, { notes: e.target.value });
            }}
            placeholder="e.g. Used 15 lb dumbbells, felt great on knees..."
            className="w-full p-3 rounded-2xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
          />
        </div>
      </section>
    </div>
  );
}
