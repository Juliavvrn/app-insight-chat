# Homepage scenes

- The homepage parcel scene uses Three.js, React Three Fiber and the `3d-game` skill; read that skill before rendering or performance changes. Keep browser-only scenes lazy and client-only, and homepage styles scoped to `.klientender-landing`. Why: preserve SSR and the existing cabinet's styling.
