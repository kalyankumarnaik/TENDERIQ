import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        brandBlue: '#2563EB',
        brandBlueHover: '#1D4ED8',
        accentTeal: '#14B8A6',
        canvasLight: '#F8FAFC',
        canvasDark: '#020617',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
