import { useRef, useState } from 'react';
import {
  CloudLightning,
  Crosshair,
  Minus,
  Plus,
  RotateCcw,
  SunMedium,
  Zap,
} from 'lucide-react';
import type { CorridorFilter, CorridorId, OperatingMode, Signboard } from '../types/fleet';
import { statusColorHex, statusLabel } from '../utils/telemetry';

interface CorridorMapProps {
  signboards: Signboard[];
  selectedSignId: string | null;
  corridorFilter: CorridorFilter;
  onSelectSign: (id: string) => void;
  onBulkCorridorAction: (corridor: CorridorId | 'All', mode: OperatingMode) => void;
}

const CITY_LABELS = [
  { name: 'BENGALURU', x: 890, y: 80, primary: true },
  { name: 'Ramanagara', x: 806, y: 192 },
  { name: 'Mandya', x: 486, y: 258 },
  { name: 'Srirangapatna', x: 398, y: 278 },
  { name: 'MYSURU HUB', x: 366, y: 364, primary: true },
  { name: 'Nanjangud', x: 482, y: 396 },
  { name: 'Gundlupet', x: 562, y: 512 },
  { name: 'Hunsur', x: 254, y: 344 },
  { name: 'Kushalnagar', x: 204, y: 212 },
  { name: 'MADIKERI GHAT', x: 112, y: 126, primary: true },
];

