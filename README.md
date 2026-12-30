# DREAM — Phase 1: The World Foundation

An immersive, interactive 3D digital art environment inspired by the Brooklyn Bridge, Lower Manhattan, and the East River at golden hour.

> **Phase 1 Scope:** Establishes the complete navigable 3D world — real-world proportioned Brooklyn Bridge architecture, golden-hour atmospheric lighting, animated East River water, Lower Manhattan skyline, smooth Discover camera controls, and a minimal exhibition interface. The **DREAM** installation itself belongs to Phase 2 and is intentionally not implemented yet.

---

## Features Implemented

- **Brooklyn Bridge (USGS 3DEP LiDAR GLB):** Real-world scale (`1 unit = 1 meter`, 486.2 m main span, 83 m twin Gothic stone towers, four main cables, suspenders, diagonal stays, trusses, deck, and anchorages), grounded with granite tower caissons, approach viaducts, waterfront bulkheads, flagpoles, and subtle warm roadway lanterns.
- **Golden-Hour Atmospheric Environment:** Custom GLSL Rayleigh/Mie sky dome with layered sunlit cirrus clouds, solar disk/glow, procedural Drei `<Lightformer>` IBL (no external HDR dependency), directional sunlight with PCF shadows fitted to the bridge span, dusk fill lighting, and scene-level golden exponential fog.
- **Manhattan Skyline & Waterfront Context:** Hand-composed Lower Manhattan hero silhouettes (including tapered, setback, and pyramid crowns inspired by One WTC, 30 Park Place, Woolworth, 8 Spruce Street, and 40 Wall Street), distant curving Midtown horizon haze, and DUMBO/Brooklyn brick waterfront buildings using `InstancedMesh` and procedural PBR curtain-wall facade textures (albedo, emissive lit windows, roughness masks).
- **East River Shader:** Lightweight GPU-animated custom GLSL water shader with gentle multi-directional ripples, Fresnel sky reflection, sun specular reflection path aligned to the setting sun, soft ambient occlusion beneath the bridge deck and towers, warm deck-lamp shimmer, and horizon haze blending.
- **Discover Camera System:** Smooth damped OrbitControls for mouse drag, scroll zoom, touch drag, and pinch-to-zoom; sensible polar and distance limits; collision push-out envelopes preventing clipping through towers, anchorages, roadway deck, or below the water surface; GSAP-powered smooth Reset View (`R` key or button); responsive desktop & mobile portrait presets; extensible `CameraMode` router prepared for Phase 3 Free Roam mode.
- **Minimal Exhibition UI:** Quiet ivory-and-gold typography (`DREAM`), subtle mode indicator (`Discover`), understated explore instruction, hairline Reset View button, and loading progress screen with graceful fade-out.

---

## Tech Stack

- **React 18** + **TypeScript 5** + **Vite 6**
- **Three.js** (`0.170`)
- **React Three Fiber** (`@react-three/fiber` `8.17`)
- **@react-three/drei** (`9.122`)
- **GSAP** (`3.12`)
- **CSS** (minimal custom styling, zero UI framework bloat)

---

## Project Structure

