/** @type {import('tailwindcss').Config} */
// Colours and fonts name the --ds-* tokens in src/index.css (AGENT.md §8), so
// screens write bg-surface or text-muted rather than arbitrary values.
const ds = (name) => `var(--ds-${name})`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Default Cradle palette — kept for the auth scaffolding (_base.md)
        ink: "#1a1a1a",
        cradle: {
          50: "#f5f3ff",
          500: "#7c5cff",
          700: "#5b3fd1",
        },
        canvas: ds("bg"),
        surface: ds("surface"),
        raised: ds("surface-2"),
        line: ds("border"),
        "line-strong": ds("border-strong"),
        fg: ds("text"),
        muted: ds("text-muted"),
        accent: ds("accent"),
        "accent-hover": ds("accent-hover"),
        "accent-dim": ds("accent-dim"),
        "accent-fg": ds("accent-fg"),
        positive: ds("positive"),
        negative: ds("negative"),
        neutral: ds("neutral"),
        agent: ds("agent"),
        "agent-dim": ds("agent-dim"),
        system: ds("system"),
        "system-dim": ds("system-dim"),
      },
      borderRadius: {
        ds: ds("radius"),
        "ds-lg": ds("radius-lg"),
        "ds-xl": ds("radius-xl"),
      },
      fontFamily: {
        sans: ["IBM Plex Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      animation: {
        "fade-in": "ds-fade-in 150ms ease-out",
      },
    },
  },
  plugins: [],
};