export function CorridorMap({
  signboards,
  selectedSignId,
  corridorFilter,
  onSelectSign,
  onBulkCorridorAction,
}: CorridorMapProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [hoveredSign, setHoveredSign] = useState<Signboard | null>(null);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-pin="true"]')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: pan.x, oy: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragStart.current) return;
    setPan({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStart.current = null;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setZoom((z) => Math.min(2.6, Math.max(0.75, z + (e.deltaY < 0 ? 0.14 : -0.14))));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const isCorridorLit = (corridor: CorridorId) =>
    corridorFilter === 'All' || corridorFilter === corridor;

  return (
    <div className="glass-card rounded-2xl overflow-hidden flex flex-col">
      {/* Header & Bulk Corridor Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 dark:border-[#1F2937] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/15 text-orange-500">
            <Crosshair className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              Highway Corridor Digital Map
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              NH-275 Bengaluru–Mysuru • SH-17 Ghat • NH-766 Forest — Click any pin for Digital Twin
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="hidden md:inline text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            Bulk ({corridorFilter}):
          </span>
          <button
            onClick={() => onBulkCorridorAction(corridorFilter, 'force-100')}
            className="flex items-center gap-1 rounded-lg border border-orange-500/35 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/20 transition-colors"
          >
            <SunMedium className="h-3 w-3" /> Force 100%
          </button>
          <button
            onClick={() => onBulkCorridorAction(corridorFilter, 'strobe')}
            className="flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors"
          >
            <CloudLightning className="h-3 w-3" /> Storm Strobe
          </button>
          <button
            onClick={() => onBulkCorridorAction(corridorFilter, 'auto')}
            className="flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 transition-colors"
          >
            <Zap className="h-3 w-3" /> Auto Mode
          </button>
        </div>
      </div>

      {/* Interactive SVG Map Viewport */}
      <div className="relative h-[430px] sm:h-[490px] w-full overflow-hidden telemetry-grid-bg bg-[#0a101d] select-none">
        <svg
          viewBox="0 0 1000 560"
          className={`h-full w-full ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleWheel}
        >
          <defs>
            <filter id="glowOrange" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glowRed" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id="ghatZone" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="forestZone" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: '500px 280px' }}>
            {/* Topographic terrain contours */}
            <ellipse cx="185" cy="210" rx="185" ry="145" fill="url(#ghatZone)" />
            <ellipse cx="480" cy="465" rx="165" ry="100" fill="url(#forestZone)" />
            <path
              d="M40 120 Q160 80 260 185 T340 365"
              fill="none"
              stroke="rgba(6,182,212,0.16)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
            <path
              d="M360 390 Q460 370 570 430 T640 535"
              fill="none"
              stroke="rgba(16,185,129,0.16)"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
            <text x="58" y="318" fill="rgba(34,211,238,0.34)" fontSize="9.5" fontFamily="JetBrains Mono, monospace" letterSpacing="1.8">
              WESTERN GHATS FOG ZONE
            </text>
            <text x="546" y="452" fill="rgba(52,211,153,0.32)" fontSize="9.5" fontFamily="JetBrains Mono, monospace" letterSpacing="1.8">
              BANDIPUR CORRIDOR
            </text>

            {/* NH-275 Expressway Path */}
            <g opacity={isCorridorLit('NH-275 Mysuru') ? 1 : 0.22}>
              <path
                d="M915 96 L848 122 C805 142 785 164 752 184 C718 206 696 226 668 242 C634 260 608 270 576 276 C540 282 515 288 486 292 C454 297 430 304 406 314 L388 334"
                fill="none"
                stroke="#1E293B"
                strokeWidth="14"
                strokeLinecap="round"
              />
              <path
                d="M915 96 L848 122 C805 142 785 164 752 184 C718 206 696 226 668 242 C634 260 608 270 576 276 C540 282 515 288 486 292 C454 297 430 304 406 314 L388 334"
                fill="none"
                stroke="#F97316"
                strokeWidth="3"
                strokeDasharray="10 8"
                strokeLinecap="round"
                opacity="0.72"
              />
              <text x="615" y="192" fill="#FDBA74" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace" transform="rotate(-24 615 192)">
                NH-275 EXPRESSWAY
              </text>
            </g>

            {/* SH-17 Ghat Corridor Path */}
            <g opacity={isCorridorLit('SH-17 Ghat') ? 1 : 0.22}>
              <path
                d="M388 334 C356 322 330 318 304 312 C266 302 238 278 204 244 C172 212 146 184 112 162 L84 148"
                fill="none"
                stroke="#1E293B"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M388 334 C356 322 330 318 304 312 C266 302 238 278 204 244 C172 212 146 184 112 162 L84 148"
                fill="none"
                stroke="#06B6D4"
                strokeWidth="2.8"
                strokeDasharray="8 6"
                strokeLinecap="round"
                opacity="0.82"
              />
              <text x="155" y="268" fill="#67E8F9" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace" transform="rotate(36 155 268)">
                SH-17 GHAT
              </text>
            </g>

            {/* NH-766 Forest Corridor Path */}
            <g opacity={isCorridorLit('NH-766') ? 1 : 0.22}>
              <path
                d="M388 334 C404 356 414 374 424 392 C436 414 446 435 454 456 C468 478 486 496 504 508 L528 530"
                fill="none"
                stroke="#1E293B"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M388 334 C404 356 414 374 424 392 C436 414 446 435 454 456 C468 478 486 496 504 508 L528 530"
                fill="none"
                stroke="#10B981"
                strokeWidth="2.8"
                strokeDasharray="8 6"
                strokeLinecap="round"
                opacity="0.78"
              />
              <text x="352" y="458" fill="#6EE7B7" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace" transform="rotate(62 352 458)">
                NH-766
              </text>
            </g>

            {/* Hub cities */}
            {CITY_LABELS.map((city) => (
              <g key={city.name} className="pointer-events-none">
                {city.primary && (
                  <circle cx={city.x} cy={city.y + 12} r="4" fill="#F8FAFC" opacity="0.65" />
                )}
                <text
                  x={city.x}
                  y={city.y}
                  textAnchor="middle"
                  fill={city.primary ? '#F1F5F9' : '#94A3B8'}
                  fontSize={city.primary ? '11.5' : '9.5'}
                  fontWeight={city.primary ? '800' : '600'}
                  letterSpacing={city.primary ? '1.1' : '0.3'}
                  opacity={city.primary ? 0.92 : 0.72}
                >
                  {city.name}
                </text>
              </g>
            ))}

            {/* 12 Smart Signboard Pins */}
            {signboards.map((sign) => {
              const color = statusColorHex(sign.status);
              const isSelected = sign.id === selectedSignId;
              const isDimmed = !isCorridorLit(sign.corridor);

              return (
                <g
                  key={sign.id}
                  data-pin="true"
                  transform={`translate(${sign.mapPos.x}, ${sign.mapPos.y})`}
                  opacity={isDimmed ? 0.25 : 1}
                  className="cursor-pointer"
                  onClick={() => onSelectSign(sign.id)}
                  onMouseEnter={() => setHoveredSign(sign)}
                  onMouseLeave={() => setHoveredSign(null)}
                >
                  {/* Animated pulsing ring for damaged/critical or selected */}
                  {(sign.status === 'damaged' || isSelected) && (
                    <circle
                      r="16"
                      fill={color}
                      fillOpacity="0.24"
                      style={{
                        transformBox: 'fill-box',
                        transformOrigin: 'center',
                        animation: 'pulseRing 1.6s ease-out infinite',
                      }}
                    />
                  )}
                  {/* Outer halo */}
                  <circle
                    r={isSelected ? 13 : 10}
                    fill={color}
                    fillOpacity="0.22"
                    stroke={isSelected ? '#FFFFFF' : color}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                    filter={sign.status === 'damaged' ? 'url(#glowRed)' : undefined}
                  />
                  {/* Inner core */}
                  <circle r="5" fill={color} />
                  {/* Pole ID tag */}
                  <g transform="translate(0, 22)">
                    <rect
                      x="-33"
                      y="-9"
                      width="66"
                      height="15"
                      rx="4"
                      fill="rgba(9,13,22,0.88)"
                      stroke={color}
                      strokeOpacity={isSelected ? 1 : 0.55}
                      strokeWidth="1"
                    />
                    <text
                      textAnchor="middle"
                      y="2"
                      fill="#F8FAFC"
                      fontSize="7.6"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                    >
                      {sign.id.replace('EV-', '')}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>

        {/* Map Zoom Controls */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.min(2.6, z + 0.25))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0F172A]/90 text-slate-200 hover:border-orange-500 hover:text-orange-400 transition-colors"
            title="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0F172A]/90 text-slate-200 hover:border-orange-500 hover:text-orange-400 transition-colors"
            title="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={resetView}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0F172A]/90 text-slate-200 hover:border-orange-500 hover:text-orange-400 transition-colors"
            title="Reset map view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Map Legend */}
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-xl border border-slate-700/80 bg-[#090D16]/90 px-3 py-2 backdrop-blur-md">
          <LegendItem color="#10B981" label="Optimal" />
          <LegendItem color="#F59E0B" label="Eco / Low Batt" />
          <LegendItem color="#EF4444" label="Damaged / Fault" pulse />
          <LegendItem color="#64748B" label="Maintenance" />
          <span className="hidden sm:inline font-mono text-[10px] text-slate-500">
            Scroll to zoom • Drag to pan
          </span>
        </div>

        {/* Floating hover preview card */}
        {hoveredSign && (
          <div className="pointer-events-none absolute left-3 top-3 w-60 rounded-xl border border-slate-600/80 bg-[#090D16]/95 p-3 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-white">{hoveredSign.id}</span>
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: `${statusColorHex(hoveredSign.status)}22`,
                  color: statusColorHex(hoveredSign.status),
                }}
              >
                {statusLabel(hoveredSign.status)}
              </span>
            </div>
            <div className="mt-0.5 text-xs font-medium text-slate-300 truncate">{hoveredSign.name}</div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px] tabular-nums">
              <div className="rounded bg-slate-800/80 px-1.5 py-1">
                <div className="text-slate-400">SoC</div>
                <div className="font-bold text-emerald-400">{Math.round(hoveredSign.telemetry.batterySocPct)}%</div>
              </div>
              <div className="rounded bg-slate-800/80 px-1.5 py-1">
                <div className="text-slate-400">OUT</div>
                <div className="font-bold text-orange-400">{hoveredSign.telemetry.currentBrightnessPct}%</div>
              </div>
              <div className="rounded bg-slate-800/80 px-1.5 py-1">
                <div className="text-slate-400">TILT</div>
                <div className={`font-bold ${hoveredSign.telemetry.poleTiltDeg > 15 ? 'text-red-400' : 'text-cyan-400'}`}>
                  {hoveredSign.telemetry.poleTiltDeg.toFixed(1)}°
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LegendItem({ color, label, pulse = false }: { color: string; label: string; pulse?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
      <span className="relative flex h-2.5 w-2.5">
        {pulse && (
          <span
            className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
            style={{ backgroundColor: color }}
          />
        )}
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      </span>
      {label}
    </div>
  );
}
