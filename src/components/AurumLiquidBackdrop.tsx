import styles from "@/app/rider-onboarding/onboarding.module.css";

/**
 * Pure Matte Black (#050609) backdrop with razor-fine liquid water caustic hairlines
 * so transparent Water Liquid Glass cards refract crisp silver, cobalt & gold highlights
 * without muddy background haze.
 */
export function AurumLiquidBackdrop() {
  return (
    <div aria-hidden="true" className={styles.fluidStage}>
      <div className={styles.liquidSilkLayer}>
        <svg
          viewBox="0 0 1600 1000"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full"
        >
          <defs>
            <radialGradient id="aurum-pure-matte" cx="50%" cy="32%" r="76%">
              <stop offset="0%" stopColor="#0D1017" />
              <stop offset="52%" stopColor="#07080C" />
              <stop offset="100%" stopColor="#030406" />
            </radialGradient>

            <linearGradient id="aurum-caustic-silver" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="35%" stopColor="#E2E8F0" stopOpacity="0.16" />
              <stop offset="70%" stopColor="#60A5FA" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>

            <linearGradient id="aurum-caustic-gold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FCAA30" stopOpacity="0" />
              <stop offset="45%" stopColor="#FCAA30" stopOpacity="0.18" />
              <stop offset="75%" stopColor="#FDE68A" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#FCAA30" stopOpacity="0" />
            </linearGradient>

            <filter id="aurum-caustic-glow" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          <rect width="1600" height="1000" fill="url(#aurum-pure-matte)" />

          {/* Clean thin liquid water caustic waves under the Matte Black stage */}
          <path
            d="M-80,260 C280,150 560,370 920,210 C1220,75 1440,260 1690,150"
            fill="none"
            stroke="url(#aurum-caustic-silver)"
            strokeWidth="3"
            filter="url(#aurum-caustic-glow)"
          />
          <path
            d="M-60,290 C300,190 590,395 950,240 C1250,110 1460,295 1690,190"
            fill="none"
            stroke="url(#aurum-caustic-silver)"
            strokeWidth="1.2"
          />

          <path
            d="M-80,680 C300,560 610,770 960,590 C1250,440 1460,610 1690,500"
            fill="none"
            stroke="url(#aurum-caustic-gold)"
            strokeWidth="4"
            filter="url(#aurum-caustic-glow)"
          />
          <path
            d="M-60,710 C320,595 630,795 980,620 C1270,475 1470,635 1690,530"
            fill="none"
            stroke="url(#aurum-caustic-gold)"
            strokeWidth="1.2"
          />
        </svg>
      </div>

      <div className={styles.liquidOrbOne} />
      <div className={styles.liquidOrbTwo} />
      <div className={styles.meshBackdrop} />
    </div>
  );
}
