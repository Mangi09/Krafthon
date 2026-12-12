/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Google Sans"', '"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: '#F6F7F9',
        line: '#E5E7EB',
        ink: '#111827',
        mute: '#6B7280',
        ice: '#F3F4F6',
        ice2: '#E5E7EB',
        tile: '#1E242B',
        code: '#161B22',
        ok: '#10B981',
        amberbg: '#FEF6E4',
        amberfg: '#9A6700',
        amberic: '#D97706',
        branch: '#D1D5DB',
        primary: '#2563EB',
        primaryh: '#1D4ED8',
        sky: '#EFF6FF',
        sky2: '#E0F2FE',
        brand: '#DC2626',
        danger: '#EF4444',
      },
    },
  },
  plugins: [],
};
