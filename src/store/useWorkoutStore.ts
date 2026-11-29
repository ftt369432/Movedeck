import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ActiveTab, ColorPalette, ScheduledSession, WeekdayKey, Workout } from '../types/workout';
import { STARTER_SCHEDULE, STARTER_WORKOUTS } from '../data/starterWorkouts';

interface WorkoutStoreState {
  theme: 'light' | 'dark';
  palette: ColorPalette;
  isPro: boolean;
  largeTextMode: boolean;
  activeTab: ActiveTab;
  selectedWorkoutId: string | null;
  workouts: Workout[];
  schedule: ScheduledSession[];

  toggleTheme: () => void;
  setPalette: (palette: ColorPalette) => void;
  setProStatus: (isPro: boolean) => void;
  toggleLargeText: () => void;
  setActiveTab: (tab: ActiveTab) => void;
  selectWorkout: (id: string | null) => void;

  addWorkout: (workout: Omit<Workout, 'id' | 'createdAt'>) => Workout;
  updateWorkout: (id: string, patch: Partial<Workout>) => void;
  deleteWorkout: (id: string) => void;
  toggleFavorite: (id: string) => void;

  addScheduledSession: (day: WeekdayKey, time: string, workoutId: string, repeatWeekly: boolean) => void;
  removeScheduledSession: (id: string) => void;

  importBackup: (workouts: Workout[], schedule: ScheduledSession[]) => void;
}

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const useWorkoutStore = create<WorkoutStoreState>()(
  persist(
    (set) => ({
      theme: 'light',
      palette: 'blue',
      isPro: false,
      largeTextMode: false,
      activeTab: 'workouts',
      selectedWorkoutId: null,
      workouts: STARTER_WORKOUTS,
      schedule: STARTER_SCHEDULE,

      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setPalette: (palette) => set({ palette }),
      setProStatus: (isPro) => set({ isPro }),
      toggleLargeText: () => set((s) => ({ largeTextMode: !s.largeTextMode })),
      setActiveTab: (activeTab) => set({ activeTab, selectedWorkoutId: null }),
      selectWorkout: (selectedWorkoutId) => set({ selectedWorkoutId }),

      addWorkout: (input) => {
        const created: Workout = {
          ...input,
          id: uid('wo'),
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ workouts: [created, ...s.workouts] }));
        return created;
      },

      updateWorkout: (id, patch) =>
        set((s) => ({
          workouts: s.workouts.map((w) => (w.id === id ? { ...w, ...patch } : w)),
        })),

      deleteWorkout: (id) =>
        set((s) => ({
          workouts: s.workouts.filter((w) => w.id !== id),
          schedule: s.schedule.filter((sc) => sc.workoutId !== id),
          selectedWorkoutId: s.selectedWorkoutId === id ? null : s.selectedWorkoutId,
        })),

      toggleFavorite: (id) =>
        set((s) => ({
          workouts: s.workouts.map((w) => (w.id === id ? { ...w, isFavorite: !w.isFavorite } : w)),
        })),

      addScheduledSession: (day, time, workoutId, repeatWeekly) =>
        set((s) => ({
          schedule: [...s.schedule, { id: uid('sched'), day, time, workoutId, repeatWeekly }],
        })),

      removeScheduledSession: (id) =>
        set((s) => ({
          schedule: s.schedule.filter((sc) => sc.id !== id),
        })),

      importBackup: (workouts, schedule) => set({ workouts, schedule }),
    }),
    {
      name: 'movedeck_vault_v1',
    }
  )
);
