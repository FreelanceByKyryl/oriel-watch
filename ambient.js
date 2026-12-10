/* Light, cheap page life: a pointer-following glow and a spotlight on collection cards. */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.body;
  let tx = innerWidth / 2, ty = innerHeight * .25, x = tx, y = ty, raf = 0;
  const tick = () => {
    x += (tx - x) * .12; y += (ty - y) * .12;
    root.style.setProperty('--mx', x.toFixed(1) + 'px');
    root.style.setProperty('--my', y.toFixed(1) + 'px');
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(tick) : 0;
  };
  addEventListener('pointermove', event => {
    tx = event.clientX; ty = event.clientY;
    if (!raf) raf = requestAnimationFrame(tick);
    const photo = event.target.closest?.('.col .photo');
    if (photo) {
      const box = photo.getBoundingClientRect();
      photo.style.setProperty('--px', ((event.clientX - box.left) / box.width * 100).toFixed(1) + '%');
      photo.style.setProperty('--py', ((event.clientY - box.top) / box.height * 100).toFixed(1) + '%');
    }
  }, {passive: true});
})();
