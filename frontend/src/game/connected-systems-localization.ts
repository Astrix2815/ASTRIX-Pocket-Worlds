import { getSavedAppLanguage } from './language';
import { getArcadeCopy } from './astrix-arcade-localization';
import { translateNexusCityCopy } from './nexus-city-localization';

const LABELS = [
  ['play-museum-open', 'ASTRIX Museum'],
  ['play-coop-open', 'Co-op activities · 2–8 players'],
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
  const arcadeButton = document.querySelector<HTMLButtonElement>('#play-astrix-arcade-open');
  if (arcadeButton) arcadeButton.textContent = getArcadeCopy(language).openButton;
}

renderConnectedSystemLabels();
window.addEventListener('astrix:play-language', renderConnectedSystemLabels);
document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', renderConnectedSystemLabels);
