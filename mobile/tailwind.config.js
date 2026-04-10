/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: '#7c5805',
        'primary-container': '#e9b963',
        'on-primary': '#ffffff',
        'on-primary-container': '#271900',
        secondary: '#57642b',
        'secondary-container': '#d8e6a0',
        tertiary: '#755849',
        'tertiary-container': '#ffdbc8',
        surface: '#fdf8f5',
        'surface-lowest': '#fff8f2',
        'surface-low': '#f7f2ec',
        'surface-container': '#f1ece6',
        'surface-high': '#ebe6e0',
        'surface-highest': '#e5e0da',
        'surface-variant': '#ede0d4',
        'on-surface': '#1c1b1a',
        'on-surface-variant': '#4e4743',
        outline: '#7f7973',
        'outline-variant': '#d0c9c4',
        'error-color': '#ba1a1a',
        'error-container': '#ffdad6',
      },
    },
  },
  plugins: [],
};
