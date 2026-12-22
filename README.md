# LCCF HPC XR - AR SuperCity

AR SuperCity is a web-based augmented reality (AR) experience that teaches people how supercomputers work. Point your phone at an image to bring up an interactive 3D model, then learn what the part does by comparing it to something you'd find in a city.

It runs in a mobile web browser with no app to install. It is built with TypeScript and the 8th Wall framework, and was developed at the [Texas Advanced Computing Center (TACC)](https://tacc.utexas.edu) for the Leadership-Class Computing Facility (LCCF).

**[Live demo](https://tacc.github.io/lccf-hpc-xr/)** (open on a phone) | **[Publication](https://manifold.open.umn.edu/read/ar-supercity-an-augmented-reality-experience-for-learning-about-supercomputers/section/fc9e13bf-81e0-40ee-accc-cf7d94feb2aa)** | **[Images to scan](#images-to-scan)**

## Screenshots

| Start screen | How to explore | Viewing a component | Credits |
|:---:|:---:|:---:|:---:|
| <img src="images/screenshots/supercity-splash-screen.jpg" width="200" alt="Start screen with a Get Started button"> | <img src="images/screenshots/supercity-help-screen.jpg" width="200" alt="Help screen listing five steps: scan, spin, resize, listen, move on"> | <img src="images/screenshots/supercity-model-example.jpg" width="200" alt="3D model of the Grace Hopper Superchip above its information card, with on-screen controls"> | <img src="images/screenshots/supercity-credits.jpg" width="200" alt="Credits screen listing the project team"> |

## How It Works

1. **Scan:** Point your camera at a SuperCity image to open its card.
2. **Spin:** Drag the 3D model to turn it around.
3. **Resize:** Use **-** and **+** to make the card smaller or bigger.
4. **Listen:** Tap the speaker panel, or use **Prev** and **Next**, to play the narration and read along.
5. **Move on:** Scan another image to switch cards, or tap **Close**.

Tap **Help** at any time to see these steps in the app.

There are 12 images to scan: 6 supercomputer components, each paired with a city analogy.

| Component | City analogy |
|---|---|
| Heat Sink | Air Conditioning |
| InfiniBand | Express Delivery System |
| M.2 Storage | Library |
| Motherboard | Roads & Power Grid |
| Riser Card | Elevators |
| Grace Hopper Superchip | Government Officials (Mayor & Architect) |

## Getting Started with Further Development

### Requirements

- [Node.js](https://nodejs.org/) 22.9.0 or later
- npm 10.5.0 or later
- A phone with a camera, for testing AR

### Install and run

```bash
git clone https://github.com/TACC/lccf-hpc-xr.git
cd lccf-hpc-xr
npm install
npm run serve
```

Open the URL shown in the terminal (usually `http://localhost:8080`). Desktop browsers are only useful for checking that the app loads. AR needs a phone.

### Test on a phone

Camera access requires HTTPS, so use [ngrok](https://ngrok.com/download) to create a secure link to your local server.

1. Install ngrok. On macOS with Homebrew:
   ```bash
   brew install ngrok
   ```
2. Create a free ngrok account, copy [your authtoken](https://dashboard.ngrok.com/get-started/your-authtoken), and add it once:
   ```bash
   ngrok config add-authtoken <YOUR_TOKEN>
   ```
3. With `npm run serve` still running, open a second terminal and run:
   ```bash
   ngrok http 8080
   ```
4. Open the HTTPS address ngrok gives you on your phone. It should end in `.ngrok-free.dev`. Other domains must be added to `allowedHosts` in `config/webpack.config.js`.
5. Tap **Get Started**, allow camera access, and scan one of the [images below](#images-to-scan).

## Build and Deploy

```bash
npm run build
```

This creates a production build in `dist/`, which can be hosted on any static web server.

Every push to `main` also builds and deploys the app to GitHub Pages through `.github/workflows/static.yml`.

## Project Structure

```text
.github/workflows/    GitHub Pages deployment
config/               Webpack and build configuration
external/             8th Wall runtime and XR engine
image-targets/        Image target data used for AR tracking
images/               Images to scan and README screenshots
src/
  .expanse.json       AR scene graph and component hierarchy
  app.js              Loads the image targets
  index.html          Page entry point
  assets/             3D models, audio, and images
  scripts/            Interaction logic and UI
```

Key files in `src/scripts/`:

| File | Purpose |
|---|---|
| `scan-lock.ts` | Opens, positions, resizes, switches, and closes cards |
| `card-controls.ts` | Close, resize, and Prev / Next buttons |
| `play-audio.ts` | Narration playback |
| `narration-content.ts` | Narration text for each component and analogy |
| `unified-input-controller.ts` | Tells taps on the speaker panel apart from drags on the model |
| `object-rotation-controls.ts` | Drag-to-rotate for 3D models |
| `help-overlay.ts`, `interaction-hints.ts` | Help screen and on-screen hints |
| `splash-screen.ts`, `credits.ts` | Start and credits screens |
| `events.ts`, `overlay-ui.ts`, `scene-utils.ts`, `vector-math.ts` | Shared helpers |

## Images to Scan

Show an image on another screen or print it, then scan it with your phone. Click an image to open it full size.

| Supercomputer component | City analogy |
|:---:|:---:|
| **Heat Sink**<br><img src="images/heat_sink.png" width="360" alt="Heat sink"> | **Air Conditioning**<br><img src="images/heat_sink_analogy.png" width="360" alt="Air conditioning"> |
| **InfiniBand**<br><img src="images/infiniband.png" width="360" alt="InfiniBand card"> | **Express Delivery System**<br><img src="images/infiniband_analogy.png" width="360" alt="Express delivery system"> |
| **M.2 Storage**<br><img src="images/m2.png" width="360" alt="M.2 storage"> | **Library**<br><img src="images/m2_analogy.png" width="360" alt="Library"> |
| **Motherboard**<br><img src="images/motherboard.png" width="360" alt="Motherboard"> | **Roads & Power Grid**<br><img src="images/motherboard_analogy.png" width="360" alt="Roads and power grid"> |
| **Riser Card**<br><img src="images/riser_card.png" width="360" alt="Riser card"> | **Elevators**<br><img src="images/riser_card_analogy.png" width="360" alt="Elevators"> |
| **Grace Hopper Superchip**<br><img src="images/grace_hopper.png" width="360" alt="Grace Hopper Superchip"> | **Government Officials**<br><img src="images/grace_hopper_analogy.png" width="360" alt="Government officials"> |

## Publication

This project is described in an extended abstract in the *Meaningful XR Proceedings*, 2026:

> Andrew Solis, MJ Johns, Sanika Goyal, Jo Wozniak, Ayon Das, Pascal Garcia, Karen Heckel, Minjoo Jang, Imelda Ishiekwene, and Tyler Henry. 2026. [AR SuperCity: An Augmented Reality Experience for Learning About SuperComputers](https://manifold.open.umn.edu/read/ar-supercity-an-augmented-reality-experience-for-learning-about-supercomputers/section/fc9e13bf-81e0-40ee-accc-cf7d94feb2aa). *Meaningful XR Proceedings*.

The app has changed since the abstract was written, so some interactions may differ.


## Project Team

| Name | Role | Contact |
|---|---|---|
| Andrew Solis | Principal Investigator | [asolis@tacc.utexas.edu](mailto:asolis@tacc.utexas.edu) |
| MJ Johns | Senior UX Researcher | [mjjohnsdesigner.com](https://mjjohnsdesigner.com) |
| Jo Wozniak | RESA IV | [TACC staff page](https://tacc.utexas.edu/about/staff-directory/jo-wozniak) |
| Ayon Das | Software Engineer | [LinkedIn](https://linkedin.com/in/ayon-saneel-das) |
| Karen Heckel | Software Engineer | [LinkedIn](https://linkedin.com/in/karen-heckel) |
| Sanika Goyal | Experience Design Lead | [sanikagoyal.com](https://sanikagoyal.com) |
| Gloria Jang | Junior Visual / Experience Designer | [LinkedIn](https://linkedin.com/in/minjoo-jang-056223243) |
| Imelda Ishiekwene | UX Designer | |
| Pascal R Garcia | Contributor | |
| Tyler Henry | Contributor | |
| Dawn Hunter | Contributor | |

## Acknowledgments

This project is supported by the National Science Foundation.

Music by [Eric Matyas](https://www.soundimage.org). [Low Poly Sci-Fi Cyberpunk City](https://www.fab.com/listings/c2ed30b1-8c40-4124-8c1e-08856766f4b3) and [Low Poly Sci-Fi Cyberpunk Interior](https://www.fab.com/listings/cb26b3c1-5ff4-4c48-9f31-c96c0dba4cfa) by JustCreate (licensed).