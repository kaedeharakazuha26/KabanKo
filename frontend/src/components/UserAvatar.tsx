import type { ReactNode } from 'react';

export interface AvatarOption {
  id: string;
  label: string;
  bgFrom: string;
  bgTo: string;
  skin: string;
  accent: string;
  hair: string;
  accessory:
    | 'sprout'
    | 'shades'
    | 'cap'
    | 'bow'
    | 'headphones'
    | 'beanie'
    | 'flower'
    | 'crown'
    | 'glasses'
    | 'scarf'
    | 'stars'
    | 'visor';
}

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  { id: 'sprout', label: 'Sprout', bgFrom: '#d1fae5', bgTo: '#6ee7b7', skin: '#fde6c9', accent: '#059669', hair: '#3b2f2f', accessory: 'sprout' },
  { id: 'sunbeam', label: 'Sunbeam', bgFrom: '#fef3c7', bgTo: '#fcd34d', skin: '#f5cfa0', accent: '#d97706', hair: '#4a3520', accessory: 'shades' },
  { id: 'ocean', label: 'Ocean', bgFrom: '#cffafe', bgTo: '#67e8f9', skin: '#f6d2b0', accent: '#0284c7', hair: '#1e293b', accessory: 'cap' },
  { id: 'peach', label: 'Peach', bgFrom: '#ffedd5', bgTo: '#fdba74', skin: '#fde2c8', accent: '#ea580c', hair: '#5c3317', accessory: 'bow' },
  { id: 'berry', label: 'Berry', bgFrom: '#fce7f3', bgTo: '#f9a8d4', skin: '#f8d7be', accent: '#db2777', hair: '#3f2230', accessory: 'headphones' },
  { id: 'indigo', label: 'Indigo', bgFrom: '#e0e7ff', bgTo: '#a5b4fc', skin: '#e8b992', accent: '#4f46e5', hair: '#1e1b4b', accessory: 'beanie' },
  { id: 'coral', label: 'Coral', bgFrom: '#ffe4e6', bgTo: '#fda4af', skin: '#f7d5ba', accent: '#e11d48', hair: '#4c261d', accessory: 'flower' },
  { id: 'honey', label: 'Honey', bgFrom: '#fef9c3', bgTo: '#fde047', skin: '#d9a477', accent: '#b45309', hair: '#2c1b0e', accessory: 'crown' },
  { id: 'mint', label: 'Mint', bgFrom: '#ccfbf1', bgTo: '#5eead4', skin: '#f4ceb0', accent: '#0f766e', hair: '#263834', accessory: 'glasses' },
  { id: 'sky', label: 'Sky', bgFrom: '#e0f2fe', bgTo: '#7dd3fc', skin: '#fde6cf', accent: '#0369a1', hair: '#374151', accessory: 'scarf' },
  { id: 'plum', label: 'Plum', bgFrom: '#f3e8ff', bgTo: '#d8b4fe', skin: '#c9936b', accent: '#7e22ce', hair: '#231630', accessory: 'stars' },
  { id: 'citrus', label: 'Citrus', bgFrom: '#ecfccb', bgTo: '#bef264', skin: '#f2c79d', accent: '#4d7c0f', hair: '#3d2c1e', accessory: 'visor' },
] as const;

const AVATAR_MAP = new Map<string, AvatarOption>(AVATAR_OPTIONS.map((item) => [item.id, item]));

export function getAvatarOption(avatarId?: string | null): AvatarOption {
  if (avatarId && AVATAR_MAP.has(avatarId)) {
    return AVATAR_MAP.get(avatarId)!;
  }
  return AVATAR_OPTIONS[0];
}

