import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#1B2230', soft: '#5B6472' },
        line: { DEFAULT: '#E6E8EC', soft: '#EEF0F3' },
        canvas: '#F6F7F9',
        side: { DEFAULT: '#0F1720', hover: '#1C2733', rule: '#243140', text: '#C9D1DC' },
        brand: { DEFAULT: '#0B6B50', dark: '#08513C', bright: '#12A37A', tint: '#E3F5EE', bar: '#CDEBE0' },
        warn: { bg: '#FFF4E0', ink: '#7A4A00', dot: '#D98A00' },
        bad: { bg: '#FDECEC', ink: '#A12A2A' },
        info: { bg: '#E8F0FE', ink: '#1E4FA8' },
        lagoon: { DEFAULT: '#062A22', deep: '#041E18', line: '#164A3D', mist: '#9CC9BB' },
        mint: '#2FD4A2',
        sand: '#E9F4F1',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        brick: ['"Bricolage Grotesque"', 'Inter', 'sans-serif'],
        code: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
