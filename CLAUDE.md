# Premium Web Design Guidelines

- Create distinctive, production-quality web experiences.
- Use strong typography, intentional spacing and visual hierarchy.
- Use React Three Fiber and Drei for custom 3D experiences.
- Use GSAP ScrollTrigger for scroll-driven storytelling.
- Use Motion for component transitions and microinteractions.
- Use Lenis when smooth scrolling benefits the experience.
- Use GLSL shaders for creative visual effects when appropriate.
- Explore React Bits and Aceternity UI for interactive components.
- Prefer optimized GLB/GLTF models and compressed textures.
- Lazy-load expensive 3D scenes and animation libraries.
- Provide mobile-friendly alternatives for expensive visual effects.
- Respect prefers-reduced-motion accessibility preferences.
- Aim for smooth 60 FPS interactions.
- Avoid unnecessary animations and generic AI-generated layouts.
- Maintain a consistent visual identity throughout the application.
- Test desktop, tablet and mobile layouts.

## This project
- App: `web/` (React + Vite + TypeScript). Run `npm run dev` there; `npm run build` must pass before committing.
- Palette: neutral graphite (#08090B) with turquoise (#4DE8D2) for Jarvis/focus and cyan (#89E8FF) for relationships; warm-white light theme with darker teal. Tokens live in `web/src/index.css`; see DESIGN.md. Never hard-code colours in components.
- Skills: `.claude/skills/` holds the project skills (threejs-design, gsap-animation, motion-design, shader-effects, scroll-storytelling, creative-interactions, 3d-asset-management, responsive-design, performance-optimization) plus vendored ones (frontend-design, impeccable, design-taste-frontend, threejs-*, react-best-practices, web-design-guidelines).
- Data is sample data until Supabase is connected; label it as such.
