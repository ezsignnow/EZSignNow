import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
  	container: {
  		center: true,
  		padding: '2rem',
  		screens: {
  			'2xl': '1400px'
  		}
  	},
  	extend: {
  		colors: {
  			// Wave-inspired accents
  			navy: { DEFAULT: '#0b1b3f', 900: '#0b1b3f', 950: '#06112b' },
  			cream: { DEFAULT: '#f9f4f1', 50: '#fcfaf8', 100: '#f9f4f1', 200: '#f1e8e1' },
  			powder: '#cce9ff',
  			lilac: '#e8aaff',
  			carrot: '#fd6f00',
  			slate: { 50: '#f8fafc', 100: '#f1f5f9', 200: '#e2e8f0', 300: '#cbd5e1', 400: '#94a3b8', 500: '#5b6681', 600: '#434e6b', 700: '#2e3a59', 800: '#1b2a4d', 900: '#0b1b3f', 950: '#06112b' },
  			// Wave-inspired electric blue (#0040ff); blue/indigo/sky/emerald classes all map to it.
  			blue: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			indigo: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			sky: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			violet: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			purple: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			fuchsia: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			cyan: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			emerald: { 50: '#eef3ff', 100: '#dbe5ff', 200: '#bfd0ff', 300: '#93b1ff', 400: '#5c86ff', 500: '#2a5cff', 600: '#0040ff', 700: '#0033cc', 800: '#002ba3', 900: '#00237f', 950: '#00164f' },
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		},
  		fontFamily: {
  			heading: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
  			sans: [
  				'Figtree',
  				'Inter',
  				'ui-sans-serif',
  				'system-ui',
  				'-apple-system',
  				'BlinkMacSystemFont',
  				'Segoe UI',
  				'Roboto',
  				'Helvetica Neue',
  				'Arial',
  				'Noto Sans',
  				'sans-serif'
  			],
  			serif: [
  				'Lora',
  				'ui-serif',
  				'Georgia',
  				'Cambria',
  				'Times New Roman',
  				'Times',
  				'serif'
  			],
  			mono: [
  				'Space Mono',
  				'ui-monospace',
  				'SFMono-Regular',
  				'Menlo',
  				'Monaco',
  				'Consolas',
  				'Liberation Mono',
  				'Courier New',
  				'monospace'
  			]
  		},
  		boxShadow: {
  			'2xs': 'var(--shadow-2xs)',
  			xs: 'var(--shadow-xs)',
  			sm: 'var(--shadow-sm)',
  			md: 'var(--shadow-md)',
  			lg: 'var(--shadow-lg)',
  			xl: 'var(--shadow-xl)',
  			'2xl': 'var(--shadow-2xl)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
