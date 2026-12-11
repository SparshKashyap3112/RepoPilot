import React, { useState } from 'react';
import { CheckCircle2, Bot, Search, ShieldCheck } from 'lucide-react';

interface ConstellationNodeBadge {
  id: 'quality' | 'agents' | 'review' | 'guard';
  label: string;
  accent: 'lime' | 'amber';
  positionClass: string;
  connectedNodeId: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BADGES: ConstellationNodeBadge[] = [
  {
    id: 'quality',
    label: 'Code Quality',
    accent: 'lime',
    positionClass: 'top-[40%] left-[2%] sm:left-[4%]',
    connectedNodeId: 'n1',
    icon: CheckCircle2,
  },
  {
    id: 'agents',
    label: 'Agent Center',
    accent: 'amber',
    positionClass: 'top-[13%] right-[4%] sm:right-[7%]',
    connectedNodeId: 'n3',
    icon: Bot,
  },
  {
    id: 'review',
    label: 'Code Review & Findings',
    accent: 'amber',
    positionClass: 'bottom-[8%] left-[12%] sm:left-[15%]',
    connectedNodeId: 'n5',
    icon: Search,
  },
  {
    id: 'guard',
    label: 'MachineGuard',
    accent: 'lime',
    positionClass: 'bottom-[14%] right-[4%] sm:right-[8%]',
    connectedNodeId: 'n4',
    icon: ShieldCheck,
  },
];

const GRAPH_NODES = [
  { id: 'n1', x: 120, y: 120, color: '#A3FF33', r: 4.5, delay: '0s' },
  { id: 'n2', x: 215, y: 58, color: '#A3FF33', r: 4, delay: '0.6s' },
  { id: 'n3', x: 375, y: 78, color: '#FF9900', r: 4.5, delay: '1.1s' },
  { id: 'n4', x: 350, y: 215, color: '#A3FF33', r: 4.5, delay: '0.4s' },
  { id: 'n5', x: 185, y: 230, color: '#FF9900', r: 4, delay: '1.4s' },
  { id: 'n6', x: 430, y: 155, color: '#FF9900', r: 4.5, delay: '0.9s' },
  { id: 'n7', x: 75, y: 185, color: '#A3FF33', r: 3.5, delay: '1.8s' },
  { id: 'n8', x: 270, y: 255, color: '#A3FF33', r: 3.5, delay: '0.3s' },
];

const GRAPH_EDGES: Array<[string, string, 'lime' | 'amber' | 'mixed']> = [
  ['n1', 'n2', 'lime'],
  ['n2', 'n3', 'mixed'],
  ['n3', 'n6', 'amber'],
  ['n6', 'n4', 'mixed'],
  ['n4', 'n8', 'lime'],
  ['n8', 'n5', 'mixed'],
  ['n5', 'n7', 'mixed'],
  ['n7', 'n1', 'lime'],
  ['n1', 'n5', 'mixed'],
  ['n2', 'n4', 'lime'],
  ['n3', 'n4', 'mixed'],
  ['n2', 'n6', 'mixed'],
];

export const AgenticConstellation: React.FC = () => {
  const [hoveredBadge, setHoveredBadge] = useState<string | null>(null);

  const nodeMap = Object.fromEntries(GRAPH_NODES.map((n) => [n.id, n]));
  const activeNodeId = BADGES.find((b) => b.id === hoveredBadge)?.connectedNodeId || null;

  return (
    <div className="relative w-full max-w-[540px] h-[290px] mx-auto select-none mt-4">
      {/* Geometric SVG Web & Pulsing Nodes */}
      <svg
        viewBox="0 0 520 290"
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="constellationGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(163, 255, 51, 0.14)" />
            <stop offset="65%" stopColor="rgba(163, 255, 51, 0.03)" />
            <stop offset="100%" stopColor="rgba(11, 12, 14, 0)" />
          </radialGradient>
          <filter id="nodeSoftGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle ambient radial glow inside the constellation */}
        <ellipse cx="260" cy="148" rx="190" ry="110" fill="url(#constellationGlow)" />

        {/* Subtle outer faint mesh lines */}
        <g stroke="rgba(163, 255, 51, 0.08)" strokeWidth="1">
          <line x1="35" y1="90" x2="120" y2="120" />
          <line x1="215" y1="58" x2="275" y2="20" />
          <line x1="375" y1="78" x2="465" y2="55" />
          <line x1="430" y1="155" x2="495" y2="190" />
          <line x1="185" y1="230" x2="135" y2="275" />
          <line x1="350" y1="215" x2="415" y2="268" />
        </g>

        {/* Primary Interconnected Edges */}
        {GRAPH_EDGES.map(([srcId, tgtId, tone], idx) => {
          const src = nodeMap[srcId];
          const tgt = nodeMap[tgtId];
          const isHighlighted =
            activeNodeId && (srcId === activeNodeId || tgtId === activeNodeId);

          const baseStroke =
            tone === 'amber'
              ? 'rgba(255, 153, 0, 0.36)'
              : tone === 'mixed'
              ? 'rgba(189, 204, 65, 0.28)'
              : 'rgba(163, 255, 51, 0.36)';

          const activeStroke =
            tone === 'amber' ? 'rgba(255, 153, 0, 0.85)' : 'rgba(163, 255, 51, 0.85)';

          return (
            <g key={`${srcId}-${tgtId}-${idx}`}>
              <line
                x1={src.x}
                y1={src.y}
                x2={tgt.x}
                y2={tgt.y}
                stroke={isHighlighted ? activeStroke : baseStroke}
                strokeWidth={isHighlighted ? 1.8 : 1.1}
                className="transition-all duration-300"
              />
              <line
                x1={src.x}
                y1={src.y}
                x2={tgt.x}
                y2={tgt.y}
                stroke={tone === 'amber' ? '#FF9900' : '#A3FF33'}
                strokeOpacity={isHighlighted ? 0.7 : 0.22}
                strokeWidth={1.1}
                className="animate-edge-flow"
              />
            </g>
          );
        })}

        {/* Glowing Nodes */}
        {GRAPH_NODES.map((node) => {
          const isHighlighted = activeNodeId === node.id;
          return (
            <g key={node.id} filter="url(#nodeSoftGlow)">
              <circle
                cx={node.x}
                cy={node.y}
                r={isHighlighted ? node.r * 2.1 : node.r * 1.7}
                fill={node.color}
                fillOpacity={isHighlighted ? 0.28 : 0.16}
                className="animate-constellation-node"
                style={{ animationDelay: node.delay }}
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={isHighlighted ? node.r + 1.2 : node.r}
                fill={node.color}
                className="transition-all duration-300"
              />
            </g>
          );
        })}
      </svg>

      {/* Center Web Title */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-8">
        <div className="text-center max-w-[230px]">
          <p className="text-[13.5px] sm:text-sm font-medium leading-snug text-zinc-200 tracking-tight drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
            RepoPilot:
            <br />
            Agentic Code Review
            <br />
            &amp; Intelligence
          </p>
        </div>
      </div>

      {/* Four Floating Dark Pill Badges */}
      {BADGES.map((badge) => {
        const Icon = badge.icon;
        const isLime = badge.accent === 'lime';
        const isHovered = hoveredBadge === badge.id;

        return (
          <div
            key={badge.id}
            onMouseEnter={() => setHoveredBadge(badge.id)}
            onMouseLeave={() => setHoveredBadge(null)}
            className={`absolute ${badge.positionClass} inline-flex items-center gap-2 px-3 py-1.5 rounded-[8px] bg-[#16181D]/95 backdrop-blur-sm border transition-all duration-200 cursor-default shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${
              isHovered
                ? isLime
                  ? 'border-[#A3FF33]/70 -translate-y-0.5 shadow-[0_0_20px_rgba(163,255,51,0.18)]'
                  : 'border-[#FF9900]/70 -translate-y-0.5 shadow-[0_0_20px_rgba(255,153,0,0.18)]'
                : 'border-[#2A2D34]'
            }`}
          >
            <Icon
              className={`w-3.5 h-3.5 shrink-0 ${
                isLime ? 'text-[#A3FF33]' : 'text-[#FF9900]'
              }`}
            />
            <span className="text-[11.5px] font-medium text-zinc-100 whitespace-nowrap">
              {badge.label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
