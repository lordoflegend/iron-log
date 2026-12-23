import { useState } from 'react';
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '@/types/workout';

interface MuscleBodyMapProps {
  /** Exercise highlight mode */
  primaryMuscle?: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  /** Heatmap mode: normalized 0..1 intensity per muscle */
  heatmap?: Partial<Record<MuscleGroup, number>>;
  /** Optional interactive click handler (e.g. toggling muscles in custom exercise modal) */
  onMuscleClick?: (muscle: MuscleGroup) => void;
  /** Compact size for tighter containers */
  compact?: boolean;
  /** Show legend beneath diagram */
  showLegend?: boolean;
}

const ALL_ANATOMY_MUSCLES: MuscleGroup[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'lower_back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quadriceps',
  'hamstrings',
  'glutes',
  'calves',
  'abdominals',
];

const CARDIO_MUSCLES: MuscleGroup[] = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals'];

export function MuscleBodyMap({
  primaryMuscle,
  secondaryMuscles = [],
  heatmap,
  onMuscleClick,
  compact = false,
  showLegend = true,
}: MuscleBodyMapProps) {
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);

  const isHeatmapMode = Boolean(heatmap);

  const getMuscleStyle = (muscle: MuscleGroup) => {
    if (isHeatmapMode && heatmap) {
      const intensity = heatmap[muscle] ?? 0;
      if (intensity <= 0) {
        return {
          fill: '#1e293b',
          stroke: '#334155',
          strokeWidth: 1,
          opacity: 0.9,
        };
      }
      if (intensity >= 0.75) {
        return {
          fill: '#3b82f6',
          stroke: '#93c5fd',
          strokeWidth: 1.3,
          opacity: 1,
        };
      }
      if (intensity >= 0.45) {
        return {
          fill: '#2563eb',
          stroke: '#60a5fa',
          strokeWidth: 1.1,
          opacity: 0.85,
        };
      }
      return {
        fill: '#0284c7',
        stroke: '#38bdf8',
        strokeWidth: 1,
        opacity: 0.55,
      };
    }

    // Exercise mode
    const isPrimary =
      primaryMuscle === muscle ||
      (primaryMuscle === 'full_body' && ALL_ANATOMY_MUSCLES.includes(muscle)) ||
      (primaryMuscle === 'cardio' && CARDIO_MUSCLES.includes(muscle));

    const isSecondary =
      !isPrimary &&
      (secondaryMuscles.includes(muscle) ||
        (secondaryMuscles.includes('full_body') && ALL_ANATOMY_MUSCLES.includes(muscle)) ||
        (secondaryMuscles.includes('cardio') && CARDIO_MUSCLES.includes(muscle)));

    if (isPrimary) {
      return {
        fill: '#3b82f6',
        stroke: '#93c5fd',
        strokeWidth: 1.3,
        opacity: 1,
      };
    }
    if (isSecondary) {
      return {
        fill: '#38bdf8',
        stroke: '#7dd3fc',
        strokeWidth: 1.1,
        opacity: 0.48,
      };
    }
    return {
      fill: '#1e293b',
      stroke: '#334155',
      strokeWidth: 0.9,
      opacity: 0.9,
    };
  };

  const regionProps = (muscle: MuscleGroup) => {
    const style = getMuscleStyle(muscle);
    const isHovered = hoveredMuscle === muscle;
    return {
      fill: style.fill,
      fillOpacity: isHovered ? Math.min(1, style.opacity + 0.15) : style.opacity,
      stroke: isHovered ? '#e2e8f0' : style.stroke,
      strokeWidth: isHovered ? style.strokeWidth + 0.5 : style.strokeWidth,
      className: `transition-all duration-150 ${onMuscleClick ? 'cursor-pointer' : 'cursor-default'}`,
      onMouseEnter: () => setHoveredMuscle(muscle),
      onMouseLeave: () => setHoveredMuscle(null),
      onClick: onMuscleClick ? () => onMuscleClick(muscle) : undefined,
    };
  };

  return (
    <div className="rounded-2xl bg-slate-950/60 border border-slate-800/90 p-3.5 sm:p-4 space-y-2.5">
      {/* Top Bar: Front/Back labels & hover readout */}
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-slate-500">
          Target Muscles
        </span>
        <span className="font-medium text-blue-300 min-h-4">
          {hoveredMuscle
            ? MUSCLE_GROUP_LABELS[hoveredMuscle]
            : primaryMuscle
              ? MUSCLE_GROUP_LABELS[primaryMuscle]
              : isHeatmapMode
                ? 'Hover muscle to inspect'
                : ''}
        </span>
      </div>

      {/* Dual Front & Back Anatomical SVGs */}
      <div
        className={`grid grid-cols-2 gap-3 sm:gap-4 items-center justify-items-center ${
          compact ? 'max-w-[270px] mx-auto' : 'max-w-[340px] mx-auto'
        }`}
      >
        {/* FRONT VIEW */}
        <div className="flex flex-col items-center w-full">
          <svg
            viewBox="0 0 200 404"
            className="w-full h-auto max-h-60 select-none"
            role="img"
            aria-label="Front anatomy muscle diagram"
          >
            {/* Base silhouette: head, neck, torso frame, knees, feet */}
            <g fill="#131c2e" stroke="#28354d" strokeWidth="1.2">
              {/* Head */}
              <ellipse cx="100" cy="28" rx="15" ry="19" />
              {/* Neck */}
              <path d="M92 46 L108 46 L111 62 L89 62 Z" />
              {/* Torso & pelvis base */}
              <path d="M68 68 Q100 60 132 68 L138 118 L128 188 L132 212 Q100 226 68 212 L72 188 L62 118 Z" />
              {/* Arms base */}
              <path d="M65 72 L47 104 L35 198 L46 202 L60 152 L68 114 Z" />
              <path d="M135 72 L153 104 L165 198 L154 202 L140 152 L132 114 Z" />
              {/* Hands */}
              <ellipse cx="38" cy="214" rx="7" ry="13" transform="rotate(8 38 214)" />
              <ellipse cx="162" cy="214" rx="7" ry="13" transform="rotate(-8 162 214)" />
              {/* Legs base */}
              <path d="M68 206 L97 216 L94 374 L74 374 L65 292 Z" />
              <path d="M132 206 L103 216 L106 374 L126 374 L135 292 Z" />
              {/* Feet */}
              <ellipse cx="82" cy="384" rx="12" ry="8" />
              <ellipse cx="118" cy="384" rx="12" ry="8" />
            </g>

            {/* TRAPS (Front upper slopes) */}
            <g {...regionProps('traps')}>
              <path d="M91 54 L69 68 L83 72 L94 63 Z" />
              <path d="M109 54 L131 68 L117 72 L106 63 Z" />
            </g>

            {/* SHOULDERS (Anterior/Lateral Delts) */}
            <g {...regionProps('shoulders')}>
              <path d="M68 68 Q51 72 48 92 Q50 105 62 103 Q67 90 70 76 Z" />
              <path d="M132 68 Q149 72 152 92 Q150 105 138 103 Q133 90 130 76 Z" />
            </g>

            {/* CHEST (Pectoralis Major) */}
            <g {...regionProps('chest')}>
              <path d="M70 74 Q86 70 98 76 L98 111 Q82 115 68 105 Q65 90 70 74 Z" />
              <path d="M130 74 Q114 70 102 76 L102 111 Q118 115 132 105 Q135 90 130 74 Z" />
            </g>

            {/* LATS (Front visible underarm edge) */}
            <g {...regionProps('lats')}>
              <path d="M66 108 L73 114 L74 146 L67 136 Z" />
              <path d="M134 108 L127 114 L126 146 L133 136 Z" />
            </g>

            {/* BICEPS */}
            <g {...regionProps('biceps')}>
              <path d="M51 104 Q45 124 49 148 Q58 150 63 142 Q66 122 63 105 Z" />
              <path d="M149 104 Q155 124 151 148 Q142 150 137 142 Q134 122 137 105 Z" />
            </g>

            {/* FOREARMS */}
            <g {...regionProps('forearms')}>
              <path d="M47 152 Q39 174 36 198 L45 200 Q54 176 59 154 Z" />
              <path d="M153 152 Q161 174 164 198 L155 200 Q146 176 141 154 Z" />
            </g>

            {/* ABDOMINALS (Rectus + Obliques) */}
            <g {...regionProps('abdominals')}>
              {/* Left & Right 6-pack */}
              <rect x="85" y="117" width="13" height="15" rx="3" />
              <rect x="102" y="117" width="13" height="15" rx="3" />
              <rect x="85" y="135" width="13" height="15" rx="3" />
              <rect x="102" y="135" width="13" height="15" rx="3" />
              <rect x="86" y="153" width="12" height="15" rx="3" />
              <rect x="102" y="153" width="12" height="15" rx="3" />
              <path d="M87 171 L98 171 L98 192 Q90 190 87 171 Z" />
              <path d="M113 171 L102 171 L102 192 Q110 190 113 171 Z" />
              {/* Obliques */}
              <path d="M74 124 L82 126 L83 178 L73 170 Z" />
              <path d="M126 124 L118 126 L117 178 L127 170 Z" />
            </g>

            {/* QUADRICEPS */}
            <g {...regionProps('quadriceps')}>
              {/* Left quad */}
              <path d="M68 206 Q84 206 96 220 L95 284 Q88 294 76 290 Q64 260 68 206 Z" />
              {/* Right quad */}
              <path d="M132 206 Q116 206 104 220 L105 284 Q112 294 124 290 Q136 260 132 206 Z" />
            </g>

            {/* CALVES (Front lower-leg contour) */}
            <g {...regionProps('calves')}>
              <path d="M74 306 Q68 332 76 366 L84 366 Q80 336 81 308 Z" />
              <path d="M89 310 Q95 332 90 364 L85 364 Q87 336 85 310 Z" />
              <path d="M126 306 Q132 332 124 366 L116 366 Q120 336 119 308 Z" />
              <path d="M111 310 Q105 332 110 364 L115 364 Q113 336 115 310 Z" />
            </g>
          </svg>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-1">
            Front
          </span>
        </div>

        {/* BACK VIEW */}
        <div className="flex flex-col items-center w-full">
          <svg
            viewBox="0 0 200 404"
            className="w-full h-auto max-h-60 select-none"
            role="img"
            aria-label="Back anatomy muscle diagram"
          >
            {/* Base silhouette */}
            <g fill="#131c2e" stroke="#28354d" strokeWidth="1.2">
              <ellipse cx="100" cy="28" rx="15" ry="19" />
              <path d="M92 46 L108 46 L111 62 L89 62 Z" />
              <path d="M68 68 Q100 60 132 68 L138 118 L128 188 L132 212 Q100 226 68 212 L72 188 L62 118 Z" />
              <path d="M65 72 L47 104 L35 198 L46 202 L60 152 L68 114 Z" />
              <path d="M135 72 L153 104 L165 198 L154 202 L140 152 L132 114 Z" />
              <ellipse cx="38" cy="214" rx="7" ry="13" transform="rotate(8 38 214)" />
              <ellipse cx="162" cy="214" rx="7" ry="13" transform="rotate(-8 162 214)" />
              <path d="M68 206 L97 216 L94 374 L74 374 L65 292 Z" />
              <path d="M132 206 L103 216 L106 374 L126 374 L135 292 Z" />
              <ellipse cx="82" cy="384" rx="12" ry="8" />
              <ellipse cx="118" cy="384" rx="12" ry="8" />
            </g>

            {/* TRAPS (Back diamond) */}
            <g {...regionProps('traps')}>
              <path d="M100 50 L125 69 L114 96 L100 112 L86 96 L75 69 Z" />
            </g>

            {/* SHOULDERS (Posterior Delts) */}
            <g {...regionProps('shoulders')}>
              <path d="M72 69 Q52 73 48 93 Q52 106 64 102 Q70 89 74 75 Z" />
              <path d="M128 69 Q148 73 152 93 Q148 106 136 102 Q130 89 126 75 Z" />
            </g>

            {/* UPPER BACK (Rhomboids / Infraspinatus / Mid-back) */}
            <g {...regionProps('back')}>
              <path d="M74 78 L86 98 L98 114 L98 134 L74 122 Q68 104 74 78 Z" />
              <path d="M126 78 L114 98 L102 114 L102 134 L126 122 Q132 104 126 78 Z" />
            </g>

            {/* LATS (V-Taper Wings) */}
            <g {...regionProps('lats')}>
              <path d="M66 104 Q72 116 96 138 L92 162 Q76 158 72 146 Q64 126 66 104 Z" />
              <path d="M134 104 Q128 116 104 138 L108 162 Q124 158 128 146 Q136 126 134 104 Z" />
            </g>

            {/* LOWER BACK (Erector Spinae) */}
            <g {...regionProps('lower_back')}>
              <path d="M84 150 L98 144 L98 188 L82 186 Z" />
              <path d="M116 150 L102 144 L102 188 L118 186 Z" />
            </g>

            {/* TRICEPS */}
            <g {...regionProps('triceps')}>
              <path d="M51 103 Q44 126 49 148 Q58 150 64 142 Q66 120 63 104 Z" />
              <path d="M149 103 Q156 126 151 148 Q142 150 136 142 Q134 120 137 104 Z" />
            </g>

            {/* FOREARMS (Back extensors) */}
            <g {...regionProps('forearms')}>
              <path d="M47 152 Q39 174 36 198 L45 200 Q54 176 59 154 Z" />
              <path d="M153 152 Q161 174 164 198 L155 200 Q146 176 141 154 Z" />
            </g>

            {/* GLUTES */}
            <g {...regionProps('glutes')}>
              <path d="M72 190 Q86 188 99 194 L99 236 Q82 242 69 226 Q66 206 72 190 Z" />
              <path d="M128 190 Q114 188 101 194 L101 236 Q118 242 131 226 Q134 206 128 190 Z" />
            </g>

            {/* HAMSTRINGS */}
            <g {...regionProps('hamstrings')}>
              <path d="M70 236 Q84 244 97 238 L95 294 Q84 300 72 292 Q66 266 70 236 Z" />
              <path d="M130 236 Q116 244 103 238 L105 294 Q116 300 128 292 Q134 266 130 236 Z" />
            </g>

            {/* CALVES (Gastrocnemius & Soleus) */}
            <g {...regionProps('calves')}>
              <path d="M73 304 Q84 298 94 306 Q96 332 90 368 L77 368 Q68 332 73 304 Z" />
              <path d="M127 304 Q116 298 106 306 Q104 332 110 368 L123 368 Q132 332 127 304 Z" />
            </g>
          </svg>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-1">
            Back
          </span>
        </div>
      </div>

      {/* Legend */}
      {showLegend && (
        <div className="flex items-center justify-center gap-4 pt-1 border-t border-slate-800/70 text-[11px]">
          {isHeatmapMode ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1e293b] border border-slate-600" />
                None
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0284c7]/60 border border-sky-400" />
                Low
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2563eb] border border-blue-400" />
                Moderate
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3b82f6] border border-blue-300" />
                High Volume
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 border border-blue-300" />
                Primary
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-400/50 border border-sky-300" />
                Secondary
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
