import React from 'react';
import { GAME_IMAGES } from '../../assets/itemIcons';
import type {
  InteractableType,
  InventoryItemId,
  PotionColor,
  PotionEffectType,
} from '../../types/game';

export const DEFAULT_SLOT_INDICES = [0, 1, 2, 3, 4];

export const GRABBABLE_INTERACTABLE_TYPES: ReadonlySet<InteractableType> = new Set([
  'crowbar',
  'master_key',
  'basement_key',
  'safe_key',
  'diesel',
  'gen_battery',
  'weapon',
  'wire_cutters',
  'bolt_cutters',
  'hammer',
  'screwdriver',
  'upgrade',
  'hospital_map',
]);

export const ITEM_IMAGE_MAP: Partial<Record<InventoryItemId, { src: string; alt: string }>> = {
  weapon: { src: GAME_IMAGES.fireAxe, alt: 'Пожарный топор' },
  crowbar: { src: GAME_IMAGES.crowbar, alt: 'Лом' },
  master_key: { src: GAME_IMAGES.masterKey, alt: 'Мастер-ключ' },
  flashlight_mod: { src: GAME_IMAGES.flashlightMk2, alt: 'Оптика МК-II' },
};

export function renderCustomItemSvg(id: InventoryItemId, cls: string) {
  if (id === 'diesel') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <defs>
          <linearGradient id="dieselCan" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="65%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
        </defs>
        <path
          d="M14 10h12l8 8v21a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V14a4 4 0 0 1 4-4Z"
          fill="url(#dieselCan)"
          stroke="#fca5a5"
          strokeWidth="1.6"
        />
        <rect x="16" y="13" width="8" height="4" rx="1.5" fill="#18181b" stroke="#f87171" strokeWidth="1" />
        <path d="M29 10l4-4 3 3-4 4Z" fill="#facc15" stroke="#fde047" strokeWidth="1" />
        <rect x="13" y="21" width="18" height="16" rx="2" fill="#991b1b" opacity="0.65" />
        <path d="M15 23l14 12M29 23L15 35" stroke="#fca5a5" strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
        <rect x="14" y="26" width="16" height="6" rx="1" fill="#eab308" />
        <text x="22" y="31" textAnchor="middle" fontSize="5.5" fontWeight="bold" fill="#18181b">
          D
        </text>
      </svg>
    );
  }
  if (id === 'gen_battery') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <defs>
          <linearGradient id="batBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="100%" stopColor="#18181b" />
          </linearGradient>
        </defs>
        <rect x="11" y="9" width="7" height="5" rx="1" fill="#ef4444" stroke="#fca5a5" strokeWidth="1.2" />
        <rect x="30" y="9" width="7" height="5" rx="1" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.2" />
        <rect x="7" y="14" width="34" height="25" rx="3" fill="url(#batBody)" stroke="#fbbf24" strokeWidth="1.6" />
        <rect x="9.5" y="16.5" width="29" height="5" rx="1" fill="#f59e0b" opacity="0.88" />
        <path
          d="M26 22l-6 8h5l-2 7 7-9h-5l1-6Z"
          fill="#fde047"
          stroke="#fef08a"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <text x="14.5" y="20.4" textAnchor="middle" fontSize="5" fontWeight="bold" fill="#18181b">+</text>
        <text x="33.5" y="20.4" textAnchor="middle" fontSize="5" fontWeight="bold" fill="#18181b">-</text>
      </svg>
    );
  }
  if (id === 'broken_axe') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path d="M12 37l12-12 3 3-11 12-4-3Z" fill="#78350f" stroke="#d97706" strokeWidth="1.2" />
        <path d="M22 25l6-5 10 8-5 7-11-10Z" fill="#991b1b" stroke="#f87171" strokeWidth="1.4" />
        <path d="M32 23l6 5-3 6-4-3 1-8Z" fill="#d4d4d8" />
        <path d="M23 23l5 7-4 2" stroke="#fef08a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'basement_key') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <circle cx="15" cy="24" r="8" fill="none" stroke="#e4e4e7" strokeWidth="3.2" />
        <circle cx="15" cy="24" r="3" fill="#27272a" stroke="#a1a1aa" strokeWidth="1.2" />
        <path d="M23 24h17v4h-3v5h-4v-5h-3v4h-3v-4h-4Z" fill="#d4d4d8" stroke="#f4f4f5" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'safe_key') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <circle cx="15" cy="24" r="8" fill="none" stroke="#fbbf24" strokeWidth="3.2" />
        <circle cx="15" cy="24" r="3" fill="#451a03" stroke="#fde68a" strokeWidth="1.2" />
        <path d="M23 24h17v4h-3v6h-4v-6h-3v4h-3v-4h-4Z" fill="#f59e0b" stroke="#fef08a" strokeWidth="1" />
      </svg>
    );
  }
  if (id === 'hospital_map') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path
          d="M7 11l11-3 12 4 11-3v28l-11 3-12-4-11 3V11Z"
          fill="#d9c69e"
          stroke="#fde68a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M18 8v28M30 12v28" stroke="#92400e" strokeWidth="1.2" opacity="0.55" />
        <path d="M11 18h14M13 24h19M22 30h15" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M15 28l9-8 8 4" fill="none" stroke="#b91c1c" strokeWidth="2" strokeDasharray="3 2" />
        <circle cx="32" cy="24" r="3.2" fill="#ef4444" stroke="#fef08a" strokeWidth="1.1" />
      </svg>
    );
  }
  if (id === 'wire_cutters') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path d="M13 39L21 23M35 39L27 23" stroke="#ef4444" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M14 37L20 25M34 37L28 25" stroke="#fde047" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="24" cy="22" r="3.5" fill="#71717a" stroke="#e4e4e7" strokeWidth="1.2" />
        <path d="M21 20L17 9l6 4 1 6M27 20l4-11-6 4-1 6" fill="#d4d4d8" stroke="#f4f4f5" strokeWidth="1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'bolt_cutters') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path d="M11 40L21 21M37 40L27 21" stroke="#f59e0b" strokeWidth="4.8" strokeLinecap="round" />
        <path d="M13 36L19 24M35 36L29 24" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="19" y="16" width="10" height="6" rx="2" fill="#52525b" stroke="#e4e4e7" strokeWidth="1.1" />
        <path d="M20 16l-2-8 6 2v6M28 16l2-8-6 2v6" fill="#e4e4e7" stroke="#fafafa" strokeWidth="1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'hammer') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path d="M12 38L27 21" stroke="#b45309" strokeWidth="4.6" strokeLinecap="round" />
        <path d="M12 38L27 21" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" opacity="0.55" />
        <path d="M19 14l14-4 4 6-6 3-5-2-4 4-5-3Z" fill="#d4d4d8" stroke="#f4f4f5" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'screwdriver') {
    return (
      <svg viewBox="0 0 48 48" className={cls} aria-hidden="true">
        <path d="M25 23L38 10" stroke="#e4e4e7" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M36 12l4-4 1 1-4 4Z" fill="#fde047" />
        <path d="M11 37l12-12 3 3-12 12-4-1Z" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M13 33l8-8" stroke="#18181b" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }
  return null;
}

export function renderSlotIcon(id: InventoryItemId, isMobilePreset: boolean) {
  const imgMeta = ITEM_IMAGE_MAP[id];
  if (imgMeta) {
    return (
      <img
        src={imgMeta.src}
        alt={imgMeta.alt}
        referrerPolicy="no-referrer"
        className={`${
          isMobilePreset ? 'h-7 w-7 sm:h-9 sm:w-9' : 'h-8 w-8 xl:h-10 xl:w-10'
        } rounded object-cover`}
      />
    );
  }
  const svgCls = isMobilePreset ? 'h-6 w-6 sm:h-8 sm:w-8' : 'h-7 w-7 xl:h-9 xl:w-9';
  return renderCustomItemSvg(id, svgCls);
}

export function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function renderPotionHudIcon(
  effect: PotionEffectType,
  primerColor: PotionColor | null,
  cls: string,
) {
  if (effect === 'invisibility_nv') {
    return (
      <svg viewBox="0 0 36 36" className={cls} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#042f2e" stroke="#34d399" strokeWidth="1.6" />
        <path
          d="M6 18c3.6-5.6 8-8.2 12-8.2s8.4 2.6 12 8.2c-3.6 5.6-8 8.2-12 8.2S9.6 23.6 6 18Z"
          fill="#065f46"
          stroke="#6ee7b7"
          strokeWidth="1.5"
        />
        <circle cx="18" cy="18" r="4.6" fill="#22d3ee" />
        <circle cx="18" cy="18" r="2.1" fill="#042f2e" />
        <circle cx="19.6" cy="16.4" r="1.1" fill="#ecfeff" />
      </svg>
    );
  }
  if (effect === 'speed') {
    return (
      <svg viewBox="0 0 36 36" className={cls} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#082f49" stroke="#38bdf8" strokeWidth="1.6" />
        <path
          d="M20.5 6.5 11 19h6.4l-2 10.5L26 16.2h-6.4l.9-9.7Z"
          fill="#38bdf8"
          stroke="#e0f2fe"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (effect === 'dizziness') {
    return (
      <svg viewBox="0 0 36 36" className={cls} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#271406" stroke="#f59e0b" strokeWidth="1.6" />
        <path
          d="M18 18c0-2 2-3 3.6-2.2 2.4 1.2 2.6 4.7.6 6.4-2.8 2.3-7.1 1.4-8.8-1.7-2.2-4-.3-9 3.9-10.7 5.2-2.1 11 .8 12.4 6.2"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="1.8" fill="#fef3c7" />
      </svg>
    );
  }
  if (effect === 'disorientation') {
    return (
      <svg viewBox="0 0 36 36" className={cls} aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#1e0b2e" stroke="#c084fc" strokeWidth="1.6" />
        <path
          d="M18 7.5v5.5M18 23v5.5M7.5 18H13M23 18h5.5M11 11l3.6 3.6M21.4 21.4 25 25M25 11l-3.6 3.6M14.6 21.4 11 25"
          stroke="#e879f9"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="4" fill="#581c87" stroke="#f0abfc" strokeWidth="1.4" />
      </svg>
    );
  }
  const isBluePrimer = primerColor === 'blue';
  return (
    <svg viewBox="0 0 36 36" className={cls} aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r="15"
        fill={isBluePrimer ? '#0a1f3d' : '#121318'}
        stroke={isBluePrimer ? '#60a5fa' : '#a1a1aa'}
        strokeWidth="1.6"
      />
      <rect x="15" y="7" width="6" height="4" rx="1" fill="#d4d4d8" />
      <path
        d="M15.5 11v4.2l-5.6 9.1A3.4 3.4 0 0 0 12.8 29h10.4a3.4 3.4 0 0 0 2.9-4.7l-5.6-9.1V11Z"
        fill={isBluePrimer ? '#1d4ed8' : '#18181b'}
        stroke={isBluePrimer ? '#93c5fd' : '#e4e4e7'}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 22.8h12.8l1.2 2.1a1.7 1.7 0 0 1-1.5 2.5H11.9a1.7 1.7 0 0 1-1.5-2.5Z"
        fill={isBluePrimer ? '#38bdf8' : '#3f3f46'}
      />
    </svg>
  );
}

export function KeyCap({
  label,
  active = false,
  tone = 'neutral',
  size = 'sm',
}: {
  label: string;
  active?: boolean;
  tone?: 'neutral' | 'emerald' | 'amber' | 'crimson' | 'sky' | 'rose';
  size?: 'xs' | 'sm' | 'key';
}) {
  const sizeCls =
    size === 'key'
      ? 'h-8 w-8 text-xs font-bold'
      : size === 'xs'
        ? 'px-1.5 py-0.5 text-[10px] font-semibold'
        : 'px-2 py-0.5 text-[11px] font-semibold';

  const toneCls = active
    ? tone === 'crimson'
      ? 'border-red-400 bg-red-600 text-white shadow-[0_0_12px_rgba(239,68,68,0.5)]'
      : tone === 'amber'
        ? 'border-amber-300 bg-amber-500/90 text-zinc-950 shadow-[0_0_10px_rgba(251,191,36,0.45)]'
        : tone === 'sky'
          ? 'border-sky-300 bg-sky-500/85 text-zinc-950 shadow-[0_0_10px_rgba(56,189,248,0.4)]'
          : tone === 'rose'
            ? 'border-rose-300 bg-rose-600 text-white shadow-[0_0_10px_rgba(244,63,94,0.45)]'
            : 'border-emerald-300 bg-emerald-500/90 text-zinc-950 shadow-[0_0_10px_rgba(52,211,153,0.45)]'
    : 'border-white/20 bg-zinc-900/90 text-zinc-300';

  return (
    <span
      className={`font-mono-tech inline-flex items-center justify-center rounded-md border transition-all duration-100 whitespace-nowrap shrink-0 ${sizeCls} ${toneCls}`}
    >
      {label}
    </span>
  );
}
