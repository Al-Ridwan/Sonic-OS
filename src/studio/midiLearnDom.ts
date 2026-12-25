import { armMidiLearn, registerLearnControl } from './midiLearn';

export interface ScannedControl {
  id: string;
  label: string;
  min: number;
  max: number;
  kind: 'range' | 'select' | 'checkbox' | 'number';
  group: string;
}

export function groupForControl(id: string, kind: ScannedControl['kind']): string {
  if (id.startsWith('mixer.')) return 'Mixer';
  if (id.startsWith('synth.') || id.startsWith('fx.')) return 'Synth & FX';
  if (kind === 'select') return 'Menus';
  if (kind === 'checkbox') return 'Toggles';
  if (kind === 'number') return 'Number fields';
  return 'Sliders';
}

const ATTR = 'data-midi-learn-id';
const catalog = new Map<string, ScannedControl>();

export function getLearnableCatalog(): ScannedControl[] {
  return Array.from(catalog.values());
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'control';
}

function labelFor(el: HTMLElement, index: number): string {
  const aria = el.getAttribute('aria-label') || el.getAttribute('title');
  if (aria) return aria;
  if (el instanceof HTMLSelectElement) {
    const nearby = el.previousElementSibling?.textContent?.trim();
    if (nearby && nearby.length < 40) return nearby;
    return `Menu ${index + 1}`;
  }
  const parentLabel = el.closest('label')?.childNodes[0]?.textContent?.trim()
    || el.closest('label')?.querySelector('span')?.textContent?.trim();
  if (parentLabel) return parentLabel.replace(/\s+/g, ' ').slice(0, 48);
  const prev = el.previousElementSibling?.textContent?.trim();
  if (prev && prev.length < 40) return prev.slice(0, 48);
  return `Control ${index + 1}`;
}

function nativeSetValue(el: HTMLInputElement | HTMLSelectElement, value: string): void {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function nativeSetChecked(el: HTMLInputElement, checked: boolean): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')?.set;
  setter?.call(el, checked);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function kindOf(el: HTMLInputElement | HTMLSelectElement): ScannedControl['kind'] {
  if (el instanceof HTMLSelectElement) return 'select';
  if (el.type === 'checkbox') return 'checkbox';
  if (el.type === 'number') return 'number';
  return 'range';
}

function rangeOf(el: HTMLInputElement | HTMLSelectElement): { min: number; max: number } {
  if (el instanceof HTMLSelectElement) {
    return { min: 0, max: Math.max(0, el.options.length - 1) };
  }
  if (el.type === 'checkbox') return { min: 0, max: 1 };
  return { min: Number(el.min || 0), max: Number(el.max || (el.type === 'number' ? 100 : 1)) };
}

export function scanLearnableControls(root: ParentNode = document): ScannedControl[] {
  const nodes = Array.from(
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      'input[type="range"], input[type="checkbox"], input[type="number"], select'
    )
  );
  const used = new Set<string>();
  const tab = typeof window === 'undefined' ? 'home' : window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';

  return nodes.map((el, index) => {
    const label = labelFor(el, index);
    let id = el.getAttribute(ATTR) || '';
    if (!id || used.has(id)) {
      id = `${tab}:${slug(label)}:${index}`;
      el.setAttribute(ATTR, id);
    }
    used.add(id);
    const { min, max } = rangeOf(el);
    registerLearnControl(id, min, max);
    el.oncontextmenu = ev => {
      ev.preventDefault();
      armMidiLearn(id);
    };
    const kind = kindOf(el);
    const scanned = { id, label, min, max, kind, group: groupForControl(id, kind) };
    catalog.set(id, scanned);
    return scanned;
  });
}

export function applyLearnedValue(controlId: string, value: number): void {
  const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(`[${ATTR}="${CSS.escape(controlId)}"]`);
  if (!el) return;
  if (el instanceof HTMLSelectElement) {
    const idx = Math.round(Math.max(0, Math.min(el.options.length - 1, value)));
    nativeSetValue(el, el.options[idx]?.value ?? el.value);
    return;
  }
  if (el.type === 'checkbox') {
    nativeSetChecked(el, value >= 0.5);
    return;
  }
  nativeSetValue(el, String(value));
}
