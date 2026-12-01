# Developer Guide: Getting Started & Build Pipeline

## 1. Prerequisites & Environment Setup

To run, develop, and build **ShriRam Services Center Petrol Pump Management System**, ensure you have:

- **Node.js**: Version 18.x or 20.x LTS (or **Bun** runtime).
- **Package Manager**: `npm` (v9+), `yarn`, or `bun`.
- **Operating System**: Linux, macOS, or Windows (WSL2 recommended).
- **Browser**: Modern Chromium-based browser (Google Chrome, Microsoft Edge, Brave) or Firefox / Safari.

---

## 2. Quickstart Commands

```bash
# 1. Clone the repository
git clone <repository-url>
cd petrol-pump-management

# 2. Install project dependencies
npm install

# 3. Start local development server with Hot Module Replacement (HMR)
npm run dev

# 4. Compile optimized production build
npm run build

# 5. Preview production build locally
npm run preview
```

By default, Vite binds to port `3000` (or `5173` depending on configuration). In the AI Studio runtime environment, port `3000` is the standard dev server port.

---

## 3. Package Scripts Reference

Defined in `package.json`:

```json
"scripts": {
  "dev": "vite",
  "build": "vite build",
  "preview": "vite preview"
}
```

- `npm run dev`: Boots Vite in development mode using ES modules for instant startup without bundling.
- `npm run build`: Uses Rollup under the hood to compile TypeScript/JSX into highly optimized static assets in the `/dist` directory.
- `npm run preview`: Launches a minimal local static web server serving `/dist` to verify production assets and bundle splitting.

---

## 4. Key Dependencies & Rationale

| Dependency | Version | Architectural Role |
| :--- | :--- | :--- |
| `react` & `react-dom` | `^18.3.1` | Core UI engine, virtual DOM diffing, and concurrent features. |
| `react-router-dom` | `^6.26.2` | Declarative client-side routing (`BrowserRouter`, `Routes`, `Route`, `Link`, `useLocation`). |
| `lucide-react` | `^0.454.0` | Consistent, light-weight tree-shakeable SVG icons for all fuel station interfaces. |
| `xlsx` | `^0.18.5` | Client-side spreadsheet builder for CSV and basic workbook generation. |
| `xlsx-js-style` | `^1.2.0` | Fork of SheetJS with full styling support for corporate cell styling, colored banners, and borders. |
| `vite` | `^6.0.1` | Build tool and dev server featuring fast Hot Module Replacement. |
| `tailwindcss` | `^3.4.15` | Utility-first CSS compiler with custom print media queries. |
| `postcss` & `autoprefixer` | Latest | CSS post-processing and cross-browser vendor prefixing. |

---

## 5. CSS & Styling Guidelines

The project uses **Tailwind CSS 3.4**. Configuration is defined in `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

### Global Customizations (`src/index.css`)
1. **Disabled Spinners on Number Inputs**: In petrol pump operations, attendants frequently type large meter values (e.g., `89450.3`). Number spinners can accidentally change numbers on scroll, so they are suppressed via:
```css
input[type="number"]::-webkit-outer-spin-button,
input[type="number"]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}
input[type="number"] {
  -moz-appearance: textfield;
}
```
2. **Custom Scrollbars**: Modern rounded scrollbars for high-density tables.
3. **Print Media Styles**:
```css
@media print {
  aside, nav, header, button, .no-print {
    display: none !important;
  }
  body, html {
    background: #ffffff !important;
    color: #000000 !important;
    font-size: 11pt !important;
  }
  .print-container {
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
  }
}
```

---

## 6. Verifying & Validating the Build

Before committing or deploying, run:

```bash
# Run build to ensure zero JSX or syntax errors
npm run build
```

The output in `/dist` should contain:
- `index.html` (minified HTML with asset injections)
- `assets/*.js` (bundled JavaScript)
- `assets/*.css` (bundled Tailwind CSS)
