/** @type {import('tailwindcss').Config} */
// Colours point at src/styles/tokens.css. The -rgb channels keep opacity classes (text-ink/70) working.
const c = (name) => `rgb(var(--${name}-rgb) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx,md,mdx}'],
  theme: {
    extend: {
      colors: {
        umber: c('umber'),
        terracotta: c('terracotta'),
        mustard: c('mustard'),
        ivory: c('ivory'),
        sand: c('sand'),
        charcoal: c('charcoal'),
        sage: c('sage'),
        rosewood: c('rosewood'),
        muted: c('muted'),
        'text-terracotta': c('text-terracotta'),
        'text-sage': c('text-sage'),
        // V1 aliases: removed in the cart restyle task (see work/F-3/rulings.md).
        saffron: c('text-terracotta'), // small text and fills under small white text (D-89)
        maroon: c('umber'),
        henna: c('text-terracotta'),
        cream: c('ivory'),
        ink: c('charcoal'),
        leaf: c('text-sage'),
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
      },
      spacing: {
        s1: 'var(--s1)',
        s2: 'var(--s2)',
        s3: 'var(--s3)',
        s4: 'var(--s4)',
        s5: 'var(--s5)',
        s6: 'var(--s6)',
        s7: 'var(--s7)',
      },
      maxWidth: { content: '1120px' },
    },
  },
  plugins: [],
};
