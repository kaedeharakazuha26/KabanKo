interface AmbientGlassBackdropProps {
  variant?: 'customer' | 'admin';
}

/**
 * Fixed vivid ambient shapes sitting behind the frosted-glass shell so
 * sidebars, cards, topbars, and docks visibly refract real color — inspired
 * by the Glass Sidebar UI reference video.
 */
export function AmbientGlassBackdrop({ variant = 'customer' }: AmbientGlassBackdropProps) {
  const isAdmin = variant === 'admin';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Top-left glow right behind the floating glass sidebar */}
      <div
        className={`animate-hero-glow absolute -top-24 -left-24 h-[28rem] w-[28rem] rounded-full blur-[90px] ${
          isAdmin
            ? 'bg-[#2ec7a0]/45 dark:bg-[#2ec7a0]/35'
            : 'bg-[#65c884]/50 dark:bg-[#2ec7a0]/35'
        }`}
      />

      {/* Electric-lime signature shard behind the sidebar edge (visible through frosted rail) */}
      <div
        className={`absolute top-[22%] left-[4%] h-72 w-52 -rotate-12 rounded-[3rem] blur-[54px] md:left-[7%] md:h-96 md:w-64 ${
          isAdmin
            ? 'bg-[#c9f74f]/40 dark:bg-[#c9f74f]/28'
            : 'bg-[#c9f74f]/55 dark:bg-[#d9f970]/34'
        }`}
      />

      {/* Top-right accent bloom */}
      <div
        className={`absolute -top-16 right-[6%] h-[26rem] w-[26rem] rounded-full blur-[96px] ${
          isAdmin
            ? 'bg-[#ff8166]/42 dark:bg-[#ff8166]/32'
            : 'bg-[#d9f970]/42 dark:bg-[#72cc8a]/28'
        }`}
      />

      {/* Mid-right glowing emerald/teal pill refracting behind main cards */}
      <div
        className={`animate-hero-glow absolute top-[44%] -right-24 h-[26rem] w-[30rem] rounded-full blur-[96px] ${
          isAdmin
            ? 'bg-[#2ec7a0]/38 dark:bg-[#2ec7a0]/26'
            : 'bg-[#38cba0]/42 dark:bg-[#38cba0]/28'
        }`}
        style={{ animationDelay: '-3.5s' }}
      />

      {/* Subtle warm sunlit gold bloom bottom-left (anchors mobile dock glass) */}
      <div
        className={`absolute -bottom-24 left-[18%] h-[24rem] w-[28rem] rounded-full blur-[92px] ${
          isAdmin
            ? 'bg-[#f1dc59]/30 dark:bg-[#f1dc59]/18'
            : 'bg-[#f1dc59]/38 dark:bg-[#427a4e]/32'
        }`}
      />

      {/* Subtle bottom-right coral/emerald balance glow */}
      <div
        className={`absolute right-[18%] -bottom-28 h-[22rem] w-[26rem] rounded-full blur-[90px] ${
          isAdmin
            ? 'bg-[#ff8166]/30 dark:bg-[#ff8166]/20'
            : 'bg-[#72cc8a]/40 dark:bg-[#1f6b36]/36'
        }`}
      />

      {/* Subtle glossy diagonal light beam for depth */}
      <div
        className="absolute inset-0 opacity-50 dark:opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.45) 0%, transparent 32%), radial-gradient(circle at 78% 76%, rgba(255,255,255,0.28) 0%, transparent 36%)',
        }}
      />
    </div>
  );
}
