import { getSavedAppLanguage } from './language';
import { translateNexusCityCopy } from './nexus-city-localization';

const LABELS = [
  ['play-museum-open', 'ASTRIX Museum'],
  ['play-coop-open', 'Co-op activities · 2–8 players'],
  ['play-astrix-arcade-open', 'Astral Arcade']
] as const;

function renderConnectedSystemLabels(): void {
  const language = getSavedAppLanguage();
  const group = document.querySelector<HTMLElement>('#play-connected-systems');
  if (group) group.setAttribute('aria-label', translateNexusCityCopy('Connected world systems', language));
  for (const [id, source] of LABELS) {
    const button = document.getElementById(id);
    if (!(button instanceof HTMLButtonElement)) continue;
    button.textContent = translateNexusCityCopy(source, language);
  }
}

renderConnectedSystemLabels();
window.addEventListener('astrix:play-language', renderConnectedSystemLabels);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', renderConnectedSystemLabels);