function renderAccessory(opt: AvatarOption): ReactNode {
  switch (opt.accessory) {
    case 'sprout':
      return (
        <g>
          <path d="M32 18C32 12 31 10 32 8" stroke={opt.accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 12C27 7 22 9 23 13C26 14 30 14 32 12Z" fill="#10b981" stroke="#065f46" strokeWidth="1.2" />
          <path d="M32 11C37 6 42 8 41 12C38 13 34 13 32 11Z" fill="#34d399" stroke="#065f46" strokeWidth="1.2" />
        </g>
      );
    case 'shades':
      return (
        <g>
          <rect x="19" y="29" width="11" height="7" rx="3" fill="#0f172a" />
          <rect x="34" y="29" width="11" height="7" rx="3" fill="#0f172a" />
          <line x1="30" y1="32" x2="34" y2="32" stroke="#0f172a" strokeWidth="2" />
          <line x1="21" y1="31" x2="25" y2="31" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="36" y1="31" x2="40" y2="31" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M16 25C16 14 48 14 48 25Z" fill={opt.accent} />
          <path d="M15 24H52C52 27 46 27 41 26H15Z" fill="#0369a1" />
        </g>
      );
    case 'bow':
      return (
        <g>
          <path d="M40 16L48 12L46 20Z" fill={opt.accent} />
          <path d="M40 16L33 12L35 20Z" fill="#f97316" />
          <circle cx="40" cy="16" r="2.6" fill="#ffedd5" />
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M16 32C16 16 48 16 48 32" fill="none" stroke={opt.accent} strokeWidth="4" strokeLinecap="round" />
          <rect x="12" y="29" width="7" height="12" rx="3.5" fill={opt.accent} />
          <rect x="45" y="29" width="7" height="12" rx="3.5" fill={opt.accent} />
        </g>
      );
    case 'beanie':
      return (
        <g>
          <path d="M16 25C16 12 48 12 48 25Z" fill={opt.accent} />
          <rect x="15" y="22" width="34" height="5.5" rx="2.75" fill="#3730a3" />
          <circle cx="32" cy="11" r="3.5" fill="#c7d2fe" />
        </g>
      );
    case 'flower':
      return (
        <g transform="translate(42 18)">
          <circle cx="0" cy="-4.5" r="3.2" fill="#fda4af" />
          <circle cx="4.3" cy="-1.2" r="3.2" fill="#fb7185" />
          <circle cx="2.7" cy="3.8" r="3.2" fill="#fda4af" />
          <circle cx="-2.7" cy="3.8" r="3.2" fill="#fb7185" />
          <circle cx="-4.3" cy="-1.2" r="3.2" fill="#fda4af" />
          <circle cx="0" cy="0" r="2.5" fill="#fef08a" />
        </g>
      );
    case 'crown':
      return (
        <path
          d="M21 18L23 9L28 14L32 8L36 14L41 9L43 18Z"
          fill="#f59e0b"
          stroke="#92400e"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      );
    case 'glasses':
      return (
        <g>
          <circle cx="25" cy="32.5" r="5" fill="none" stroke={opt.accent} strokeWidth="2.2" />
          <circle cx="39" cy="32.5" r="5" fill="none" stroke={opt.accent} strokeWidth="2.2" />
          <line x1="30" y1="32.5" x2="34" y2="32.5" stroke={opt.accent} strokeWidth="2.2" />
        </g>
      );
    case 'scarf':
      return (
        <g>
          <rect x="20" y="45" width="24" height="7" rx="3.5" fill={opt.accent} />
          <rect x="35" y="49" width="6" height="10" rx="3" fill="#0284c7" />
        </g>
      );
    case 'stars':
      return (
        <g fill="#facc15">
          <circle cx="21" cy="18" r="2.4" />
          <circle cx="44" cy="17" r="2" />
          <circle cx="48" cy="24" r="1.5" />
        </g>
      );
    case 'visor':
      return (
        <g>
          <path d="M16 24H48V28C48 29 44 30 32 30C20 30 16 29 16 28Z" fill={opt.accent} />
          <path d="M18 23C18 19 46 19 46 23Z" fill="#84cc16" />
        </g>
      );
  }
}

interface UserAvatarProps {
  avatarId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  alt?: string;
}

const SIZE_MAP = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
  xl: 'h-16 w-16',
} as const;

export function UserAvatar({ avatarId, size = 'sm', className = '', alt }: UserAvatarProps) {
  const opt = getAvatarOption(avatarId);
  const gradId = `kbk-av-${opt.id}`;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 ring-white shadow-sm ${SIZE_MAP[size]} ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-full w-full"
        role="img"
        aria-label={alt ?? `${opt.label} profile avatar`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={opt.bgFrom} />
            <stop offset="100%" stopColor={opt.bgTo} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        {/* Shoulders */}
        <path d="M12 64C12 51 21 46 32 46C43 46 52 51 52 64Z" fill={opt.accent} />
        {/* Hair Back */}
        <circle cx="32" cy="30" r="17" fill={opt.hair} />
        {/* Face */}
        <circle cx="32" cy="32" r="14.5" fill={opt.skin} />
        {/* Hair Fringe */}
        <path
          d="M17.5 29C18 19 26 16 32 16C39 16 46 19.5 46.5 28C43 24 37 22 32 23.5C27 25 22 24 17.5 29Z"
          fill={opt.hair}
        />
        {/* Cheeks */}
        <ellipse cx="23.5" cy="36.5" rx="3" ry="1.8" fill="#fb7185" opacity="0.32" />
        <ellipse cx="40.5" cy="36.5" rx="3" ry="1.8" fill="#fb7185" opacity="0.32" />
        {/* Eyes (hidden when wearing opaque shades) */}
        {opt.accessory !== 'shades' ? (
          <>
            <circle cx="26" cy="32.5" r="2.2" fill="#1e293b" />
            <circle cx="38" cy="32.5" r="2.2" fill="#1e293b" />
            <circle cx="26.7" cy="31.7" r="0.8" fill="#ffffff" />
            <circle cx="38.7" cy="31.7" r="0.8" fill="#ffffff" />
          </>
        ) : null}
        {/* Smile */}
        <path
          d="M28 38.5C29.5 40.6 34.5 40.6 36 38.5"
          fill="none"
          stroke="#7c2d12"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {renderAccessory(opt)}
      </svg>
    </span>
  );
}
