import React from 'react';

interface OnboardingScreenProps {
  onGetStarted: () => void;
  onSkip: () => void;
}

export function OnboardingScreen({ onGetStarted, onSkip }: OnboardingScreenProps) {
  return (
    <div className="min-h-screen w-full bg-[#FFFFFF] flex justify-center overflow-x-hidden">
      <div className="relative w-full max-w-[440px] min-h-screen bg-[#FFFFFF] onboarding-glow flex flex-col justify-between px-5 pt-6 pb-8 overflow-hidden">
        {/* Top Header Bar */}
        <header className="relative z-20 flex items-center justify-center h-11">
          <h1 className="font-display font-bold text-[22px] tracking-tight text-[#111111]">
            My Mail
          </h1>
          <button
            type="button"
            onClick={onSkip}
            className="absolute right-0 text-[16px] font-semibold text-[#18181B] hover:opacity-70 transition-opacity px-2 py-1"
          >
            Skip
          </button>
        </header>

        {/* Top-Left Tilted Sticky Note (#FFF3B0, -3deg, coral pushpin, double underline) */}
        <div
          className="absolute top-[74px] -left-2 w-[148px] bg-[#FFF3B0] px-4 pt-6 pb-4 shadow-[0_6px_18px_rgba(17,17,17,0.08)] -rotate-3 select-none pointer-events-none"
          style={{ borderRadius: '2px' }}
        >
          {/* Coral pushpin */}
          <svg viewBox="0 0 24 24" className="w-5 h-5 absolute -top-2 left-1/2 -translate-x-1/2">
            <path d="M7 4 L17 4 L14 10 L16 12 L8 12 L10 10 Z" fill="#E13C3C" />
            <line x1="12" y1="12" x2="12" y2="19" stroke="#B91C1C" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <p className="font-hand font-bold text-[20px] leading-[1.15] text-[#18181B] whitespace-pre-line">
            {'Instant inbox.\nZero spam.'}
          </p>
          <div className="mt-4 space-y-[3px] opacity-35">
            <div className="h-[1.5px] bg-[#18181B] w-full" />
            <div className="h-[1.5px] bg-[#18181B] w-4/5" />
          </div>
          <div className="absolute bottom-0 right-0 w-4 h-4 bg-gradient-to-tl from-[#E6D37A] to-transparent opacity-60" />
        </div>

        {/* Top-Right Tilted Sticky Note (#F7F4F0, +3deg, purple paperclip, yellow star) */}
        <div
          className="absolute top-[134px] -right-2 w-[148px] bg-[#F7F4F0] px-4 pt-7 pb-4 shadow-[0_6px_18px_rgba(17,17,17,0.07)] rotate-3 select-none pointer-events-none"
          style={{ borderRadius: '2px' }}
        >
          {/* Purple paperclip */}
          <svg viewBox="0 0 28 36" className="w-6 h-8 absolute -top-3 left-7">
            <path
              d="M9 12 V25 C9 29 13 32 16.5 32 C20 32 23 29 23 25 V9 C23 5 19.5 2 16 2 C12.5 2 9.5 5 9.5 9 V23 C9.5 25.5 11.5 27 14 27 C16.5 27 18 25.5 18 23 V10"
              fill="none"
              stroke="#6D5BD0"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
          <p className="font-hand font-bold text-[20px] leading-[1.15] text-[#18181B] whitespace-pre-line">
            {'Got that OTP\nin 1 second.'}
          </p>
          {/* Tiny yellow star */}
          <svg viewBox="0 0 20 20" className="w-4 h-4 mt-2.5">
            <path
              d="M10 1.5 L12.4 6.8 L18.2 7.4 L13.8 11.2 L15 17 L10 14 L5 17 L6.2 11.2 L1.8 7.4 L7.6 6.8 Z"
              fill="#F5B700"
            />
          </svg>
        </div>

        {/* Center Hero Copy + Looped Downward Arrow */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center pt-20 pb-2">
          <div className="text-center font-display font-bold text-[30px] leading-[1.22] tracking-[-0.02em] text-[#18181B]">
            <p>Your private mail.</p>
            <p>All on your phone.</p>
            <p>All free.</p>
          </div>

          {/* Exact Hand-Drawn Curved Looped Downward Arrow */}
          <div className="mt-8 mb-2 flex justify-center">
            <svg viewBox="0 0 180 190" className="w-[156px] h-[168px] overflow-visible">
              <path
                d="M 136 16 C 102 32, 62 34, 52 14 C 46 2, 68 0, 76 16 C 82 28, 82 74, 80 164"
                fill="none"
                stroke="#18181B"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M 66 145 L 80 167 L 95 145"
                fill="none"
                stroke="#18181B"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </main>

        {/* Bottom-Left Tilted Sticky Note (#EBE5FF, -3deg, pale blue tape, outlined purple heart) */}
        <div
          className="absolute bottom-[198px] -left-2 w-[144px] bg-[#EBE5FF] px-4 pt-6 pb-4 shadow-[0_6px_18px_rgba(17,17,17,0.08)] -rotate-3 select-none pointer-events-none"
          style={{ borderRadius: '2px' }}
        >
          {/* Pale blue tape */}
          <div className="w-16 h-3.5 bg-[#BEE3F8]/85 absolute -top-1.5 left-1/2 -translate-x-1/2 rotate-1" />
          <p className="font-hand font-bold text-[19px] leading-[1.15] text-[#18181B] whitespace-pre-line">
            {'yourname\n@itsalok.in'}
          </p>
          {/* Outlined purple heart */}
          <svg viewBox="0 0 24 24" className="w-4 h-4 mt-2.5">
            <path
              d="M12 20 C12 20 4 14.5 4 9 C4 6.5 6 4.5 8.5 4.5 C10.1 4.5 11.4 5.4 12 6.6 C12.6 5.4 13.9 4.5 15.5 4.5 C18 4.5 20 6.5 20 9 C20 14.5 12 20 12 20 Z"
              fill="none"
              stroke="#6D5BD0"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Bottom-Right Tilted Sticky Note (#FFE4E6, +4deg, solid coral heart) */}
        <div
          className="absolute bottom-[178px] -right-2 w-[142px] bg-[#FFE4E6] px-4 pt-4 pb-4 shadow-[0_6px_18px_rgba(17,17,17,0.08)] rotate-[4deg] select-none pointer-events-none"
          style={{ borderRadius: '2px' }}
        >
          {/* Solid coral heart */}
          <svg viewBox="0 0 24 24" className="w-4 h-4 mb-2">
            <path
              d="M12 20.5 C12 20.5 3.5 14.8 3.5 9 C3.5 6.2 5.7 4 8.4 4 C10.1 4 11.5 4.9 12 6.2 C12.5 4.9 13.9 4 15.6 4 C18.3 4 20.5 6.2 20.5 9 C20.5 14.8 12 20.5 12 20.5 Z"
              fill="#E13C3C"
            />
          </svg>
          <p className="font-hand font-bold text-[19px] leading-[1.15] text-[#18181B] whitespace-pre-line">
            {'Auto-cleans.\nStay private.'}
          </p>
        </div>

        {/* Bottom Primary CTA */}
        <footer className="relative z-20 pt-2">
          <button
            type="button"
            onClick={onGetStarted}
            className="w-full h-[56px] rounded-full bg-[#18181B] text-[#FFFFFF] font-bold text-[17px] tracking-tight hover:bg-[#27272A] active:scale-[0.99] transition-all"
          >
            Get started
          </button>
          <p className="mt-3 text-center text-[13px] font-medium text-[#71717A]">
            Claim your @itsalok.in inbox in seconds.
          </p>
        </footer>
      </div>
    </div>
  );
}
