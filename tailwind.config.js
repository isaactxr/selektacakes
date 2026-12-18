const color = (name) => `rgb(var(--sc-${name}) / <alpha-value>)`
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: color('cream'),
          100: color('rose-soft'),
          200: color('border'),
          300: color('rose'),
          400: color('rose'),
          500: color('wine'),
          600: color('wine'),
          700: color('wine-hover'),
          800: color('plum'),
          900: color('plum'),
        },
        rose: {
          50: color('cream'),
          100: color('rose-soft'),
          200: color('border'),
          300: color('rose'),
          400: color('rose'),
          500: color('wine'),
        },
        surface: color('white'),
        canvas: color('cream'),
        ink: color('text'),
        muted: color('muted'),
        line: color('border'),
        success: color('success'),
        warning: color('warning'),
        danger: color('error'),
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-playfair)', 'Georgia', 'serif'],
      },
      borderRadius: {
        card: 'var(--sc-radius-card)',
        control: 'var(--sc-radius-control)',
        pill: 'var(--sc-radius-pill)',
      },
      boxShadow: { card: 'var(--sc-shadow)', focus: 'var(--sc-focus)' },
      spacing: {
        1: 'var(--sc-space-1)',
        2: 'var(--sc-space-2)',
        3: 'var(--sc-space-3)',
        4: 'var(--sc-space-4)',
        6: 'var(--sc-space-6)',
        8: 'var(--sc-space-8)',
      },
    },
  },
  plugins: [],
}
