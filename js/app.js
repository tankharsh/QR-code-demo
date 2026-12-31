(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('qr-form');
  const canvas = $('canvas');

  let code = null;
  let logo = null;
  let logoRequest = 0;

  const selectedType = () => form.elements.type.value;

  function showMessage(text = '', isError = false) {
    $('message').textContent = text;
    $('message').classList.toggle('error', isError);
  }

  function renderOptions() {
    return {
      size: Number($('size').value),
      fg: $('fg').value,
      bg: $('bg').value,
      pattern: $('pattern').value,
      logo,
    };
  }

  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function colorWarning({ fg, bg }) {
    const dark = luminance(fg);
    const light = luminance(bg);
    if (dark > light) return 'Some phones cannot scan a light code on a dark background. Try swapping the colors.';
    if ((light + 0.05) / (dark + 0.05) < 4) return 'These colors are too similar to scan reliably. Use a darker code color.';
    return '';
  }

  function encodePayload(payload) {
    try {
      return Renderer.encode(payload, logo ? 'H' : $('ecc').value);
    } catch {
      throw new Error(logo
        ? 'This is too much for one QR code. Shorten it or remove the logo.'
        : 'This is too much for one QR code. Shorten it or lower the damage tolerance.');
    }
  }

  function update() {
    const type = selectedType();
    document.querySelectorAll('.fields').forEach((group) => {
      group.hidden = group.dataset.type !== type;
    });
    $('wifi-password-field').hidden = $('wifi-security').value === 'nopass';
    $('ecc').disabled = Boolean(logo);
    $('logo-hint').hidden = !logo;

    code = null;
    showMessage();
    try {
      const payload = Payload.build(type, (id) => $(id).value, (id) => $(id).checked);
      if (payload) {
        code = encodePayload(payload);
        const options = renderOptions();
        Renderer.drawCanvas(canvas, code, options);
        const warning = colorWarning(options);
        showMessage(warning, Boolean(warning));
      }
    } catch (error) {
      code = null;
      showMessage(error.message, true);
    }

    canvas.hidden = !code;
    $('empty').hidden = Boolean(code);
    $('download').disabled = !code;
    $('copy').disabled = !code;
  }

  const canvasBlob = (type) => new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), type, 0.95);
  });

  async function download() {
    if (!code) return;
    const format = $('format').value;
    const filename = `qr-${selectedType()}.${format}`;
    try {
      const blob = format === 'svg'
        ? new Blob([Renderer.toSvg(code, renderOptions())], { type: 'image/svg+xml' })
        : await canvasBlob(format === 'jpg' ? 'image/jpeg' : 'image/png');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      showMessage(`Download started: ${filename}`);
    } catch {
      showMessage('The image could not be created. Try a smaller size.', true);
    }
  }

  async function copyImage() {
    if (!code) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': canvasBlob('image/png') })]);
      showMessage('Image copied.');
    } catch {
      showMessage('This browser blocked copying. Use Download instead.', true);
    }
  }

  function clearLogo() {
    logoRequest++;
    logo = null;
    $('logo').value = '';
  }

  async function loadLogo() {
    const file = $('logo').files[0];
    const request = ++logoRequest;
    logo = null;
    let failed = false;
    if (file) {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        if (request !== logoRequest) return;
        const square = document.createElement('canvas');
        square.width = square.height = 512;
        const scale = 512 / Math.max(image.naturalWidth, image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        square.getContext('2d').drawImage(image, (512 - width) / 2, (512 - height) / 2, width, height);
        logo = square;
      } catch {
        if (request !== logoRequest) return;
        $('logo').value = '';
        failed = true;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    update();
    if (failed) showMessage('That logo could not be opened. Use a PNG, JPG or WebP image.', true);
  }

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', (event) => {
    if (event.target.id !== 'logo') update();
  });
  $('logo').addEventListener('change', loadLogo);
  $('remove-logo').addEventListener('click', () => { clearLogo(); update(); });
  $('clear-all').addEventListener('click', () => { form.reset(); clearLogo(); update(); });
  $('size').addEventListener('change', update);
  $('download').addEventListener('click', download);
  $('copy').addEventListener('click', copyImage);

  update();
})();
