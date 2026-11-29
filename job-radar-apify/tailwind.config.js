module.exports = {
  content: ["./src/**/*.{html,js,ts,jsx,tsx}"],
  // Resume Studio editor calls element.blur(): the bare word must not become a CSS class (the global CSS stays unchanged).
  blocklist: ["blur"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        "ink-faint": "hsl(var(--ink-faint))",
        "border-strong": "hsl(var(--border-strong))",
        gold: {
          1: "hsl(var(--gold-1))",
          2: "hsl(var(--gold-2))",
          3: "hsl(var(--gold-3))",
          ink: "hsl(var(--gold-ink))",
        },
        "green-deep": "hsl(var(--green-deep))",
        "green-soft": "hsl(var(--green-soft))",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["'Inter'", "'Inter Fallback'", "system-ui", "sans-serif"],
        heading: ["'Space Grotesk'", "'Space Grotesk Fallback'", "system-ui", "sans-serif"],
        // Was previously undefined, so `font-mono` (used ~50+ times for
        // tags/badges/timestamps) silently fell back to Tailwind's default
        // system mono stack instead of the JetBrains Mono actually loaded
        // in index.html — fixed as part of making body text Inter instead
        // of JetBrains Mono, so `font-mono` now means what it always should
        // have.
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
    },
    container: { center: true, padding: "2rem", screens: { "2xl": "1400px" } },
  },
  plugins: [],
  darkMode: ["class"],
};
