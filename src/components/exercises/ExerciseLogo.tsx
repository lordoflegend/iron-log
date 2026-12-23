import type { Exercise, MuscleGroup } from '@/types/workout';

type ExerciseGlyph =
  | 'bench_press'
  | 'incline_press'
  | 'squat'
  | 'deadlift'
  | 'overhead_press'
  | 'pull_up'
  | 'lat_pulldown'
  | 'cable_row'
  | 'cable_fly'
  | 'cable_isolation'
  | 'dumbbell'
  | 'ez_bar'
  | 'barbell'
  | 'leg_machine'
  | 'chest_machine'
  | 'kettlebell'
  | 'bodyweight'
  | 'cardio';

const MUSCLE_THEME: Record<
  MuscleGroup,
  { bg: string; border: string; stroke: string; accent: string }
> = {
  chest: {
    bg: 'from-blue-500/20 to-blue-600/5',
    border: 'border-blue-500/30',
    stroke: '#60a5fa',
    accent: '#93c5fd',
  },
  back: {
    bg: 'from-indigo-500/20 to-indigo-600/5',
    border: 'border-indigo-500/30',
    stroke: '#818cf8',
    accent: '#a5b4fc',
  },
  lats: {
    bg: 'from-cyan-500/20 to-cyan-600/5',
    border: 'border-cyan-500/30',
    stroke: '#22d3ee',
    accent: '#67e8f9',
  },
  traps: {
    bg: 'from-sky-500/20 to-sky-600/5',
    border: 'border-sky-500/30',
    stroke: '#38bdf8',
    accent: '#7dd3fc',
  },
  lower_back: {
    bg: 'from-violet-500/20 to-violet-600/5',
    border: 'border-violet-500/30',
    stroke: '#a78bfa',
    accent: '#c4b5fd',
  },
  shoulders: {
    bg: 'from-amber-500/20 to-amber-600/5',
    border: 'border-amber-500/30',
    stroke: '#fbbf24',
    accent: '#fde68a',
  },
  biceps: {
    bg: 'from-rose-500/20 to-rose-600/5',
    border: 'border-rose-500/30',
    stroke: '#fb7185',
    accent: '#fda4af',
  },
  triceps: {
    bg: 'from-pink-500/20 to-pink-600/5',
    border: 'border-pink-500/30',
    stroke: '#f472b6',
    accent: '#f9a8d4',
  },
  forearms: {
    bg: 'from-orange-500/20 to-orange-600/5',
    border: 'border-orange-500/30',
    stroke: '#fb923c',
    accent: '#fdba74',
  },
  quadriceps: {
    bg: 'from-emerald-500/20 to-emerald-600/5',
    border: 'border-emerald-500/30',
    stroke: '#34d399',
    accent: '#6ee7b7',
  },
  hamstrings: {
    bg: 'from-teal-500/20 to-teal-600/5',
    border: 'border-teal-500/30',
    stroke: '#2dd4bf',
    accent: '#5eead4',
  },
  glutes: {
    bg: 'from-lime-500/20 to-lime-600/5',
    border: 'border-lime-500/30',
    stroke: '#a3e635',
    accent: '#bef264',
  },
  calves: {
    bg: 'from-green-500/20 to-green-600/5',
    border: 'border-green-500/30',
    stroke: '#4ade80',
    accent: '#86efac',
  },
  abdominals: {
    bg: 'from-yellow-500/20 to-yellow-600/5',
    border: 'border-yellow-500/30',
    stroke: '#facc15',
    accent: '#fef08a',
  },
  cardio: {
    bg: 'from-red-500/20 to-red-600/5',
    border: 'border-red-500/30',
    stroke: '#f87171',
    accent: '#fca5a5',
  },
  full_body: {
    bg: 'from-purple-500/20 to-purple-600/5',
    border: 'border-purple-500/30',
    stroke: '#c084fc',
    accent: '#d8b4fe',
  },
};

