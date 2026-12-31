const Payload = (() => {
  const escapeWifi = (value) => value.replace(/([\\;,:"])/g, '\\$1');
  const escapeVcard = (value) =>
    value.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

  function normalizeUrl(value) {
    const input = value.trim();
    if (!input) return '';
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`;
    let url;
    try {
      url = new URL(candidate);
    } catch {
      throw new Error('Enter a valid link, such as example.com.');
    }
    if (/^https?:$/.test(url.protocol) && !/[.:]/.test(url.hostname) && url.hostname !== 'localhost') {
      throw new Error('This link looks incomplete. Try something like example.com.');
    }
    return candidate;
  }

  function normalizePhone(value) {
    const input = value.trim();
    if (!input) return '';
    const digits = input.replace(/\D/g, '');
    if (!/^\+?[\d\s().-]+$/.test(input) || digits.length < 3 || digits.length > 15) {
      throw new Error('Enter a valid phone number.');
    }
    return (input.startsWith('+') ? '+' : '') + digits;
  }

  function normalizeEmail(value) {
    const input = value.trim();
    if (input && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(input)) {
      throw new Error('Enter a valid email address.');
    }
    return input;
  }

  const builders = {
    url: (get) => normalizeUrl(get('url')),

    text: (get) => (get('text').trim() ? get('text') : ''),

    wifi(get, isChecked) {
      const ssid = get('wifi-ssid');
      const security = get('wifi-security');
      const password = get('wifi-password');
      if (!ssid) return '';
      if (security !== 'nopass' && !password) {
        throw new Error('Enter the WiFi password, or choose "No password".');
      }
      const passwordPart = security === 'nopass' ? '' : `P:${escapeWifi(password)};`;
      const hiddenPart = isChecked('wifi-hidden') ? 'H:true;' : '';
      return `WIFI:T:${security};S:${escapeWifi(ssid)};${passwordPart}${hiddenPart};`;
    },

    whatsapp(get) {
      const phone = normalizePhone(get('wa-phone')).replace('+', '');
      if (!phone) return '';
      if (phone.length < 8 || phone.startsWith('0')) {
        throw new Error('Start the number with its country code, such as +91.');
      }
      const message = get('wa-message').trim();
      return `https://wa.me/${phone}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
    },

    email(get) {
      const to = normalizeEmail(get('email-to'));
      if (!to) return '';
      const query = [['subject', get('email-subject')], ['body', get('email-body')]]
        .filter(([, value]) => value.trim())
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
      return `mailto:${to}${query ? `?${query}` : ''}`;
    },

    phone(get) {
      const phone = normalizePhone(get('phone'));
      return phone && `tel:${phone}`;
    },

    contact(get) {
      const first = get('c-first').trim();
      const last = get('c-last').trim();
      if (!first && !last) return '';
      const phone = normalizePhone(get('c-phone'));
      const email = normalizeEmail(get('c-email'));
      const company = get('c-company').trim();
      const website = normalizeUrl(get('c-website'));
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escapeVcard(last)};${escapeVcard(first)};;;`,
        `FN:${escapeVcard([first, last].filter(Boolean).join(' '))}`,
        company && `ORG:${escapeVcard(company)}`,
        phone && `TEL;TYPE=CELL:${phone}`,
        email && `EMAIL:${email}`,
        website && `URL:${website}`,
        'END:VCARD',
      ].filter(Boolean).join('\r\n');
    },
  };

  return {
    build: (type, get, isChecked) => builders[type](get, isChecked),
  };
})();
