
# Mert Uğur — Personal Portfolio

A Newton-inspired cinematic portfolio that transforms traditional web navigation into a continuous, scroll-driven visual experience.

Built with a custom WebGL2 rendering engine, GLSL shaders and interactive 2.5D scenes, without relying on Three.js or external 3D engines. The experience presents professional experience, projects, technical skills and certifications through a continuous visual narrative.

**Live Website:** [mert-ugur.vercel.app](https://mert-ugur.vercel.app)

## Application Preview

| Opening Scene | Newton's Apple |
| --- | --- |
| ![Museum opening](docs/giris.jpg) | ![Newton under the apple tree](docs/newton.jpg) |
| **Light and Prism** | **Projects on Canvas** |
| ![Light passing through a prism](docs/prizma.jpg) | ![Project showcase](docs/projeler.jpg) |
| **Skills and Planets** | **Closing Scene** |
| ![Technical skills among planets](docs/yetenekler.jpg) | ![Closing scene and contact links](docs/kapanis.jpg) |

## Key Features

| Feature | Description |
| --- | --- |
| Cinematic Navigation | Continuous, reversible scroll-driven storytelling with seamless scene transitions. |
| Custom Rendering Engine | WebGL2 renderer with 27 GLSL shader programs and no external 3D engine. |
| 2.5D Parallax | Depth maps and layered imagery create spatial depth through camera and pointer movement. |
| Interactive Scenes | Pointer-responsive objects, floating planets, procedural lighting and particle-based text effects. |
| Adaptive Rendering | Dynamic resolution scaling based on GPU workload and frame timing. |
| Progressive Loading | Prioritized texture loading, responsive WebP assets and lazy-loaded scenes. |
| Internationalization | Turkish and English interfaces with language switching without interrupting the cinematic experience. |
| Accessibility | Keyboard navigation, semantic HTML, ARIA attributes and reduced-motion support. |
| Graceful Degradation | Still-image experience for browsers without WebGL2 support. |
| Responsive Art Direction | Dedicated image sets, camera paths and layouts for different screen sizes. |

## Technology Stack

| Category | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Computer Graphics | WebGL2, GLSL ES, Custom Shaders |
| Animation | Scroll-driven Animation, 2.5D Parallax, Spring Physics, Particle Effects |
| Image Processing | Python, OpenCV, NumPy, Pillow, WebP |
| Performance | Adaptive Quality Scaling, Progressive Loading, GPU Timing, Font Subsetting |
| Testing | Playwright, Lighthouse, Chrome DevTools Protocol |
| Code Quality | TypeScript Strict Mode, oxlint |
| CI/CD & Deployment | GitHub Actions, Vercel |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[User Interaction] --> B[Scroll and Pointer Input]
    B --> C[Input Smoothing and Spring Physics]
    C --> D[Film Timeline]
    D --> E[Scene and Camera Controller]

    E --> F[Custom WebGL2 Renderer]
    E --> G[React and HTML Content]

    H[Progressive Asset Loader] --> F
    I[GLSL Shader Programs] --> F
    J[Adaptive Quality Controller] --> F

    F --> K[Canvas Output]
    G --> L[Accessible Interface]

    K --> M[Cinematic Experience]
    L --> M
```

## Rendering and Animation

The cinematic experience is rendered on a single WebGL2 canvas using custom GLSL shaders, layered textures and depth maps.

- Monotonic cubic interpolation for continuous camera movement.
- Critically damped spring physics for frame-rate-independent scroll smoothing.
- Procedural lighting, cloud effects and particle-based text transitions.
- GPU-aware resolution scaling with automatic quality recovery.
- Semantic HTML overlays synchronized with the rendering timeline.

The animation is driven by scroll position, allowing the entire visual narrative to play both forward and backward without locking native browser scrolling.

## Image Processing Pipeline

Source artwork is processed through a Python-based asset pipeline using OpenCV, NumPy and Pillow.

```mermaid
flowchart LR
    A[Source Artwork] --> B[Python Image Processing]
    B --> C[Background Removal]
    B --> D[Depth Maps]
    B --> E[Texture Preparation]
    C --> F[Responsive WebP Assets]
    D --> F
    E --> F
    F --> G[Progressive Asset Loader]
    G --> H[WebGL2 Renderer]
```

Separate asset sets are prepared for wide, medium and portrait screens. Textures are prioritized according to the current scene and uploaded to the GPU incrementally to reduce rendering interruptions.

## Testing & Performance

| Validation | Result |
| --- | --- |
| Playwright End-to-End Tests | 30/30 passed |
| Type Checking | Passed |
| Static Analysis | Passed |
| Production Build | Passed |
| GitHub Actions CI | Passed |

Automated tests cover navigation, forward and backward scrolling, language switching, external links, reduced-motion preferences, WebGL fallback and metadata-related functionality.

### Performance Optimization

| Metric | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| Initial Transfer — Wide Screen | 6.39 MB | 4.20 MB | 34% |
| Initial Transfer — Desktop | 3.77 MB | 2.67 MB | 29% |
| Initial Transfer — Mobile Emulation | 2.82 MB | 2.18 MB | 23% |
| Peak Startup Frame Time — 4× CPU Throttling | 91 ms | 30 ms | 67% |
| Peak Frame Time — Software Rendering | 300 ms | 79 ms | 74% |

### Lighthouse Results

| Metric | Desktop (TR / EN) | Mobile Emulation (TR / EN) |
| --- | --- | --- |
| Performance | 99 / 96 | 82 / 81 |
| Accessibility | 100 / 100 | 100 / 100 |
| Best Practices | 100 / 100 | 100 / 100 |
| SEO | 100 / 100 | 100 / 100 |

Performance measurements were collected during development using local production builds and controlled Chrome environments. Mobile and low-performance device conditions were emulated.

Lighthouse SEO scores were recorded before search engine indexing was intentionally disabled for the temporary deployment address.

## Deployment

The application is deployed on Vercel with automatic deployments from the `main` branch.

GitHub Actions independently runs type checking, static analysis, production builds and end-to-end tests on each push.

The current release is available through a temporary Vercel domain. Search engine indexing remains disabled until a custom domain is configured.

## Getting Started

### Prerequisites

- Node.js 24 or later
- npm
- Google Chrome (for automated browser tests)

### Installation

```bash
git clone https://github.com/mertugur44/portfolio-new.git
cd portfolio-new
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Running Tests

```bash
npm run typecheck
npm run lint
npm run build
npm test
```

### Configuration

| Path | Purpose |
| --- | --- |
| `lib/content.ts` | Bilingual portfolio content |
| `lib/site.ts` | Website URL and site configuration |
| `lib/film/` | Rendering and animation engine |
| `lib/film/timeline.ts` | Scene timing and cinematic timeline |
| `app/fonts/` | Local fonts and font licenses |

## Current Limitations

- Further layout refinements are planned for physical mobile devices.
- Performance validation is based on controlled local measurements rather than real-user monitoring.
- Browser testing currently focuses on Chrome.
- A custom domain has not yet been configured.

## Typography

IM Fell English and EB Garamond are distributed under the SIL Open Font License.

## Author

Mert Uğur