function resolveExerciseGlyph(exercise: Exercise): ExerciseGlyph {
  const n = exercise.name.toLowerCase();

  if (exercise.primaryMuscle === 'cardio' || n.includes('treadmill') || n.includes('stair') || n.includes('rowing machine')) {
    return 'cardio';
  }
  if (exercise.equipment === 'kettlebell' || n.includes('kettlebell')) {
    return 'kettlebell';
  }
  if (n.includes('incline')) {
    return 'incline_press';
  }
  if (n.includes('bench press')) {
    return 'bench_press';
  }
  if (n.includes('squat') && exercise.equipment !== 'machine') {
    return 'squat';
  }
  if (n.includes('deadlift') || n.includes('hip thrust')) {
    return 'deadlift';
  }
  if (n.includes('pull up') || n.includes('chin up') || n.includes('hanging')) {
    return 'pull_up';
  }
  if (n.includes('pulldown')) {
    return 'lat_pulldown';
  }
  if (n.includes('cable') && (n.includes('fly') || n.includes('crossover'))) {
    return 'cable_fly';
  }
  if (n.includes('cable') && (n.includes('row') || n.includes('face pull'))) {
    return 'cable_row';
  }
  if (exercise.equipment === 'cable') {
    return 'cable_isolation';
  }
  if (n.includes('overhead press') || n.includes('shoulder press') || n.includes('arnold')) {
    return 'overhead_press';
  }
  if (exercise.equipment === 'ez_bar' || n.includes('ez bar') || n.includes('skullcrusher') || n.includes('preacher')) {
    return 'ez_bar';
  }
  if (exercise.equipment === 'machine') {
    if (
      exercise.primaryMuscle === 'quadriceps' ||
      exercise.primaryMuscle === 'hamstrings' ||
      exercise.primaryMuscle === 'glutes' ||
      exercise.primaryMuscle === 'calves' ||
      n.includes('leg') ||
      n.includes('calf') ||
      n.includes('hack') ||
      n.includes('hip')
    ) {
      return 'leg_machine';
    }
    return 'chest_machine';
  }
  if (exercise.equipment === 'bodyweight' || n.includes('push up') || n.includes('dip') || n.includes('plank') || n.includes('ab wheel') || n.includes('burpee')) {
    return 'bodyweight';
  }
  if (exercise.equipment === 'dumbbell') {
    return 'dumbbell';
  }
  if (exercise.equipment === 'barbell' || exercise.equipment === 'smith_machine') {
    return 'barbell';
  }

  return 'dumbbell';
}

