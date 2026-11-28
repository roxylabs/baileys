/**
 * HTML Mini App support built on the existing AIRich transport.
 *
 * NOTE: HTML is rendered by the WhatsApp client. Only send HTML you control;
 * trustedSources is metadata for the client and is not an HTML sanitizer.
 */

const DEFAULT_MAX_HTML_BYTES = 100 * 1024;

const makeLayout = (primitive) => ({
  view_model: {
    primitive,
    __typename: 'GenAISingleLayoutViewModel'
  }
});

/**
 * Build an AIRich HTML primitive section.
 *
 * @param {string} html Complete HTML document or HTML fragment.
 * @param {{ trustedSources?: string[] }} options
 */
export function htmlSection(html, { trustedSources = [] } = {}) {
  if (typeof html !== 'string' || !html.trim()) {
    throw new TypeError('htmlSection: html must be a non-empty string');
  }
  if (!Array.isArray(trustedSources) || !trustedSources.every(item => typeof item === 'string')) {
    throw new TypeError('htmlSection: trustedSources must be an array of strings');
  }

  return makeLayout({
    payload: html,
    trusted_sources: [...new Set(trustedSources)],
    __typename: 'GenAIaeacdsnwHtmlPrimitive'
  });
}

/**
 * Validate basic input requirements. This does not sanitize HTML or JavaScript.
 *
 * @param {string} html
 * @param {{ trustedSources?: string[], maxBytes?: number }} options
 */
export function checkHtmlApp(html, { trustedSources = [], maxBytes = DEFAULT_MAX_HTML_BYTES } = {}) {
  const errors = [];
  const warnings = [];

  if (typeof html !== 'string' || !html.trim()) {
    errors.push('HTML harus berupa string dan tidak boleh kosong.');
  } else {
    const bytes = Buffer.byteLength(html, 'utf8');
    if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
      errors.push('maxBytes harus berupa angka positif.');
    } else if (bytes > maxBytes) {
      errors.push(`Ukuran HTML melewati batas ${maxBytes} byte (saat ini ${bytes} byte).`);
    }

    if (!/<html[\s>]/i.test(html) && !/<body[\s>]/i.test(html)) {
      warnings.push('HTML tidak terlihat seperti dokumen lengkap; fragmen tetap dapat dicoba.');
    }
    if (/<script[\s>]/i.test(html) || /\son[a-z]+\s*=/i.test(html)) {
      warnings.push('HTML memuat JavaScript/event handler. Pastikan kode berasal dari sumber tepercaya.');
    }
    if (/https?:\\/\\//i.test(html) && !/<meta[^>]+content=["'][^"']*upgrade-insecure-requests/i.test(html)) {
      warnings.push('HTML memuat URL eksternal; pastikan domain yang diperlukan diizinkan oleh klien.');
    }
  }

  if (!Array.isArray(trustedSources) || !trustedSources.every(item => typeof item === 'string')) {
    errors.push('trustedSources harus berupa array string.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    bytes: typeof html === 'string' ? Buffer.byteLength(html, 'utf8') : 0
  };
}

/**
 * Send an HTML Mini App as an AIRich message.
 *
 * @param {object} sock Baileys socket after makeHelper(sock) has been applied.
 * @param {string} jid Recipient JID.
 * @param {string} html HTML document or fragment.
 * @param {{ title?: string, label?: string, footer?: string, forwarded?: boolean, trustedSources?: string[], quoted?: object, contextInfo?: object, maxBytes?: number }} options
 */
export async function sendHtmlApp(sock, jid, html, options = {}) {
  if (!sock || typeof sock.createAIRich !== 'function') {
    throw new TypeError('sendHtmlApp: socket harus sudah dipasangi makeHelper() dan mendukung createAIRich().');
  }
  if (typeof jid !== 'string' || !jid.trim()) {
    throw new TypeError('sendHtmlApp: jid harus berupa string JID yang valid.');
  }

  const {
    title = 'HTML Mini App',
    label = 'Buka aplikasi interaktif',
    footer,
    forwarded,
    contextInfo = {},
    trustedSources = [],
    maxBytes = DEFAULT_MAX_HTML_BYTES,
    ...sendOptions
  } = options;

  const validation = checkHtmlApp(html, { trustedSources, maxBytes });
  if (!validation.valid) {
    throw new TypeError(`sendHtmlApp: ${validation.errors.join(' ')}`);
  }

  const builder = sock.createAIRich({
    title,
    ...(footer !== undefined ? { footer } : {}),
    ...(forwarded !== undefined ? { forwarded } : {}),
    contextInfo
  });

  // sendAIRich currently reads public metadata keys from the builder.\n  builder.title = title;\n  if (footer !== undefined) builder.footer = footer;\n  if (forwarded !== undefined) builder.forwarded = forwarded;\n  if (Object.keys(contextInfo).length) builder.contextInfo = contextInfo;\n\n  // The text submessage is a readable fallback for clients that cannot render HTML.
  builder._submessages.push({
    messageType: 2,
    messageText: String(label || 'Buka aplikasi interaktif')
  });
  builder._sections.push(htmlSection(html, { trustedSources }));

  return await builder.send(jid, sendOptions);
}
