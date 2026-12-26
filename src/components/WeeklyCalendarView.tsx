import { useState } from 'react';
import { CalendarCheck2, CheckCircle2, Download, Plus, Trash2 } from 'lucide-react';
import type { WeekdayKey } from '../types/workout';
import { useWorkoutStore } from '../store/useWorkoutStore';

const DAYS: WeekdayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAY_TO_KEY: WeekdayKey[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ICS_BYDAY: Record<WeekdayKey, string> = {
  Mon: 'MO',
  Tue: 'TU',
  Wed: 'WE',
  Thu: 'TH',
  Fri: 'FR',
  Sat: 'SA',
  Sun: 'SU',
};
const JS_DAY_INDEX: Record<WeekdayKey, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toIcsUtc(d: Date) {
  return (
    d.getUTCFullYear() +
    pad2(d.getUTCMonth() + 1) +
    pad2(d.getUTCDate()) +
    'T' +
    pad2(d.getUTCHours()) +
    pad2(d.getUTCMinutes()) +
    pad2(d.getUTCSeconds()) +
    'Z'
  );
}

export function WeeklyCalendarView() {
  const { workouts, schedule, addScheduledSession, removeScheduledSession, selectWorkout } = useWorkoutStore();
  const todayKey = JS_DAY_TO_KEY[new Date().getDay()];

  const [day, setDay] = useState<WeekdayKey>(todayKey);
  const [time, setTime] = useState('08:00');
  const [workoutId, setWorkoutId] = useState(workouts[0]?.id || '');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = workoutId || workouts[0]?.id;
    if (!targetId) return;
    addScheduledSession(day, time, targetId, true);
  };

  const todaySessions = schedule.filter((s) => s.day === todayKey);

  const handleExportRoutineIcs = () => {
    if (schedule.length === 0) return;
    const now = new Date();
    const events = schedule
      .map((s) => {
        const wo = workouts.find((w) => w.id === s.workoutId);
        if (!wo) return '';
        const [hh, mm] = (s.time || '08:00').split(':').map(Number);
        const start = new Date(now);
        const diff = (JS_DAY_INDEX[s.day] - start.getDay() + 7) % 7;
        start.setDate(start.getDate() + diff);
        start.setHours(hh || 8, mm || 0, 0, 0);
        const end = new Date(start.getTime() + (wo.durationMin || 30) * 60 * 1000);
        const esc = (str: string) => str.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        return [
          'BEGIN:VEVENT',
          `UID:formvault-${s.id}@formvault.app`,
          `DTSTAMP:${toIcsUtc(now)}`,
          `DTSTART:${toIcsUtc(start)}`,
          `DTEND:${toIcsUtc(end)}`,
          s.repeatWeekly ? `RRULE:FREQ=WEEKLY;BYDAY=${ICS_BYDAY[s.day]}` : '',
          `SUMMARY:${esc(`Workout: ${wo.title}`)}`,
          `DESCRIPTION:${esc(`${wo.durationMin} min | ${wo.category}${wo.sourceUrl ? `\nVideo: ${wo.sourceUrl}` : ''}`)}`,
          'END:VEVENT',
        ]
          .filter(Boolean)
          .join('\r\n');
      })
      .filter(Boolean);

    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FormVault//Weekly Routine//EN', ...events, 'END:VCALENDAR'].join(
      '\r\n'
    );
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formvault-weekly-routine.ics';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Weekly Routine Planner</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Pick which workouts you do each day — simple, visual, and ready whenever you open FormVault
          </p>
        </div>
        {schedule.length > 0 && (
          <button
            type="button"
            onClick={handleExportRoutineIcs}
            className="btn-steel-shimmer px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export to iPhone / Google Cal (.ics)
          </button>
        )}
      </div>

      {/* Today's Routine Spotlight */}
      <section className="sculpted-tray rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="font-extrabold text-lg flex items-center gap-2">
            <CalendarCheck2 className="w-5 h-5 text-emerald-500" />
            Today&apos;s Routine ({todayKey})
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500">
            {todaySessions.length} {todaySessions.length === 1 ? 'Workout' : 'Workouts'}
          </span>
        </div>

        {todaySessions.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Today is a Rest Day! Add a gentle stretch or workout below if you feel like moving.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {todaySessions.map((item) => {
              const wo = workouts.find((w) => w.id === item.workoutId);
              if (!wo) return null;
              const isDone = !!completedIds[item.id];
              return (
                <div key={item.id} className="sculpted-card rounded-2xl p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => selectWorkout(wo.id)}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="text-xs font-extrabold text-sky-500">{item.time} &middot; {wo.durationMin} min</div>
                    <div className={`font-bold text-base ${isDone ? 'line-through opacity-60' : ''}`}>{wo.title}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedIds((p) => ({ ...p, [item.id]: !p[item.id] }))}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      isDone ? 'bg-emerald-500 text-white' : 'btn-platinum'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isDone ? 'Done!' : 'Mark Done'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add to Routine Bar */}
      <form onSubmit={handleAdd} className="sculpted-tray rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
            Day
          </label>
          <select
            value={day}
            onChange={(e) => setDay(e.target.value as WeekdayKey)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold"
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
            Preferred Time
          </label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold"
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase mb-1" style={{ color: 'var(--text-secondary)' }}>
            Workout
          </label>
          <select
            value={workoutId || workouts[0]?.id || ''}
            onChange={(e) => setWorkoutId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm font-bold"
            style={{ background: 'var(--input-bg)', borderColor: 'var(--border-subtle)' }}
          >
            {workouts.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title} ({w.durationMin}m)
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="btn-steel-shimmer py-2.5 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add to Day
        </button>
      </form>

      {/* 7-Day Visual Routine Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {DAYS.map((d) => {
          const dayItems = schedule.filter((s) => s.day === d);
          const isToday = d === todayKey;
          return (
            <div
              key={d}
              className={`sculpted-tray rounded-3xl p-4 flex flex-col gap-3 ${
                isToday ? 'ring-2 ring-sky-500/60' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-base flex items-center gap-1.5">
                  {d}
                  {isToday && (
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-sky-500 text-white">Today</span>
                  )}
                </span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-500">
                  {dayItems.length}
                </span>
              </div>

              {dayItems.length === 0 ? (
                <p className="text-xs py-4 text-center opacity-60">Rest Day</p>
              ) : (
                <div className="space-y-2">
                  {dayItems.map((item) => {
                    const wo = workouts.find((w) => w.id === item.workoutId);
                    if (!wo) return null;
                    return (
                      <div key={item.id} className="sculpted-card rounded-2xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-sky-500">{item.time}</span>
                          <button
                            type="button"
                            onClick={() => removeScheduledSession(item.id)}
                            aria-label="Remove from routine"
                            className="text-rose-500 hover:bg-rose-500/10 p-1 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => selectWorkout(wo.id)}
                          className="text-left font-bold text-sm leading-snug hover:text-sky-500 cursor-pointer block"
                        >
                          {wo.title}
                        </button>
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {wo.durationMin} min &middot; {wo.difficulty}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