interface ExerciseLogoProps {
  exercise?: Exercise;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

export function ExerciseLogo({ exercise, size = 'md' }: ExerciseLogoProps) {
  const muscle = exercise?.primaryMuscle ?? 'chest';
  const theme = MUSCLE_THEME[muscle];
  const glyph = exercise ? resolveExerciseGlyph(exercise) : 'barbell';

  return (
    <div
      className={`${SIZE_CLASSES[size]} bg-gradient-to-br ${theme.bg} border ${theme.border} flex items-center justify-center shrink-0 overflow-hidden`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        className="w-[72%] h-[72%]"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderGlyph(glyph, theme.stroke, theme.accent)}
      </svg>
    </div>
  );
}

function renderGlyph(glyph: ExerciseGlyph, primary: string, accent: string) {
  switch (glyph) {
    case 'bench_press':
      return (
        <>
          {/* Barbell on top */}
          <line x1="5" y1="12" x2="31" y2="12" stroke={accent} strokeWidth="2" />
          <rect x="6" y="7.5" width="3" height="9" rx="1" fill={primary} />
          <rect x="27" y="7.5" width="3" height="9" rx="1" fill={primary} />
          {/* Bench pad & legs */}
          <rect x="9" y="21" width="18" height="3.5" rx="1.5" fill={primary} />
          <line x1="12" y1="24.5" x2="11" y2="30" stroke={primary} strokeWidth="2" />
          <line x1="24" y1="24.5" x2="25" y2="30" stroke={primary} strokeWidth="2" />
          {/* Upward press arrows */}
          <path d="M18 18.5 L18 14.5 M16 16.5 L18 14.5 L20 16.5" stroke={accent} strokeWidth="1.6" />
        </>
      );

    case 'incline_press':
      return (
        <>
          {/* Angled bar */}
          <line x1="7" y1="10" x2="29" y2="10" stroke={accent} strokeWidth="2" />
          <rect x="8" y="6.5" width="3" height="7" rx="1" fill={primary} />
          <rect x="25" y="6.5" width="3" height="7" rx="1" fill={primary} />
          {/* Incline bench */}
          <path d="M10 25 L20 16.5 L26 24.5" stroke={primary} strokeWidth="3.2" />
          <line x1="11" y1="26" x2="27" y2="26" stroke={primary} strokeWidth="2" />
          <line x1="14" y1="26" x2="13" y2="30" stroke={primary} strokeWidth="2" />
          <line x1="24" y1="26" x2="25" y2="30" stroke={primary} strokeWidth="2" />
        </>
      );

    case 'squat':
      return (
        <>
          {/* Rack uprights */}
          <line x1="11" y1="9" x2="11" y2="30" stroke={primary} strokeOpacity="0.45" strokeWidth="1.8" />
          <line x1="25" y1="9" x2="25" y2="30" stroke={primary} strokeOpacity="0.45" strokeWidth="1.8" />
          <line x1="8" y1="30" x2="28" y2="30" stroke={primary} strokeOpacity="0.45" strokeWidth="1.8" />
          {/* Loaded barbell */}
          <line x1="4" y1="13" x2="32" y2="13" stroke={accent} strokeWidth="2.2" />
          <rect x="5" y="8" width="3.5" height="10" rx="1" fill={primary} />
          <rect x="27.5" y="8" width="3.5" height="10" rx="1" fill={primary} />
          {/* Squat depth chevron */}
          <path d="M18 18 L18 26 M14.5 22.5 L18 26 L21.5 22.5" stroke={accent} strokeWidth="2" />
        </>
      );

    case 'deadlift':
      return (
        <>
          {/* Upward pull arrow */}
          <path d="M18 18 L18 8 M14 12 L18 8 L22 12" stroke={accent} strokeWidth="2.2" />
          {/* Heavy barbell on floor */}
          <line x1="4" y1="24" x2="32" y2="24" stroke={accent} strokeWidth="2.2" />
          <circle cx="9.5" cy="24" r="5" fill={primary} />
          <circle cx="9.5" cy="24" r="1.7" fill="#0b0f17" />
          <circle cx="26.5" cy="24" r="5" fill={primary} />
          <circle cx="26.5" cy="24" r="1.7" fill="#0b0f17" />
        </>
      );

    case 'overhead_press':
      return (
        <>
          <line x1="5" y1="11" x2="31" y2="11" stroke={accent} strokeWidth="2.2" />
          <rect x="6" y="7" width="3.5" height="8" rx="1" fill={primary} />
          <rect x="26.5" y="7" width="3.5" height="8" rx="1" fill={primary} />
          <path d="M13 28 L13 18 M10.5 20.5 L13 18 L15.5 20.5" stroke={primary} strokeWidth="2" />
          <path d="M23 28 L23 18 M20.5 20.5 L23 18 L25.5 20.5" stroke={primary} strokeWidth="2" />
        </>
      );

    case 'pull_up':
      return (
        <>
          {/* Pull-up bar */}
          <line x1="5" y1="9" x2="31" y2="9" stroke={accent} strokeWidth="2.6" />
          {/* Grip straps / hands */}
          <line x1="12" y1="9" x2="12" y2="16" stroke={primary} strokeWidth="2.2" />
          <line x1="24" y1="9" x2="24" y2="16" stroke={primary} strokeWidth="2.2" />
          {/* Upward pull arrow */}
          <path d="M18 29 L18 16 M14 20 L18 16 L22 20" stroke={primary} strokeWidth="2.2" />
        </>
      );

    case 'lat_pulldown':
      return (
        <>
          {/* Overhead pulley */}
          <circle cx="18" cy="7.5" r="2.5" stroke={accent} strokeWidth="1.8" />
          <line x1="18" y1="10" x2="18" y2="15" stroke={accent} strokeWidth="1.8" />
          {/* Wide lat bar */}
          <path d="M6 19 L11 15 L25 15 L30 19" stroke={primary} strokeWidth="2.4" />
          {/* Pull down arrow */}
          <path d="M18 20 L18 29 M14.5 25.5 L18 29 L21.5 25.5" stroke={accent} strokeWidth="2" />
        </>
      );

    case 'cable_row':
      return (
        <>
          {/* Weight stack */}
          <rect x="6" y="9" width="7" height="18" rx="1.5" stroke={primary} strokeWidth="1.8" />
          <line x1="6" y1="14" x2="13" y2="14" stroke={primary} strokeWidth="1.4" />
          <line x1="6" y1="19" x2="13" y2="19" stroke={primary} strokeWidth="1.4" />
          {/* Cable & horizontal pull */}
          <line x1="13" y1="18" x2="25" y2="18" stroke={accent} strokeWidth="1.8" />
          <path d="M23 14 L29 18 L23 22" stroke={primary} strokeWidth="2.2" />
        </>
      );

    case 'cable_fly':
      return (
        <>
          {/* Left & right pulley towers */}
          <line x1="6" y1="7" x2="6" y2="29" stroke={primary} strokeWidth="2.2" />
          <line x1="30" y1="7" x2="30" y2="29" stroke={primary} strokeWidth="2.2" />
          {/* Converging cables */}
          <path d="M6 12 Q13 15 16 21" stroke={accent} strokeWidth="1.8" />
          <path d="M30 12 Q23 15 20 21" stroke={accent} strokeWidth="1.8" />
          {/* Handles */}
          <circle cx="16" cy="22" r="2.2" fill={primary} />
          <circle cx="20" cy="22" r="2.2" fill={primary} />
        </>
      );

    case 'cable_isolation':
      return (
        <>
          {/* Pulley wheel */}
          <circle cx="18" cy="8" r="3" stroke={accent} strokeWidth="1.8" />
          <line x1="18" y1="11" x2="18" y2="19" stroke={accent} strokeWidth="1.8" />
          {/* Rope attachment */}
          <path d="M18 19 Q14 23 11 27" stroke={primary} strokeWidth="2.4" />
          <path d="M18 19 Q22 23 25 27" stroke={primary} strokeWidth="2.4" />
          <circle cx="11" cy="27.5" r="2" fill={accent} />
          <circle cx="25" cy="27.5" r="2" fill={accent} />
        </>
      );

    case 'dumbbell':
      return (
        <g transform="rotate(-35 18 18)">
          <line x1="10" y1="18" x2="26" y2="18" stroke={accent} strokeWidth="3" />
          <rect x="6" y="12" width="4.5" height="12" rx="1.5" fill={primary} />
          <rect x="25.5" y="12" width="4.5" height="12" rx="1.5" fill={primary} />
          <rect x="3.5" y="14" width="2.5" height="8" rx="1" fill={accent} />
          <rect x="30" y="14" width="2.5" height="8" rx="1" fill={accent} />
        </g>
      );

    case 'ez_bar':
      return (
        <>
          {/* W-shaped EZ bar */}
          <path
            d="M7 18 L12 18 L14.5 14.5 L18 20 L21.5 14.5 L24 18 L29 18"
            stroke={accent}
            strokeWidth="2.2"
          />
          <rect x="4.5" y="12.5" width="3.5" height="11" rx="1" fill={primary} />
          <rect x="28" y="12.5" width="3.5" height="11" rx="1" fill={primary} />
        </>
      );

    case 'barbell':
      return (
        <>
          <line x1="4" y1="18" x2="32" y2="18" stroke={accent} strokeWidth="2.4" />
          <rect x="6" y="11" width="3.5" height="14" rx="1" fill={primary} />
          <rect x="10.5" y="13.5" width="2.5" height="9" rx="0.8" fill={accent} />
          <rect x="26.5" y="11" width="3.5" height="14" rx="1" fill={primary} />
          <rect x="23" y="13.5" width="2.5" height="9" rx="0.8" fill={accent} />
        </>
      );

    case 'leg_machine':
      return (
        <>
          {/* Angled sled rail */}
          <line x1="9" y1="28" x2="28" y2="9" stroke={primary} strokeWidth="2.2" />
          {/* Foot plate */}
          <line x1="20" y1="9" x2="28" y2="17" stroke={accent} strokeWidth="3.2" />
          {/* Seat */}
          <path d="M8 20 L8 27 L15 27" stroke={primary} strokeWidth="2.8" />
          {/* Push arrow */}
          <path d="M13 21 L20 14 M16 14 L20 14 L20 18" stroke={accent} strokeWidth="1.8" />
        </>
      );

    case 'chest_machine':
      return (
        <>
          {/* Machine frame */}
          <rect x="14.5" y="7" width="7" height="22" rx="2" stroke={primary} strokeWidth="2" />
          {/* Dual converging lever arms */}
          <path d="M14.5 11 L7 15 L10 24" stroke={accent} strokeWidth="2.2" />
          <path d="M21.5 11 L29 15 L26 24" stroke={accent} strokeWidth="2.2" />
          <circle cx="10" cy="24" r="1.8" fill={primary} />
          <circle cx="26" cy="24" r="1.8" fill={primary} />
        </>
      );

    case 'kettlebell':
      return (
        <>
          {/* Handle */}
          <path d="M13 15 V11 A5 5 0 0 1 23 11 V15" stroke={accent} strokeWidth="2.6" />
          {/* Bell body */}
          <circle cx="18" cy="22" r="8" fill={primary} />
          <path d="M14.5 22 A3.5 3.5 0 0 1 21.5 22" stroke="#0b0f17" strokeOpacity="0.35" strokeWidth="1.8" />
        </>
      );

    case 'bodyweight':
      return (
        <>
          {/* Calisthenics figure / ring silhouette */}
          <circle cx="18" cy="9.5" r="3.2" fill={accent} />
          <path d="M9 17 L18 15 L27 17" stroke={primary} strokeWidth="2.6" />
          <line x1="18" y1="15" x2="18" y2="23" stroke={primary} strokeWidth="2.8" />
          <path d="M18 23 L13 30 M18 23 L23 30" stroke={primary} strokeWidth="2.4" />
        </>
      );

    case 'cardio':
      return (
        <>
          {/* Heartbeat / cardio wave */}
          <path
            d="M4 19 H10 L13.5 10 L18.5 26 L22.5 15 L25.5 19 H32"
            stroke={accent}
            strokeWidth="2.4"
          />
          <circle cx="13.5" cy="10" r="1.6" fill={primary} />
          <circle cx="18.5" cy="26" r="1.6" fill={primary} />
        </>
      );
  }
}