```text
├── public/
│   └── models/
│       └── brooklyn-bridge.glb      # CC0 Brooklyn Bridge (USGS 3DEP LiDAR)
├── src/
│   ├── components/
│   │   ├── camera/
│   │   │   ├── cameraConfig.ts      # Desktop & mobile presets, CameraMode types
│   │   │   ├── CameraControls.tsx   # Extensible mode router (Discover / future Free Roam)
│   │   │   └── DiscoverCamera.tsx   # Damped orbit, bridge collision safety, GSAP reset
│   │   ├── experience/
│   │   │   ├── Bridge.tsx           # GLB bridge loader, alignment, caissons, lamps, viaducts
│   │   │   ├── Environment.tsx      # Golden-hour GLSL sky dome + procedural Lightformer IBL
│   │   │   ├── Experience.tsx       # R3F Canvas, tone mapping, fog, WebGL fallback
│   │   │   ├── Lighting.tsx         # Sun key light + shadows, dusk fill, hemisphere bounce
│   │   │   ├── River.tsx            # Custom GLSL animated East River shader
│   │   │   └── Skyline.tsx          # Hero Lower Manhattan towers + InstancedMesh infill
│   │   └── interface/
│   │       ├── ExperienceUI.tsx     # Minimal title, mode badge, explore hint, reset
│   │       ├── LoadingScreen.tsx    # Progress screen tracking GLB initialization
│   │       └── ResetView.tsx        # Hairline reset-camera button
│   ├── hooks/
│   │   └── useIsMobile.ts           # Responsive device/touch/orientation hook
│   ├── styles/
│   │   └── index.css                # Exhibition theme & responsive layout
│   ├── utils/
│   │   ├── sceneConstants.ts        # Measured bridge coordinates, sun vector, exclusions
│   │   └── textures.ts              # Procedural PBR facade & stone canvas textures
│   ├── App.tsx                      # Root state, error boundary, R shortcut
│   └── main.tsx                     # Application entry point
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Running Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`).

To create a production build:

```bash
npm run build
npm run preview
```

**Controls:**
- **Desktop:** Drag to orbit · Scroll to zoom · Press `R` or click **Reset View** to restore the initial panoramic composition.
- **Mobile / Touch:** Drag to orbit · Pinch to zoom · Tap **Reset View**.

---

## Asset Credits & Licensing

| Asset | Source | Author / Notes | License |
| --- | --- | --- | --- |
| `public/models/brooklyn-bridge.glb` | [3D Model Repository (`3dmr=118`)](https://3dmr.eu/api/model/118) | `ysimonx` — modelled in SolidCraft from **USGS 3DEP LiDAR** data (New York City). Embedded PBR materials (`Granit et calcaire`, `Acier peint — Brooklyn Bridge Tan`). | **CC0 1.0 Universal (Public Domain)** |
| `public/models/one-world-trade.glb` | [3D Model Repository (`3dmr=109`)](https://3dmr.eu/api/model/109) | `ysimonx` — modelled in SolidCraft from **USGS 3DEP LiDAR** data (New York City). | **CC0 1.0 Universal (Public Domain)** |
| `public/models/empire-state.glb` | [3D Model Repository (`3dmr=106`)](https://3dmr.eu/api/model/106) | `ysimonx` — modelled in SolidCraft from **USGS 3DEP LiDAR** data (New York City). | **CC0 1.0 Universal (Public Domain)** |
| `public/models/chrysler-building.glb` | [3D Model Repository (`3dmr=116`)](https://3dmr.eu/api/model/116) | `ysimonx` — modelled in SolidCraft from **USGS 3DEP LiDAR** data (New York City). | **CC0 1.0 Universal (Public Domain)** |
| Embedded PBR textures (`Plaster001`, `Metal027`) | [ambientCG](https://ambientcg.com/) | Bundled inside `brooklyn-bridge.glb` | **CC0 1.0 Universal (Public Domain)** |
| Skyline facade & stone textures | Procedural CanvasTextures | Generated at runtime in `src/utils/textures.ts` | Project code |
| Golden-hour sky & East River shaders | Custom GLSL | Implemented in `Environment.tsx` & `River.tsx` | Project code |

---

## Phase 2 Readiness

The world foundation is structured so **Phase 2 (the DREAM installation)** can be mounted directly as a sibling component inside `<Canvas>` (in `Experience.tsx`) using the exact real-world meter coordinates exported from `src/utils/sceneConstants.ts` (`BRIDGE_METRICS`):

- Main span centerlines: `manhattanTowerX = -243.1`, `brooklynTowerX = +243.1` (`486.2 m` span)
- Tower apex height: `83.0 m`
- Bridge deck centerline: `getDeckY(x)` / `getDeckCenterZ(x)`
- Camera architecture: `CameraControls.tsx` already routes by `CameraMode`, ready for Phase 3 Free Roam mode without rewriting the scene.
