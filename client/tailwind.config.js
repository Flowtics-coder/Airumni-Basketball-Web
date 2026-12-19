/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0D12',
        charcoal: '#141821',
        panel: '#1B202D',
        accent: {
          gold: '#F59E0B',
          orange: '#EA580C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Oswald', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        '2k-gold': '0 0 22px -4px rgba(245, 158, 11, 0.35)',
        '2k-purple': '0 0 22px -4px rgba(168, 85, 247, 0.4)',
        '2k-galaxy': '0 0 26px -4px rgba(6, 182, 212, 0.45)',
      },
    },
  },
  plugins: [],
};
