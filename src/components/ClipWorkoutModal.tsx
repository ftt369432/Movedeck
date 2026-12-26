import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, Link2, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import type { DifficultyLevel, ExerciseItem, SocialPlatform, WorkoutCategory } from '../types/workout';
import {
  WORKOUT_CATEGORIES,
  autoDetectDifficulty,
  autoDetectEquipment,
  autoDetectWorkoutCategory,
} from '../services/workoutCategorizer';
import { PLATFORM_LABELS, fetchExtractedWorkout, parseWorkoutCaptionWithServerAi } from '../services/workoutParser';
import { useWorkoutStore } from '../store/useWorkoutStore';

interface ClipWorkoutModalProps {
  initialUrl?: string;
  initialCaption?: string;
  startManual?: boolean;
  onClose: () => void;
  onSaved: (workoutId: string) => void;
}

export function ClipWorkoutModal({ initialUrl = '', initialCaption = '', startManual = false, onClose, onSaved }: ClipWorkoutModalProps) {
  const { addWorkout } = useWorkoutStore();
  const photoUploadRef = useRef<HTMLInputElement>(null);

  const [urlInput, setUrlInput] = useState(initialUrl);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [hasExtracted, setHasExtracted] = useState(startManual);

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<SocialPlatform>('web');
  const [creator, setCreator] = useState(startManual ? 'My Gym' : '');
  const [creatorAvatarUrl, setCreatorAvatarUrl] = useState('');
  const [sourceSite, setSourceSite] = useState(startManual ? 'My Workout' : '');
  const [sourceUrl, setSourceUrl] = useState('');
  const [description, setDescription] = useState('');
  const [durationMin, setDurationMin] = useState(20);
  const [category, setCategory] = useState<WorkoutCategory>('Full Body');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Moderate');
  const [equipment, setEquipment] = useState('No Equipment (Bodyweight)');

  // Multi-photo extraction & insertion
  const [extractedPhotos, setExtractedPhotos] = useState<string[]>([]);
  const [selectedPhotos, setSelectedPhotos] = useState<string[]>([]);

  const [captionPaste, setCaptionPaste] = useState(initialCaption);
  const [parsingCaption, setParsingCaption] = useState(false);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [exercisesRawText, setExercisesRawText] = useState('');

  const handleExtract = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? urlInput).trim();
    if (!target) {
      setError('Paste a workout link from Instagram, TikTok, YouTube, Facebook, or any fitness website.');
      return;
    }
    setExtracting(true);
    setError('');
    try {
      const data = await fetchExtractedWorkout(target);
      setSourceUrl(data.sourceUrl);
      setPlatform(data.platform);
      setTitle(data.title);
      setCreator(data.creator);
      setCreatorAvatarUrl(data.creatorAvatarUrl || '');
      setSourceSite(data.sourceSite);
      setDescription(data.description);
      setDurationMin(data.durationMin || 20);
      setExtractedPhotos(data.photos);
      setSelectedPhotos(data.photos.slice(0, 6));
      setExercises(data.exercises);
      setExercisesRawText(data.exercises.map((e) => `${e.sets}x${e.reps} ${e.name}`).join('\n'));
      if (data.description && !captionPaste) {
        setCaptionPaste(data.description);
      }

      const combined = `${data.title} ${data.description} ${data.exercises.map((e) => e.name).join(' ')}`;
      setCategory(autoDetectWorkoutCategory({ title: data.title, description: data.description, exercises: data.exercises.map((e) => e.name) }));
      setEquipment(autoDetectEquipment(combined));
      setDifficulty(autoDetectDifficulty(combined));
      setHasExtracted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that workout link.');
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    if (initialUrl) void handleExtract(initialUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePhoto = (url: string) => {
    setSelectedPhotos((prev) => (prev.includes(url) ? prev.filter((p) => p !== url) : [...prev, url]));
  };

  const handleUploadPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const dataUrl = reader.result;
          setExtractedPhotos((prev) => [dataUrl, ...prev]);
          setSelectedPhotos((prev) => [dataUrl, ...prev]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleParseCaption = async () => {
    if (!captionPaste.trim()) return;
    setParsingCaption(true);
    try {
      const parsed = await parseWorkoutCaptionWithServerAi(captionPaste);
      setExercises(parsed);
      setExercisesRawText(parsed.map((e) => `${e.sets}x${e.reps} ${e.name}`).join('\n'));
      const combined = `${title} ${captionPaste}`;
      setCategory(autoDetectWorkoutCategory({ title, description: captionPaste, exercises: parsed.map((e) => e.name) }));
      setEquipment(autoDetectEquipment(combined));
      setDifficulty(autoDetectDifficulty(combined));
    } finally {
      setParsingCaption(false);
    }
  };

  const handleSave = () => {
    const cleanUrl = sourceUrl.trim() || urlInput.trim();
    if (!cleanUrl) {
      setError('Paste a workout link first.');
      return;
    }

    // Parse manual edits from textarea if user typed exercises directly
    const finalExercises: ExerciseItem[] =
      exercisesRawText.trim().length > 0
        ? exercisesRawText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .map((line, idx) => {
              const m = line.match(/^(\d+)\s*[x×]\s*([^\s]+)\s+(.+)$/i);
              const existingPhoto = exercises[idx]?.photoUrl || selectedPhotos[idx + 1] || '';
              if (m) return { sets: m[1], reps: m[2], name: m[3], restSec: 45, photoUrl: existingPhoto };
              return { sets: '3', reps: '12 reps', name: line, restSec: 45, photoUrl: existingPhoto };
            })
        : exercises;

    const saved = addWorkout({
      title: title.trim() || 'Saved Workout',
      sourceUrl: cleanUrl,
      platform,
      creator: creator.trim() || sourceSite || 'My Gym',
      creatorAvatarUrl: creatorAvatarUrl.trim() || undefined,
      sourceSite: sourceSite || 'My Workout',
      imageUrl: selectedPhotos[0] || '',
      photos: selectedPhotos,
      description: description.trim(),
      category,
      difficulty,
      equipment,
      durationMin: Number(durationMin) || 20,
      exercises: finalExercises,
      notes: '',
      isFavorite: false,
    });
    onSaved(saved.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-3 sm:p-5">
      <div className="sculpted-tray w-full max-w-2xl rounded-3xl p-5 sm:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              {startManual ? 'Create Your Own Workout' : 'Pull a Workout Link'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {startManual
                ? 'Build your own barbell, mace, heavy bag, or mobility routine — or paste a link anytime'
                : 'Extracts title, photos, moves & auto-sorts into your weekly routine'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-platinum w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
          <div className="relative flex-1">
            <Link2 className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-sky-500" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleExtract()}
              placeholder="Paste Instagram, TikTok, YouTube, Facebook, or website link..."
              className="w-full pl-12 pr-4 py-3.5 rounded-2xl border text-base outline-none focus:ring-2 focus:ring-sky-500"
              style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
            />
          </div>
          <button
            type="button"
            disabled={extracting}
            onClick={() => void handleExtract()}
            className="btn-steel-shimmer px-6 py-3.5 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {extracting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
            {extracting ? 'Pulling...' : 'Pull Workout'}
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-sm font-medium">
            {error}
          </div>
        )}

        {hasExtracted && (
          <div className="space-y-4">
            {/* Extracted Photos Picker + Upload */}
            <div className="sculpted-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-500">
                  Extracted Photos ({selectedPhotos.length} inserted into workout)
                </div>
                <button
                  type="button"
                  onClick={() => photoUploadRef.current?.click()}
                  className="btn-platinum px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-sky-500" />
                  Add Screenshot / Photo
                </button>
                <input ref={photoUploadRef} type="file" accept="image/*" multiple onChange={handleUploadPhotos} className="hidden" />
              </div>

              {extractedPhotos.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No public photos exposed by {PLATFORM_LABELS[platform].label}. You can attach a screenshot above or save directly with the video link!
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {extractedPhotos.map((url, idx) => {
                    const picked = selectedPhotos.includes(url);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => togglePhoto(url)}
                        className={`relative h-20 rounded-xl overflow-hidden border-2 cursor-pointer transition ${
                          picked ? 'border-sky-500 ring-2 ring-sky-500/30' : 'border-transparent opacity-55'
                        }`}
                      >
                        <img src={url} alt={`Extracted ${idx + 1}`} className="w-full h-full object-cover" />
                        {picked && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-sky-500 text-white flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Caption Paste Helper */}
            <div className="rounded-2xl p-4 bg-sky-500/10 border border-sky-500/25 space-y-2">
              <div className="text-xs font-bold text-sky-500">
                Optional: Paste post caption to auto-extract exercises &amp; sets/reps
              </div>
              <textarea
                rows={3}
                value={captionPaste}
                onChange={(e) => setCaptionPaste(e.target.value)}
                placeholder="Example:&#10;3x12 Goblet Squats&#10;3x10 Push-ups&#10;45 sec Plank"
                className="w-full p-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                disabled={parsingCaption || !captionPaste.trim()}
                onClick={() => void handleParseCaption()}
                className="btn-platinum px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {parsingCaption ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-sky-500" />}
                Auto-Sort Exercises
              </button>
            </div>

            {/* Core Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Workout Name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-base font-semibold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Auto Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WorkoutCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-base font-semibold outline-none focus:ring-2 focus:ring-sky-500"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  {WORKOUT_CATEGORIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Minutes
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Level
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="Gentle">Gentle</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Intense">Intense</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Equipment
                </label>
                <input
                  type="text"
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm font-semibold"
                  style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Exercises (one per line — e.g. &quot;3x12 Goblet Squats&quot;)
              </label>
              <textarea
                rows={4}
                value={exercisesRawText}
                onChange={(e) => setExercisesRawText(e.target.value)}
                placeholder="3x12 Goblet Squats&#10;3x10 Push-ups&#10;2x45sec Plank"
                className="w-full p-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-sky-500"
                style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              className="btn-steel-shimmer w-full py-4 rounded-2xl font-extrabold text-lg cursor-pointer"
            >
              Save Workout to My Deck
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
