export type WaveVariant =
  | 'blue'
  | 'amber'
  | 'green'
  | 'red'
  | 'purple'
  | 'cyan'
  | 'earth' // dual blue + yellow mounds like Google Earth
  | 'calendar' // layered green wave ribbons

interface DecorativeWaveProps {
  variant?: WaveVariant
  className?: string
  opacity?: number
}

export function DecorativeWave({
  variant = 'blue',
  className = 'w-24 h-20 sm:w-28 sm:h-22',
}: DecorativeWaveProps) {
  switch (variant) {
    case 'calendar':
    case 'green':
      // Layered emerald / green ribbon waves with ripple line
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M10 90C30 64 56 56 80 67C99 76 110 62 120 50V90H10Z" fill="#A7F3D0" fillOpacity="0.55" />
            <path d="M30 90C48 59 76 50 99 63C109 69 115 64 120 58V90H30Z" fill="#34D399" fillOpacity="0.8" />
            <path d="M58 90C72 73 90 67 106 74C112 77 117 75 120 71V90H58Z" fill="#059669" />
            <path d="M0 90C22 54 54 40 85 52C102 60 112 50 120 37" stroke="#10B981" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
          </svg>
        </div>
      )

    case 'earth':
      // Dual-tone blue + yellow organic wave mounds (inspired by Google Earth card)
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            {/* Blue mound */}
            <path d="M0 90C15 60 45 55 65 72C75 80 85 88 95 90H0Z" fill="#2563EB" fillOpacity="0.85" />
            {/* Yellow accent wave */}
            <path d="M45 90C60 62 88 58 110 70C116 73 119 78 120 84V90H45Z" fill="#F59E0B" fillOpacity="0.9" />
            <path d="M70 90C82 72 98 68 112 76C116 78 119 82 120 86V90H70Z" fill="#FBBF24" />
            <path d="M5 90C25 50 60 48 85 64" stroke="#60A5FA" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.6" />
          </svg>
        </div>
      )

    case 'red':
      // Rose & crimson organic floral wave (inspired by Youtube card)
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M12 90C28 66 54 58 78 68C96 76 110 64 120 52V90H12Z" fill="#FECDD3" fillOpacity="0.55" />
            <path d="M32 90C48 62 74 54 98 66C108 71 114 66 120 60V90H32Z" fill="#F87171" fillOpacity="0.8" />
            <path d="M58 90C72 74 90 68 106 75C112 78 117 76 120 72V90H58Z" fill="#DC2626" />
            <path d="M0 90C22 56 55 44 85 55C102 62 112 52 120 40" stroke="#EF4444" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
          </svg>
        </div>
      )

    case 'purple':
      // Violet & indigo fluid curves
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M10 90C28 65 55 58 78 68C98 76 110 62 120 50V90H10Z" fill="#DDD6FE" fillOpacity="0.55" />
            <path d="M30 90C48 60 76 52 98 64C108 70 114 65 120 58V90H30Z" fill="#A78BFA" fillOpacity="0.8" />
            <path d="M58 90C72 74 90 68 106 75C112 78 117 76 120 72V90H58Z" fill="#7C3AED" />
            <path d="M0 90C22 55 55 42 85 54C102 61 112 52 120 38" stroke="#8B5CF6" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
          </svg>
        </div>
      )

    case 'cyan':
      // Cyan & teal ripple arcs (inspired by Google Ads card)
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M15 90C32 68 58 60 80 70C98 78 110 65 120 55V90H15Z" fill="#CFFAFE" fillOpacity="0.55" />
            <path d="M35 90C50 64 78 55 100 66C110 71 115 67 120 62V90H35Z" fill="#38BDF8" fillOpacity="0.75" />
            <path d="M60 90C74 76 92 70 108 76C113 79 117 77 120 74V90H60Z" fill="#0284C7" />
            {/* Concentric ripple arcs */}
            <path d="M5 90C25 58 60 48 90 60C105 66 114 58 120 46" stroke="#06B6D4" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
            <path d="M25 90C40 70 68 62 90 72" stroke="#0EA5E9" strokeWidth="1" strokeDasharray="2 2" strokeOpacity="0.5" />
          </svg>
        </div>
      )

    case 'amber':
      // Warm amber & golden waves (inspired by Gallery Go card)
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M10 90C28 62 55 55 78 66C98 75 110 60 120 48V90H10Z" fill="#FDE68A" fillOpacity="0.5" />
            <path d="M28 90C46 58 75 48 98 62C108 67 114 62 120 56V90H28Z" fill="#FBBF24" fillOpacity="0.8" />
            <path d="M55 90C70 72 88 66 105 73C112 76 116 74 120 70V90H55Z" fill="#D97706" />
            <path d="M0 90C20 52 52 38 82 50C100 58 110 48 120 35" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
          </svg>
        </div>
      )

    case 'blue':
    default:
      // Royal blue ocean waves
      return (
        <div className={`pointer-events-none select-none overflow-hidden ${className}`}>
          <svg viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
            <path d="M10 90C30 65 55 58 78 68C98 76 110 62 120 50V90H10Z" fill="#93C5FD" fillOpacity="0.45" />
            <path d="M30 90C48 60 76 52 98 64C108 70 114 65 120 58V90H30Z" fill="#3B82F6" fillOpacity="0.75" />
            <path d="M58 90C72 74 90 68 106 75C112 78 117 76 120 72V90H58Z" fill="#1D4ED8" />
            <path d="M0 90C22 55 55 42 85 54C102 61 112 52 120 38" stroke="#60A5FA" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.7" />
          </svg>
        </div>
      )
  }
}
