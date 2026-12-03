import React, { useId } from 'react';
import type { MascotMood } from '../types/models';

interface MascotCloudProps {
  mood?: MascotMood;
  customImageUrl?: string | null;
  className?: string;
  animate?: boolean;
}

export const MascotCloud: React.FC<MascotCloudProps> = ({
  mood = 'normal',
  customImageUrl,
  className = 'w-24 h-24',
  animate = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAngry = mood === 'angry';
  const isHappy = mood === 'happy';
  const isAlert = mood === 'alert';

  if (customImageUrl) {
    return (
      <div className={`${className} ${animate ? 'mascot-float' : ''} flex items-center justify-center`}>
        <img
          src={customImageUrl}
          alt="CloudTime 吉祥物"
          className="w-full h-full object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
        />
      </div>
    );
  }

  const gradStart = isAngry ? '#FB7185' : isAlert ? '#818CF8' : '#A79BFF';
  const gradEnd = isAngry ? '#6366F1' : '#355BFF';

  return (
    <div className={`${className} ${animate ? 'mascot-float' : ''} select-none`}>
      <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-md">
        <defs>
          <linearGradient
            id={`cloudGrad_${uid}`}
            gradientUnits="userSpaceOnUse"
            x1="30"
            y1="20"
            x2="170"
            y2="175"
          >
            <stop offset="0%" stopColor={gradStart} />
            <stop offset="100%" stopColor={gradEnd} />
          </linearGradient>
        </defs>
        <g fill={`url(#cloudGrad_${uid})`}>
          <circle cx="100" cy="100" r="52" />
          <circle cx="100" cy="58" r="40" />
          <circle cx="66" cy="74" r="36" />
          <circle cx="134" cy="74" r="36" />
          <circle cx="60" cy="110" r="38" />
          <circle cx="140" cy="110" r="38" />
          <circle cx="82" cy="138" r="38" />
          <circle cx="118" cy="138" r="38" />
        </g>

        {isAngry && (
          <g>
            <rect x="76" y="82" width="16" height="36" rx="8" fill="#FFFFFF" />
            <rect x="108" y="82" width="16" height="36" rx="8" fill="#FFFFFF" />
            <line x1="70" y1="70" x2="95" y2="80" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
            <line x1="130" y1="70" x2="105" y2="80" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
          </g>
        )}

        {isHappy && (
          <g>
            <path d="M 71 100 Q 83 84 95 100" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
            <path d="M 105 100 Q 117 84 129 100" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
          </g>
        )}

        {(mood === 'normal' || isAlert) && (
          <g className="mascot-blink">
            <rect x="76" y={isAlert ? 72 : 76} width="16" height={isAlert ? 48 : 44} rx="8" fill="#FFFFFF" />
            <rect x="108" y={isAlert ? 72 : 76} width="16" height={isAlert ? 48 : 44} rx="8" fill="#FFFFFF" />
          </g>
        )}
      </svg>
    </div>
  );
};
