import type { ScheduledSession, Workout } from '../types/workout';

const now = new Date().toISOString();

export const STARTER_WORKOUTS: Workout[] = [
  {
    id: 'wo-sample-1',
    title: '15-Minute Morning Mobility & Back Relief',
    sourceUrl: 'https://www.youtube.com/watch?v=sample-morning-mobility',
    platform: 'youtube',
    creator: '@dailyflowcoach',
    sourceSite: 'YouTube',
    imageUrl: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=80',
    photos: [
      'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=900&q=80',
    ],
    description: 'Gentle spine, hip, and shoulder opener anyone can do right out of bed — zero jumping.',
    category: 'Mobility & Stretching',
    difficulty: 'Gentle',
    equipment: 'Yoga Mat',
    durationMin: 15,
    exercises: [
      { name: 'Cat-Cow Spine Flow', sets: '2', reps: '45 sec', restSec: 15 },
      { name: 'World’s Greatest Stretch', sets: '2', reps: '6 each side', restSec: 20 },
      { name: 'Standing Shoulder Circles & Reach', sets: '2', reps: '30 sec', restSec: 15 },
      { name: 'Child’s Pose Deep Breathing', sets: '1', reps: '60 sec', restSec: 0 },
    ],
    notes: 'Feels amazing first thing in the morning.',
    isFavorite: true,
    createdAt: now,
  },
  {
    id: 'wo-sample-2',
    title: '20-Minute Dumbbell Full Body Burn',
    sourceUrl: 'https://www.instagram.com/reel/sample-dumbbell-full-body/',
    platform: 'instagram',
    creator: '@coachmaya.fit',
    sourceSite: 'Instagram',
    imageUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80',
    photos: [
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=900&q=80',
    ],
    description: 'Simple 4-move dumbbell circuit hitting legs, back, shoulders, and core.',
    category: 'Strength & Weights',
    difficulty: 'Moderate',
    equipment: 'Dumbbells',
    durationMin: 20,
    exercises: [
      { name: 'Goblet Squats', sets: '3', reps: '12 reps', restSec: 45 },
      { name: 'Bent-Over Dumbbell Rows', sets: '3', reps: '12 reps', restSec: 45 },
      { name: 'Standing Overhead Press', sets: '3', reps: '10 reps', restSec: 45 },
      { name: 'Romanian Deadlifts', sets: '3', reps: '12 reps', restSec: 60 },
    ],
    notes: 'Use light weights on set 1 to warm up.',
    isFavorite: true,
    createdAt: now,
  },
  {
    id: 'wo-sample-3',
    title: '10-Minute Standing Core & Low-Impact Walk',
    sourceUrl: 'https://www.tiktok.com/@movedeck/video/sample-standing-core',
    platform: 'tiktok',
    creator: '@easyfitnesshome',
    sourceSite: 'TikTok',
    imageUrl: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=80',
    photos: [
      'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=900&q=80',
    ],
    description: 'No floor crunches needed! Fun, knee-friendly standing core & cardio routine for all ages.',
    category: 'Gentle & Low-Impact',
    difficulty: 'Gentle',
    equipment: 'No Equipment (Bodyweight)',
    durationMin: 10,
    exercises: [
      { name: 'High-Knee March in Place', sets: '2', reps: '45 sec', restSec: 15 },
      { name: 'Standing Cross-Body Knee Taps', sets: '2', reps: '45 sec', restSec: 15 },
      { name: 'Side-to-Side Step & Punch', sets: '2', reps: '45 sec', restSec: 15 },
      { name: 'Slow Standing Side Bends', sets: '2', reps: '30 sec', restSec: 15 },
    ],
    notes: 'Great for grandparents, kids, or quick office breaks.',
    isFavorite: false,
    createdAt: now,
  },
];

export const STARTER_SCHEDULE: ScheduledSession[] = [
  { id: 'sched-1', day: 'Mon', time: '07:30', workoutId: 'wo-sample-2', repeatWeekly: true },
  { id: 'sched-2', day: 'Wed', time: '07:30', workoutId: 'wo-sample-1', repeatWeekly: true },
  { id: 'sched-3', day: 'Fri', time: '07:30', workoutId: 'wo-sample-3', repeatWeekly: true },
];
