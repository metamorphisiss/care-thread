# Lottie day icons (optional)

The week strip uses built-in equalizer icons. To swap any of them for a Lottie animation:

1. Drop the `.json` file in this folder, for example `public/lottie/in-rhythm.json`.
2. Set its path in `lib/icons.ts`, for example `inRhythm: '/lottie/in-rhythm.json'`.
   The four names are `inRhythm`, `outOfStep`, `scattered` and `future`.
3. Leave any name as `null` to keep the built-in icon. If a file fails to load, the built-in icon is shown.

Before using a file:

- Check its licence (LottieFiles shows one per animation) allows use in this product.
- Lottie colours are fixed inside the file, so they will not follow dark mode or the app's palette.
- Keep files small; each one is downloaded on the dashboard.
