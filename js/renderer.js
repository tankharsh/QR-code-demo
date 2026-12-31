const Renderer = (() => {
  const QUIET_ZONE = 4;
  const LOGO_RATIO = 0.2;
  const CORNER_RADIUS = 0.3;

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  function encode(text, ecc) {
    const code = qrcode(0, ecc);
    code.addData(text);
    code.make();
    return code;
  }

  function isFinder(row, col, count) {
    return (row < 7 && col < 7) || (row < 7 && col >= count - 7) || (row >= count - 7 && col < 7);
  }

  function forEachDark(code, callback) {
    const count = code.getModuleCount();
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (code.isDark(row, col)) callback(row, col, isFinder(row, col, count));
      }
    }
  }

  function logoLayout(count) {
    const size = count * LOGO_RATIO;
    return { size, box: size + 2, center: count / 2 };
  }

  function drawCanvas(canvas, code, { size, fg, bg, pattern, logo }) {
    const count = code.getModuleCount();
    const cell = Math.floor(size / (count + QUIET_ZONE * 2));
    const offset = Math.floor((size - cell * count) / 2);
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.height = size;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = fg;
    forEachDark(code, (row, col, finder) => {
      const x = offset + col * cell;
      const y = offset + row * cell;
      if (pattern === 'rounded' && !finder) {
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, cell * CORNER_RADIUS);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, cell, cell);
      }
    });

    if (logo) {
      const layout = logoLayout(count);
      const place = (width) => [offset + (layout.center - width / 2) * cell, width * cell];
      const [boxStart, boxSize] = place(layout.box);
      const [logoStart, logoSize] = place(layout.size);
      ctx.fillStyle = bg;
      ctx.fillRect(boxStart, boxStart, boxSize, boxSize);
      ctx.drawImage(logo, logoStart, logoStart, logoSize, logoSize);
    }
  }

  function toSvg(code, { size, fg, bg, pattern, logo }) {
    const count = code.getModuleCount();
    const total = count + QUIET_ZONE * 2;
    let path = '';
    forEachDark(code, (row, col, finder) => {
      const x = col + QUIET_ZONE;
      const y = row + QUIET_ZONE;
      if (pattern === 'rounded' && !finder) {
        const r = CORNER_RADIUS;
        const side = 1 - 2 * r;
        path += `M${x + r} ${y}h${side}a${r} ${r} 0 0 1 ${r} ${r}v${side}a${r} ${r} 0 0 1 ${-r} ${r}` +
          `h${-side}a${r} ${r} 0 0 1 ${-r} ${-r}v${-side}a${r} ${r} 0 0 1 ${r} ${-r}z`;
      } else {
        path += `M${x} ${y}h1v1h-1z`;
      }
    });

    let logoMarkup = '';
    if (logo) {
      const layout = logoLayout(count);
      const start = (width) => QUIET_ZONE + layout.center - width / 2;
      logoMarkup =
        `<rect x="${start(layout.box)}" y="${start(layout.box)}" width="${layout.box}" height="${layout.box}" fill="${bg}"/>` +
        `<image x="${start(layout.size)}" y="${start(layout.size)}" width="${layout.size}" height="${layout.size}" href="${logo.toDataURL('image/png')}"/>`;
    }

    const rendering = pattern === 'rounded' ? 'geometricPrecision' : 'crispEdges';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}">` +
      `<rect width="${total}" height="${total}" fill="${bg}"/>` +
      `<path d="${path}" fill="${fg}" shape-rendering="${rendering}"/>${logoMarkup}</svg>`;
  }

  return { encode, drawCanvas, toSvg };
})();
