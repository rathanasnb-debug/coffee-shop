export const money = n => `$${Number(n || 0).toFixed(2)}`;

export const timeOf = iso => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export function dateTimeOf(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' · ' + timeOf(iso);
}

export const minutesAgo = iso => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));

/** Join class names, skipping falsy values. */
export const cx = (...parts) => parts.filter(Boolean).join(' ');

/** Read a form's named fields into an object (checkboxes -> booleans, data-group checkboxes -> arrays). */
export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') {
      if (el.dataset.group) {
        out[el.dataset.group] ??= [];
        if (el.checked) out[el.dataset.group].push(el.value);
      } else out[el.name] = el.checked;
    } else if (el.type === 'radio') {
      if (el.checked) out[el.name] = el.value;
    } else out[el.name] = el.value;
  }
  return out;
}
