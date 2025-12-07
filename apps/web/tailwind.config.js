import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        twitter: {
          blue: "#1d9bf0",
          "blue-hover": "#1a8cd8",
          dark: "#15202b",
          "dark-hover": "#1c2b3a",
          border: "#2f3336",
          gray: "#71767b",
          "light-gray": "#eff3f4",
        },
      },
    },
  },
  plugins: [],
};

export default config;
