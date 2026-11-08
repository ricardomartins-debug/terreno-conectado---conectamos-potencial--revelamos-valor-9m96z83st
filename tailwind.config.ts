/* Tailwind config for the frontend react app. This is where the app theme should be defined: https://v2.tailwindcss.com/docs/configuration. */
import type { Config } from 'tailwindcss'
import animatePlugin from 'tailwindcss-animate'
import typographyPlugin from '@tailwindcss/typography'
import aspectRatioPlugin from '@tailwindcss/aspect-ratio'

/* ============================================================
   Terreno Conectado (by SOMA Inteligência Imobiliária)
   Tema escuro da marca: fundo quase preto (#1a1a18), texto
   branco quente, laranja terracota (#d2571e) como destaque.

   IMPORTANTE: o app foi construído com utilitários claros
   (bg-white, text-slate-900, text-blue-600, text-indigo-600...).
   Em vez de reescrever centenas de classes, as paletas slate,
   gray, zinc, stone e neutral foram REMAPEADAS para uma escala
   de cinzas QUENTES INVERTIDA (nível 50 = mais escuro → 950 =
   claro), e as paletas de ação (blue, indigo, violet, sky, cyan,
   emerald, teal) para a família LARANJA da marca. Assim todo o
   app herda o tema escuro mantendo a hierarquia visual original.
   ============================================================ */

const tc = (hex: string) => ({ DEFAULT: hex })

const neutrals: Record<string, string> = {
  50: '#151513',
  100: '#1a1a18',
  200: '#222220',
  300: '#2e2e2b',
  400: '#3a3a36',
  500: '#57544d',
  600: '#6e6a61',
  700: '#8a857b',
  800: '#b3aea4',
  900: '#d5d1c8',
  950: '#f0ede6',
}

const warmAction = (base: string, hover: string, hi: string): Record<string, string> => ({
  50: 'rgba(210, 87, 30, 0.10)',
  100: 'rgba(210, 87, 30, 0.16)',
  200: 'rgba(210, 87, 30, 0.30)',
  300: 'rgba(210, 87, 30, 0.48)',
  400: base,
  500: base,
  600: base,
  700: hover,
  800: hi,
  900: '#f7b48c',
  950: '#fcd6bd',
})

const brandOrange = warmAction('#d2571e', '#e06428', '#ef824d')
const brandAmber = warmAction('#d96f24', '#e57e33', '#f09554')

export default {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: '',
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        sm: '640px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1400px',
      },
    },
    extend: {
      fontFamily: {
        sans: ['Inter var', 'SF Pro Display', 'Inter', 'system-ui', 'sans-serif'],
        display: ['SF Pro Display', 'Inter var', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
        chart: {
          1: 'hsl(var(--chart-1))',
          2: 'hsl(var(--chart-2))',
          3: 'hsl(var(--chart-3))',
          4: 'hsl(var(--chart-4))',
          5: 'hsl(var(--chart-5))',
        },

        /* ---- Paleta da marca ---- */
        brand: {
          bg: tc('#1a1a18'),
          raised: tc('#222220'),
          inset: tc('#131311'),
          ivory: tc('#f5f3ee'),
          muted: tc('#a6a29a'),
          orange: tc('#d2571e'),
          'orange-hover': tc('#e06428'),
          amber: tc('#d96f24'),
          line: 'rgba(245, 243, 238, 0.12)',
        },

        /* ---- Remapeamento das paletas usadas no código legado ---- */
        slate: neutrals,
        gray: neutrals,
        zinc: neutrals,
        stone: neutrals,
        neutral: neutrals,
        white: { DEFAULT: '#f5f3ee' },
        black: { DEFAULT: '#0e0e0d' },
        blue: brandOrange,
        indigo: brandOrange,
        sky: brandOrange,
        cyan: brandOrange,
        violet: brandAmber,
        purple: brandAmber,
        fuchsia: brandAmber,
        emerald: brandOrange,
        teal: brandOrange,
        green: {
          50: 'rgba(60, 140, 80, 0.12)',
          100: 'rgba(60, 140, 80, 0.18)',
          200: 'rgba(60, 140, 80, 0.32)',
          300: 'rgba(74, 170, 96, 0.5)',
          400: '#4aaa60',
          500: '#3f9a54',
          600: '#378549',
          700: '#2f703e',
          800: '#7dc290',
          900: '#a4d8b0',
          950: '#c8ecd2',
        },
        red: {
          50: 'rgba(220, 60, 60, 0.12)',
          100: 'rgba(220, 60, 60, 0.2)',
          200: 'rgba(220, 60, 60, 0.35)',
          300: 'rgba(235, 90, 90, 0.55)',
          400: '#e46a6a',
          500: '#d94848',
          600: '#c93a3a',
          700: '#b33131',
          800: '#ee8f8f',
          900: '#f5b3b3',
          950: '#fad4d4',
        },
        yellow: {
          50: 'rgba(214, 158, 46, 0.12)',
          100: 'rgba(214, 158, 46, 0.2)',
          200: 'rgba(214, 158, 46, 0.35)',
          300: 'rgba(228, 178, 66, 0.55)',
          400: '#e4b242',
          500: '#d6a02e',
          600: '#c08c24',
          700: '#a5771d',
          800: '#eccd77',
          900: '#f4de9f',
          950: '#faeec4',
        },
        amber: {
          50: 'rgba(226, 130, 60, 0.12)',
          100: 'rgba(226, 130, 60, 0.18)',
          200: 'rgba(226, 130, 60, 0.32)',
          300: 'rgba(236, 150, 84, 0.55)',
          400: '#ec9654',
          500: '#e2823c',
          600: '#d96f24',
          700: '#c25f1a',
          800: '#f0b47e',
          900: '#f6caa3',
          950: '#fbe0c7',
        },
        orange: {
          50: 'rgba(210, 87, 30, 0.10)',
          100: 'rgba(210, 87, 30, 0.16)',
          200: 'rgba(210, 87, 30, 0.30)',
          300: 'rgba(224, 100, 40, 0.55)',
          400: '#e06428',
          500: '#d2571e',
          600: '#c2571f',
          700: '#a8461a',
          800: '#ef824d',
          900: '#f6a377',
          950: '#fbc4a1',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      transitionProperty: {
        width: 'width',
        height: 'height',
      },
      boxShadow: {
        subtle: '0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px 0 rgba(0, 0, 0, 0.3)',
        elevation: '0 4px 20px rgba(0, 0, 0, 0.45)',
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.42, 0, 0.58, 1)',
      },
    },
  },
  plugins: [animatePlugin, typographyPlugin, aspectRatioPlugin],
} satisfies Config
