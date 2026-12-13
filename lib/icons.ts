export type IconName = 'inRhythm' | 'outOfStep' | 'scattered' | 'future'

/**
 * Optional Lottie overrides. Put a .json file in public/lottie/ and set its path here,
 * e.g. inRhythm: '/lottie/in-rhythm.json'. null = use the built-in equalizer SVG.
 */
export const LOTTIE: Record<IconName, string | null> = {
  inRhythm: null,
  outOfStep: null,
  scattered: null,
  future: null,
}
