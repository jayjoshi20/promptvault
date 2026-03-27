module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        'bg-dark': 'var(--bg-dark)',
        'bg-card': 'var(--bg-card)',
        'primary': 'var(--primary)',
        'secondary': 'var(--secondary)',
        'accent': 'var(--accent)',
        'text-main': 'var(--text-main)',
        'text-muted': 'var(--text-muted)',
        'border-glass': 'var(--border-glass)',
        'glass-bg': 'var(--glass-bg)',
      }
    },
  },
  plugins: [],
}
