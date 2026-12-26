export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'youtube'
  | 'pinterest'
  | 'x'
  | 'reddit'
  | 'web';

export type WorkoutCategory =
  | 'Full Body'
  | 'Upper Body'
  | 'Lower Body & Glutes'
  | 'Core & Abs'
  | 'Cardio & HIIT'
  | 'Mobility & Stretching'
  | 'Yoga & Recovery'
  | 'Gentle & Low-Impact'
  | 'Strength & Weights'
  | 'Boxing & Combat';

export type DifficultyLevel = 'Gentle' | 'Moderate' | 'Intense';

export type WeekdayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface ExerciseItem {
  name: string;
  sets: string;
  reps: string;
  restSec: number;
  photoUrl?: string;
}

export interface Workout {
  id: string;
  title: string;
  sourceUrl: string;
  platform: SocialPlatform;
  creator: string;
  creatorAvatarUrl?: string;
  sourceSite: string;
  imageUrl: string;
  photos: string[];
  description: string;
  category: WorkoutCategory;
  difficulty: DifficultyLevel;
  equipment: string;
  durationMin: number;
  exercises: ExerciseItem[];
  notes: string;
  isFavorite: boolean;
  createdAt: string;
}

export interface ScheduledSession {
  id: string;
  day: WeekdayKey;
  time: string; // HH:MM (24-hour)
  workoutId: string;
  repeatWeekly: boolean;
}

export interface ExtractedWorkoutPayload {
  sourceUrl: string;
  platform: SocialPlatform;
  title: string;
  description: string;
  imageUrl: string;
  photos: string[];
  creator: string;
  creatorAvatarUrl?: string;
  sourceSite: string;
  durationMin: number;
  exercises: ExerciseItem[];
  extractionMethod: 'oembed' | 'structured' | 'opengraph' | 'apify-social' | 'fallback';
  needsCaptionPaste: boolean;
}

export type ActiveTab = 'workouts' | 'calendar' | 'settings';

export type ColorPalette = 'blue' | 'pink' | 'green' | 'purple' | 'sunset' | 'gold';
