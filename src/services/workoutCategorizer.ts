import type { DifficultyLevel, WorkoutCategory } from '../types/workout';

export interface WorkoutCategoryMeta {
  name: WorkoutCategory;
  emoji: string;
  description: string;
  keywords: string[];
}

export const WORKOUT_CATEGORIES: WorkoutCategoryMeta[] = [
  {
    name: 'Gentle & Low-Impact',
    emoji: '🚶',
    description: 'Joint-friendly chair, walking, balance, and senior/kid routines',
    keywords: ['chair', 'senior', 'gentle', 'low impact', 'low-impact', 'walking', 'walk', 'balance', 'beginner', 'knee friendly', 'arthritis', 'seated'],
  },
  {
    name: 'Mobility & Stretching',
    emoji: '🤸',
    description: 'Back relief, hip openers, posture, and daily stretching',
    keywords: ['stretch', 'stretching', 'mobility', 'flexibility', 'posture', 'back pain', 'sciatica', 'hip opener', 'warm up', 'warmup', 'cooldown', 'foam roll'],
  },
  {
    name: 'Yoga & Recovery',
    emoji: '🧘',
    description: 'Yoga flows, Pilates, breathwork, and restorative sessions',
    keywords: ['yoga', 'pilates', 'vinyasa', 'recovery', 'restorative', 'breathwork', 'tai chi', 'qigong', 'meditation'],
  },
  {
    name: 'Upper Body',
    emoji: '💪',
    description: 'Arms, shoulders, chest, back, and push/pull strength',
    keywords: ['upper body', 'arms', 'bicep', 'tricep', 'shoulder', 'chest', 'back workout', 'pushup', 'push-up', 'pullup', 'pull-up', 'bench', 'row'],
  },
  {
    name: 'Lower Body & Glutes',
    emoji: '🦵',
    description: 'Legs, squats, glutes, lunges, and lower-body power',
    keywords: ['leg day', 'lower body', 'glute', 'glutes', 'squat', 'lunge', 'deadlift', 'hamstring', 'quad', 'calves', 'booty', 'hip thrust'],
  },
  {
    name: 'Core & Abs',
    emoji: '🔥',
    description: 'Planks, core stability, and ab circuits',
    keywords: ['abs', 'core', 'plank', 'crunch', 'oblique', 'six pack', 'stomach', 'hollow hold'],
  },
  {
    name: 'Cardio & HIIT',
    emoji: '⚡',
    description: 'Fat-burning intervals, jump rope, running, and conditioning',
    keywords: ['hiit', 'cardio', 'tabata', 'amrap', 'emom', 'sprint', 'burpee', 'jump rope', 'running', 'conditioning', 'fat burn'],
  },
  {
    name: 'Boxing & Combat',
    emoji: '🥊',
    description: 'Boxing combos, heavy bag rounds, Muay Thai, MMA, shadowboxing & mace/combat conditioning',
    keywords: [
      'boxing',
      'heavy bag',
      'shadowbox',
      'muay thai',
      'kickboxing',
      'mma',
      'ufc',
      'jab',
      'cross',
      'uppercut',
      'sparring',
      'punch',
      'footwork',
      'bjj',
      'jiu jitsu',
      'wrestling',
      'martial arts',
      'mace',
      'gada',
      'combat',
    ],
  },
  {
    name: 'Strength & Weights',
    emoji: '🏋️',
    description: 'Dumbbell, kettlebell, barbell, and progressive strength',
    keywords: ['strength', 'dumbbell', 'kettlebell', 'barbell', 'hypertrophy', 'weights', 'gym', 'lifting'],
  },
  {
    name: 'Full Body',
    emoji: '✨',
    description: 'All-in-one total body workouts you can do anywhere',
    keywords: ['full body', 'total body', 'whole body', 'circuit', 'home workout', 'bodyweight'],
  },
];

export function autoDetectWorkoutCategory(input: {
  title?: string;
  description?: string;
  exercises?: string[];
}): WorkoutCategory {
  const text = [input.title || '', input.title || '', input.description || '', ...(input.exercises || [])]
    .join(' ')
    .toLowerCase();

  let best: WorkoutCategory = 'Full Body';
  let bestScore = 0;

  for (const cat of WORKOUT_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (text.includes(kw)) score += kw.includes(' ') ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cat.name;
    }
  }
  return best;
}

export function autoDetectEquipment(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('heavy bag') || lower.includes('boxing') || lower.includes('gloves')) return 'Heavy Bag & Gloves';
  if (lower.includes('mace') || lower.includes('gada')) return 'Mace / Gada';
  if (lower.includes('dumbbell')) return 'Dumbbells';
  if (lower.includes('kettlebell')) return 'Kettlebell';
  if (lower.includes('band')) return 'Resistance Bands';
  if (lower.includes('barbell') || lower.includes('cable') || lower.includes('machine')) return 'Gym Equipment';
  if (lower.includes('chair')) return 'Sturdy Chair';
  if (lower.includes('mat') || lower.includes('yoga') || lower.includes('pilates')) return 'Yoga Mat';
  return 'No Equipment (Bodyweight)';
}

export function autoDetectDifficulty(text: string): DifficultyLevel {
  const lower = text.toLowerCase();
  if (/(gentle|beginner|senior|chair|stretch|recovery|easy|low impact|low-impact|walk)/.test(lower)) return 'Gentle';
  if (/(hiit|intense|advanced|extreme|tabata|heavy|shred|brutal)/.test(lower)) return 'Intense';
  return 'Moderate';
}

export function getWorkoutCategoryMeta(category: WorkoutCategory): WorkoutCategoryMeta {
  return WORKOUT_CATEGORIES.find((c) => c.name === category) || WORKOUT_CATEGORIES[WORKOUT_CATEGORIES.length - 1];
}
