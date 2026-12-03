/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  // theme: {
  //   extend: {
  //     colors: {
  //       primary: '#1F2937',
  //       secondary: '#6B7280',
  //       accent: '#3B82F6',
  //       success: '#10B981',
  //       danger: '#EF4444',
  //       warning: '#F59E0B',
  //       info: '#0EA5E9',
  //     },
  //     spacing: {
  //       '128': '32rem',
  //       '144': '36rem',
  //     },
  //     borderRadius: {
  //       '4xl': '2rem',
  //     },
  //     fontFamily: {
  //       sans: ['Inter', 'sans-serif'],
  //     },
  //     boxShadow: {
  //       'sm-dark': '0 1px 2px rgba(0, 0, 0, 0.05)',
  //       'md-dark': '0 0px 6px rgba(0, 0, 0, 0.1)',
  //     },
  //     transition: {
  //       'fast': 'all 0.2s ease-in-out',
  //       'smooth': 'all 0.3s ease-in-out',
  //     },
  //   },
  // },
  
    theme: {
    extend: {
      colors: {
        uc: {
          purple: '#6E42E5',
          'purple-dark': '#572AC8',
          'purple-light': '#E2D9FA',
          black: '#212121',
          gray: '#757575',
          'gray-light': '#F5F5F5',
          border: '#E3E3E3',
        }
      },
      boxShadow: {
        'uc-card': '0px 4px 12px rgba(15,15,15,0.06)',
        'uc-hover': '0px 4px 16px rgba(15,15,15,0.08)',
      }
    }
  },
  
  plugins: [
    require('@tailwindcss/forms'),
  ],
};
