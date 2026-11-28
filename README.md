# ORIEL Watch Experience

A fictional watch collection with a scroll driven 3D experience and a configurator. The bag is stored in the browser. Checkout is a demo.

## Run locally

From the repository root, run:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/` in a browser with WebGL. The collection and shop are at `/collection.html` and `/shop.html`. This checkout needs no build, package install, or external requests to run. Check the home rail and anatomy, then choose a model in the collection and try the shop views, options, and bag.

## Add product assets

Add each deployed path to the set in `assets.js`. The inventory lets the static site distinguish omitted optional assets from files it should request. Include only the files you deployed.

- `assets/models/{abyssal,aurelia,nocturne,sylva}.glb` supplies the four product meshes. The paths are defined in `models.js`. Missing, invalid, or incompatible models use the built-in watch.
- `assets/img/{abyssal,aurelia,nocturne,sylva}.jpg` supplies the primary collection photos. Add `-detail.jpg` for each alternate angle and `assets/img/movement.jpg` for the macro strip. Optional `-320.jpg` and `-640.jpg` copies of each image populate the responsive source set. Dark panels stand in for missing images.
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
- The ORIEL favicon and procedural geometry and textures are project artwork. The 3D watches are interactive ORIEL designs. The studio and collection photographs are editorial references, so their dials and straps can differ from the configurator.

### Studio photography

The locally served watch photographs come from the [Bedimcode watch gallery, revision 1fd7cf6](https://github.com/bedimcode/responsive-watches-website/tree/1fd7cf6e6489db6aba7398a6606a12a8b9a9d2f5/assets/img). The source repository does not identify the photographer or specify a photo license. Confirm image rights before commercial reuse.

| Local image family | Original source |
| --- | --- |
| Studio portrait and movement detail | home.png |
| Abyssal | featured1.png |
| Aurelia | new3.png |
| Nocturne | new1.png |
| Sylva | new2.png |

Detail images are crops of the same photographs. Product photos are bundled as JPEG and transparent WebP. The home and shop animate the original photos. The shop has Front, Side, Back, Anatomy and Lume modes. Side is an angled photo preview. Back shows a movement reference because the studio shots do not include rear views. Anatomy separates crops of the original photo. The steel mesh option composites a swatch of [watches-2.png](https://github.com/bedimcode/responsive-watches-website-2/blob/3eb2285a05801940a3a76cb3652088aadc85cd7a/assets/img/watches-2.png) onto the original strap silhouette. Selected watch, dial and strap carry over to the home page.
