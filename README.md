# ViveWheels Website

ViveWheels is a dependency-free interactive wheel configurator prototype for a real automotive wheel store. It combines a minimal product-sales interface with restrained motorsport atmosphere.

## Experience

1. **Build Studio** — a minimal opening scene with a single `BUILD` entry action.
2. **Configuration Bay** — choose vehicle style, paint, wheel design, wheel color, and wheel diameter.
3. **Laguna Seca Review** — review the configured wheel set and checkout total in a classic California track setting.

The vehicle is rendered as a procedural Canvas model. Wheels are part of that model and are redrawn when their design, color, or diameter changes. They are not images placed over a photographed vehicle.

## Run Locally

```bash
python3 -m http.server 4173
```

Open [http://localhost:4173](http://localhost:4173).

## Project Structure

```text
.
├── index.html                     # Three-stage website structure
├── src/
│   ├── app.js                     # State machine, controls, and Canvas vehicle model
│   └── styles.css                 # Layout, animations, and responsive styling
├── public/assets/
│   ├── scene-build.png            # Opening studio background
│   ├── scene-config.png           # Configuration garage background
│   └── scene-checkout-laguna.png  # Checkout track background
├── .github/workflows/pages.yml    # GitHub Pages deployment
└── design-qa.md                   # Prototype QA record
```

## Important Notes

- This is a frontend prototype with no payment processing or backend.
- The Canvas vehicle is intentionally lightweight and dependency-free.
- A production configurator should use manufacturer-grade glTF or CAD assets for exact vehicle geometry, wheel fitment, brake clearance, and photorealistic materials.

## Deployment

The included GitHub Actions workflow deploys the repository to GitHub Pages whenever `main` is updated.

## License

MIT
