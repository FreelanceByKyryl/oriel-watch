# VALDOR Watch Experience (concept project, fictional maison)

A fictional watch collection with a scroll driven 3D experience and a configurator. The bag is stored in the browser. Checkout is a demo.

## Run locally

From the repository root, run:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/` in a browser with WebGL. The collection and shop are at `/collection.html` and `/shop.html`. This checkout needs no build, package install, or external requests to run. Check the home rail and anatomy, then choose a model in the collection and try the shop views, options, and bag.

## Explore the watch

The home page opens on the assembled 3D watch (Aurelia by default). The same model stays on screen throughout the scroll sequence. A studio portrait is used if 3D is unavailable. Scroll to **Anatomy**, or jump there using the section rail or the Movement link. The crystal, bezel, hands, dial, case, movement and caseback separate along the dial axis. Click or tap a part to inspect it. Keyboard users can Tab through the parts and press Enter. Drag to orbit, or use the arrow keys. Use + and − to change magnification. Escape and **Back to anatomy** return to the assembly. Further scrolling carries the camera through the gap behind the dial, down the case axis and through the middle gear. The night view comes into sight beyond the open caseback.

In the shop, choose a view, drag the watch, or select a finish to enter 3D. Side turns the case through 90°. Back exposes the rotor, Anatomy separates the layers, and Lume lowers the lights around the luminous hands and markers. Dial finishes affect the lacquer while preserving the printed and metallic details. The steel option has individual links and the leather strap has a textured surface and lining. The selection is stored locally and carried back to the home page.

## Visual effects (all procedural, no build step)

- **Opening** (`home.js`): white dust is sampled from the real watch meshes, spirals in, and a scan line turns it into the steel watch in the exact hero pose. The wordmark is built from particles too. The film then plays by itself like a video; any wheel, touch or key press hands control back to the scroll.
- **Glossy floor** (`floor-mirror.js`): the watch is mirrored in a black glossy floor in the opening and closing poses. The scene is drawn a second time from a camera mirrored in the floor plane, blurred and faded with distance. Phones get a smaller picture that is refreshed every other frame, and slow machines drop it automatically.
- **Model switch in the shop** (`watch-morph.js`, `shop-scene.js`): the shown watch dissolves into dust from the bottom up, then the next one gathers out of dust. Reduced-motion users get the plain swap.
- **Page transitions** (`models.js`, `style.css`): a black curtain with falling white streaks.
- **Collection thumbnails** (`assets/thumbs/*.webp`): captured from the shop canvas (`shop.html?w=<id>&capture=1`, wait until the dust has settled, crop to 5:6). Recapture them after changing a model.

## Add product assets

Four Draco-compressed, photo-matched VALDOR models are included under `assets/models/`. To replace a model or add photos, add each new deployed path to the set in `assets.js`. The inventory lets the static site distinguish omitted optional assets from files it should request. Include only the files you deployed.

- `assets/models/{abyssal,aurelia,nocturne,sylva}.glb` supplies the four product meshes. The paths are defined in `models.js`. Missing, invalid, or incompatible models use the built-in watch.
- `assets/img/{abyssal,aurelia,nocturne,sylva}.jpg` supplies the primary collection photos. Add `-detail.jpg` for each hover detail and `assets/img/movement.jpg` for the macro strip. Optional `-320.jpg` and `-640.jpg` copies of each image populate the responsive source set. A neutral studio panel stands in for a missing image.
- `assets/hdr/studio.hdr` is the included lighting environment. To replace it, use a Radiance equirectangular HDRI. The site builds a filtered environment map and uses the built-in studio lights while the HDRI loads.

### GLB export

Use glTF 2.0. Orient the front face along positive Z and twelve o'clock along positive Y. Place the case near the origin and make it a distinct part so the viewer can normalize its width. Bake object scales and give each hand a pivot at the watch center with local Z as the rotation axis. Export rigid, separately named parts.

| Layer | Default node names |
| --- | --- |
| Front glass and bezel | `crystal`, `bezel` |
| Clock hands | `hour_hand`, `minute_hand`, `second_hand` |
| Dial and body | `dial`, `case` |
| Mechanism and rear | `movement`, `caseback` |
| Optional moving parts | `rotor`, `balance`, nodes beginning with `gear` inside `movement` |
| Optional strap variants | `bracelet`, `leather_strap` |

Edit `NODE_NAMES` at the top of `watch.js` for different exporter names. Matching ignores case and separators. A GLB missing required parts logs the unmatched part keys and exported node names before falling back. For both strap options on a GLB, export both variants. Keep dial graphics, lume, and tintable dial surfaces in separate materials. Name luminous materials with `lume` or `luminova`. Export steel and gold with metallic PBR materials, ceramic with a dielectric clearcoat, and leather with its normal map. The loader preserves authored glTF material extensions and supplies sapphire transmission on the crystal if needed. Draco and Basis/KTX2 decoders are included.

## Credits and licenses

- **Studio Small 03** by Greg Zaal, distributed by [Poly Haven](https://polyhaven.com/a/studio_small_03) under [CC0](https://polyhaven.com/license). The included 1K Radiance copy comes from [pmndrs/drei-assets](https://github.com/pmndrs/drei-assets/blob/master/hdri/studio_small_03_1k.hdr).
- [Three.js 0.160.1](https://www.npmjs.com/package/three/v/0.160.1) and its addons are MIT licensed. See `vendor/three/LICENSE`.
- [Draco](https://github.com/google/draco) and [Basis Universal](https://github.com/BinomialLLC/basis_universal) are Apache 2.0 licensed. Their license files are beside the decoders.
- [Bodoni Moda](https://fontsource.org/fonts/bodoni-moda) and [Manrope](https://fontsource.org/fonts/manrope) are distributed by Fontsource under the SIL Open Font License. See `vendor/fonts/` for the notices.
- The four bundled GLBs are VALDOR reconstructions derived from the existing product photographs and the original project geometry in commit `7089773`. They include individually named watch parts, hand pivots, gear ratios, strap hinges and material roles. The runtime can rebuild the watch if a download fails.
- The Aurelia 3D dial uses project-drawn minute divisions, a date aperture and a 1536 px print mask in `assets/materials/dials/aurelia-print.png`. The lettering uses rasterized DejaVu Serif and Sans. [DejaVu font license](https://dejavu-fonts.github.io/License.html)
- The VALDOR favicon, 3D reconstruction, gear train, procedural metal finishes and lume are project artwork. The internal construction is an interpretation of the first revision’s ORI-01 movement. Original CAD and rear photographs for the photographed watches were not supplied.

### Studio photography

The locally served watch photographs come from the [Bedimcode watch gallery, revision 1fd7cf6](https://github.com/bedimcode/responsive-watches-website/tree/1fd7cf6e6489db6aba7398a6606a12a8b9a9d2f5/assets/img). The source repository does not identify the photographer or specify a photo license. Confirm image rights before commercial reuse.

| Local image family | Original source |
| --- | --- |
| Studio portrait and movement detail | home.png |
| Abyssal | featured1.png |
| Aurelia | new3.png |
| Nocturne | new1.png |
| Sylva | new2.png |

The original portraits are bundled as transparent WebP and collection JPEGs. The dial and leather textures under `assets/materials/` are derived from each corresponding photograph. The dial images have their static hands removed so that the raised hands can follow local time. Each grayscale mask identifies the portions of that dial that accept a new finish. The embedded photo-derived surfaces have the same rights status as their source photos. The original opening portraits retain their photographed dial markings.

The steel option in the opening portrait uses a mesh swatch from [watches-2.png, Bedimcode](https://github.com/bedimcode/responsive-watches-website-2/blob/3eb2285a05801940a3a76cb3652088aadc85cd7a/assets/img/watches-2.png). In the 3D view the bracelet has separate links.
