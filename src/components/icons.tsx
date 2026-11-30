interface IconProps {
  className?: string;
}

/** LoBot logo mark (from images/lobotlogoonly.svg). */
export function LoBotIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <g stroke="#5eead4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 16c4-4 9-6 15-6 9 0 16 6 17 14 .3 3 2 4 3 6l-2 4 .5 4c.2 2-1.2 3-3 3l-5-.5-1 6" />
        <path d="M16 23a7 7 0 0 0 0 12" />
        <path d="M10 21h8l3 3M27 27h7l5-5M31 31v5l3 3h5" />
      </g>
      <path d="M23 39v16l12-5v-8z" fill="#0d9488" />
      <g stroke="#ffffff" strokeWidth="2.4">
        <circle cx="24" cy="27" r="2.6" />
        <circle cx="41" cy="20" r="2.4" />
        <circle cx="31" cy="31" r="2.2" />
      </g>
    </svg>
  );
}

/** TecnoIndicator waveform mark (from images/lobottecnoindicator.svg). */
export function TecnoIndicatorIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lobottecnoindicator-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="50%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
      </defs>
      <path
        d="M14 34 L24 34 L28 22 L34 48 L40 34 L50 34"
        stroke="url(#lobottecnoindicator-gradient)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** GitHub mark (not part of lucide's current icon set). */
export function GithubIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.438 9.8 8.205 11.387.6.113.82-.26.82-.577 0-.285-.01-1.04-.016-2.04-3.338.726-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.09-.745.083-.73.083-.73 1.205.085 1.84 1.237 1.84 1.237 1.07 1.834 2.807 1.304 3.492.997.108-.775.418-1.305.76-1.605-2.665-.303-5.466-1.333-5.466-5.93 0-1.31.468-2.382 1.236-3.222-.124-.303-.536-1.524.117-3.176 0 0 1.008-.322 3.3 1.23a11.5 11.5 0 0 1 3.003-.404c1.02.005 2.047.138 3.003.404 2.29-1.552 3.297-1.23 3.297-1.23.653 1.652.241 2.873.118 3.176.77.84 1.235 1.912 1.235 3.222 0 4.61-2.804 5.624-5.476 5.921.43.372.814 1.102.814 2.222 0 1.606-.015 2.898-.015 3.293 0 .32.216.694.825.576C20.565 21.796 24 17.297 24 12 24 5.37 18.63 0 12 0z" />
    </svg>
  );
}

/** LinkedIn "in" badge mark (not part of lucide's current icon set — lucide v1 removed all brand icons). */
export function LinkedinIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 448 512"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M100.28 448H7.4V148.9h92.88zM53.79 108.1C24.09 108.1 0 83.5 0 53.8a53.79 53.79 0 0 1 107.58 0c0 29.7-24.1 54.3-53.79 54.3zM447.9 448h-92.68V302.4c0-34.7-.7-79.2-48.29-79.2-48.29 0-55.69 37.7-55.69 76.7V448h-92.78V148.9h89.08v40.8h1.3c12.4-23.5 42.69-48.3 87.88-48.3 94 0 111.28 61.9 111.28 142.3V448z" />
    </svg>
  );
}



/** Facebook "f" badge mark (not part of lucide's current icon set). */
export function FacebookIcon({ className = "h-5 w-5" }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.658 9.106 8.5 9.877v-6.987h-2.54V12h2.54V9.797c0-2.506 1.482-3.79 3.92-3.79 1.071 0 2.188.122 2.237.13v2.454h-1.258c-1.287 0-1.733.68-1.733 1.425v1.607h2.61l-.484 2.438h-2.126V21h3.128c3.392-.772 6.068-4.113 6.068-8.758C21.615 17.077 22 14.738 22 12z" />
    </svg>
  );
}
