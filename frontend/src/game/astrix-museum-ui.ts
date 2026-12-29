import { getAstrixMuseumBridgeClient, getAstrixMuseumPublicClient, linkDiscordAccount, unlinkDiscordAccount } from './auth-client';
import { readPlayerSave, updatePlayerSave } from '../storage/player-save';
import {
  ASTRIX_MUSEUM_GALLERIES,
  buildAstrixMuseumGalleryViews,
  parseAstrixMuseumGalleryState,
  reconcileAstrixMuseumGallery,
  placeAstrixMuseumCurio,
  removeAstrixMuseumCurio,
  type AstrixMuseumGalleryState
} from './astrix-museum-gallery';
import { getAstrixCurioExhibits, type AstrixMuseumSnapshot, type AstrixMuseumPublicView } from './astrix-museum-bridge';
import { getSavedAppLanguage, type AppLanguage } from './language';
import { getMuseumCopy, getMuseumGalleryTitle, localizeMuseumError } from './museum-localization';

const LEGACY_STORAGE_PREFIX = 'astrix:museum-gallery:v1:';

let activeMuseumLanguage: AppLanguage = getSavedAppLanguage();
const museumCopy = () => getMuseumCopy(activeMuseumLanguage);

interface MuseumUiElements {
  dialog: HTMLDialogElement;
  status: HTMLElement;
  rooms: HTMLElement;
  owned: HTMLElement;
  pedestals: HTMLElement;
  account: HTMLElement;
  close: HTMLButtonElement;
  refresh: HTMLButtonElement;
  link: HTMLButtonElement;
  share: HTMLButtonElement;
  revoke: HTMLButtonElement;
  unlink: HTMLButtonElement;
  shareUrl: HTMLInputElement;
}

function element<T extends HTMLElement>(root: ParentNode, selector: string): T | null {
  return root.querySelector<T>(selector);
}

function createButton(label: string, className = 'museum-action'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  return button;
}

function loadLayout(snapshot: AstrixMuseumSnapshot): AstrixMuseumGalleryState | null {
  const save = readPlayerSave(window.localStorage);
  const existing = save.worldSystems.museumGalleryLayouts.find(
    (layout) => layout.accountLinkId === snapshot.accountLinkId
  );
  if (existing) return parseAstrixMuseumGalleryState(existing);

  // Import the previous account-keyed local layout once after the signed Bot
  // snapshot has supplied the matching pseudonymous account identifier.
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_PREFIX + snapshot.accountLinkId);
    if (!raw || raw.length > 32_768) return null;
    const legacy = parseAstrixMuseumGalleryState(JSON.parse(raw));
    if (legacy.accountLinkId !== snapshot.accountLinkId) return null;
    updatePlayerSave(window.localStorage, {
      worldSystems: {
        ...save.worldSystems,
        museumGalleryLayouts: [...save.worldSystems.museumGalleryLayouts, legacy]
      }
    });
    window.localStorage.removeItem(LEGACY_STORAGE_PREFIX + snapshot.accountLinkId);
    return legacy;
  } catch {
    return null;
  }
}

function saveLayout(snapshot: AstrixMuseumSnapshot, state: AstrixMuseumGalleryState): void {
  if (state.accountLinkId !== snapshot.accountLinkId || state.snapshotId !== snapshot.snapshotId) {
    throw new Error('Museum layout cannot be saved against a different ownership snapshot.');
  }
  const save = readPlayerSave(window.localStorage);
  const layouts = [...save.worldSystems.museumGalleryLayouts];
  const index = layouts.findIndex((layout) => layout.accountLinkId === snapshot.accountLinkId);
  if (index >= 0) layouts[index] = state;
  else {
    if (layouts.length >= 8) throw new RangeError('Too many linked ASTRIX Museum layouts in this Player Save.');
    layouts.push(state);
  }
  updatePlayerSave(window.localStorage, {
    worldSystems: { ...save.worldSystems, museumGalleryLayouts: layouts }
  });
  try { window.localStorage.removeItem(LEGACY_STORAGE_PREFIX + snapshot.accountLinkId); }
  catch { /* The v8 Player Save already contains the layout. */ }
}

function mountAstrixMuseumVisitorUi(root: ParentNode): void {
  const token = new URLSearchParams(window.location.search).get("museum-share");
  if (!token) return;
  const dialog = element<HTMLDialogElement>(root, "#play-museum-public-dialog");
  const status = element<HTMLElement>(root, "#play-museum-public-status");
  const galleries = element<HTMLElement>(root, "#play-museum-public-galleries");
  const close = element<HTMLButtonElement>(root, "#play-museum-public-close");
  if (!dialog || !status || !galleries || !close || dialog.dataset.mounted === "true") return;
  dialog.dataset.mounted = "true";
  let view: AstrixMuseumPublicView | null = null;
  const applyCopy = () => {
    const copy = museumCopy();
    const eyebrow = dialog.querySelector<HTMLElement>(".eyebrow");
    const subtitle = dialog.querySelector<HTMLElement>(".play-museum-heading p");
    const title = element<HTMLElement>(dialog, "#play-museum-public-title");
    if (eyebrow) eyebrow.textContent = copy.publicEyebrow;
    if (subtitle) subtitle.textContent = copy.publicSubtitle;
    if (title) title.textContent = copy.title;
    const footnote = dialog.querySelector<HTMLElement>(".play-museum-footnote");
    if (footnote) footnote.textContent = copy.publicFootnote;
    close.setAttribute("aria-label", copy.closePublic);
    if (!view) status.textContent = copy.loadingPublic;
    else render();
  };
  const render = () => {
    if (!view) return;
    const copy = museumCopy();
    status.textContent = copy.publicUpdated(new Date(view.generatedAt).toLocaleString());
    galleries.replaceChildren();
    for (const gallery of view.galleries) {
      const section = document.createElement("section");
      section.className = "play-museum-public-gallery";
      const title = document.createElement("h3");
      title.textContent = getMuseumGalleryTitle(activeMuseumLanguage, gallery.title);
      const exhibits = document.createElement("div");
      exhibits.className = "play-museum-public-exhibits";
      if (gallery.exhibits.length === 0) {
        const empty = document.createElement("p");
        empty.className = "play-museum-public-empty";
        empty.textContent = copy.emptyPublic;
        exhibits.append(empty);
      }
      for (const exhibit of gallery.exhibits) {
        const card = document.createElement("article");
        card.className = "play-museum-public-exhibit";
        const name = document.createElement("strong");
        name.textContent = exhibit.name;
        const pedestal = document.createElement("small");
        pedestal.textContent = copy.pedestal(exhibit.pedestalIndex + 1, exhibit.id);
        card.append(name, pedestal);
        if (exhibit.description) {
          const description = document.createElement("p");
          description.textContent = exhibit.description;
          card.append(description);
        }
        exhibits.append(card);
      }
      section.append(title, exhibits);
      galleries.append(section);
    }
  };
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  if (!dialog.open) dialog.showModal();
  applyCopy();
  const refreshLanguage = () => {
    activeMuseumLanguage = getSavedAppLanguage();
    applyCopy();
  };
  window.addEventListener("astrix:play-language", refreshLanguage);
  document.querySelector<HTMLSelectElement>("#app-language-select")?.addEventListener("change", refreshLanguage);
  void Promise.resolve().then(() => getAstrixMuseumPublicClient().getView(token)).then((fresh) => {
    view = fresh;
    render();
  }).catch((error) => {
    status.textContent = error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().cannotReach;
    status.dataset.state = "error";
    galleries.replaceChildren();
  });
}

export function mountAstrixMuseumUi(root: ParentNode = document): void {
  mountAstrixMuseumVisitorUi(root);
  const dialog = element<HTMLDialogElement>(root, '#play-museum-dialog');
  if (!dialog || dialog.dataset.mounted === 'true') return;
  const status = element<HTMLElement>(dialog, '#play-museum-status');
  const rooms = element<HTMLElement>(dialog, '#play-museum-rooms');
  const owned = element<HTMLElement>(dialog, '#play-museum-owned');
  const pedestals = element<HTMLElement>(dialog, '#play-museum-pedestals');
  const account = element<HTMLElement>(dialog, '#play-museum-account');
  const close = element<HTMLButtonElement>(dialog, '#play-museum-close');
  const refresh = element<HTMLButtonElement>(dialog, '#play-museum-refresh');
  const link = element<HTMLButtonElement>(dialog, '#play-museum-link-discord');
  const share = element<HTMLButtonElement>(dialog, '#play-museum-share');
  const revoke = element<HTMLButtonElement>(dialog, '#play-museum-revoke-share');
  const unlink = element<HTMLButtonElement>(dialog, '#play-museum-unlink-discord');
  const shareUrl = element<HTMLInputElement>(dialog, '#play-museum-share-url');
  if (!status || !rooms || !owned || !pedestals || !account || !close || !refresh || !link || !share || !revoke || !unlink || !shareUrl) return;

  const ui: MuseumUiElements = { dialog, status, rooms, owned, pedestals, account, close, refresh, link, share, revoke, unlink, shareUrl };
  const applyStaticCopy = () => {
    const copy = museumCopy();
    const eyebrow = dialog.querySelector<HTMLElement>(".eyebrow");
    const title = element<HTMLElement>(dialog, "#play-museum-title");
    const galleriesHeading = dialog.querySelector<HTMLElement>('[aria-label="Museum galleries"] h3');
    const ownedSection = dialog.querySelector<HTMLElement>('[aria-label="Owned Curios"]');
    const ownedHeading = ownedSection?.querySelector<HTMLElement>("h3");
    const ownedHelp = ownedSection?.querySelector<HTMLElement>(".play-museum-help");
    const exhibitionHeading = dialog.querySelector<HTMLElement>('[aria-label="Exhibition pedestals"] h3');
    const footnote = dialog.querySelector<HTMLElement>(".play-museum-footnote");
    if (eyebrow) eyebrow.textContent = copy.ownerEyebrow;
    if (title) title.textContent = copy.title;
    if (galleriesHeading) galleriesHeading.textContent = copy.galleries;
    if (ownedHeading) ownedHeading.textContent = copy.owned;
    if (ownedHelp) ownedHelp.textContent = copy.choose;
    if (exhibitionHeading) exhibitionHeading.textContent = copy.exhibition;
    if (footnote) footnote.textContent = copy.ownerFootnote;
    dialog.querySelector<HTMLElement>('[aria-label="Museum galleries"]')?.setAttribute("aria-label", copy.galleries);
    dialog.querySelector<HTMLElement>('[aria-label="Owned Curios"]')?.setAttribute("aria-label", copy.owned);
    dialog.querySelector<HTMLElement>('[aria-label="Exhibition pedestals"]')?.setAttribute("aria-label", copy.exhibition);
    if (!snapshot && !busy) status.textContent = copy.intro;
    account.textContent = snapshot ? copy.linkedAccount(snapshot.accountLinkId.slice(0, 8)) : copy.accountStart;
    close.setAttribute("aria-label", copy.close);
    refresh.textContent = copy.sync;
    link.textContent = copy.link;
    share.textContent = copy.share;
    revoke.textContent = copy.revoke;
    unlink.textContent = copy.unlink;
    shareUrl.setAttribute("aria-label", copy.shareLinkLabel);
  };
  dialog.dataset.mounted = 'true';
  let snapshot: AstrixMuseumSnapshot | null = null;
  let state: AstrixMuseumGalleryState | null = null;
  let selectedRoom = ASTRIX_MUSEUM_GALLERIES[0]?.id ?? '';
  let selectedCurio: string | null = null;
  let busy = false;
  let needsDiscordLink = false;

  const setStatus = (message: string, isError = false) => {
    ui.status.textContent = message;
    ui.status.dataset.state = isError ? 'error' : 'ready';
  };
  const setBusy = (value: boolean) => {
    busy = value;
    ui.refresh.disabled = value;
    ui.link.disabled = value;
    ui.share.disabled = value;
    ui.revoke.disabled = value;
    ui.unlink.disabled = value;
  };

  const render = () => {
    if (!snapshot || !state) return;
    const views = buildAstrixMuseumGalleryViews(snapshot, state);
    const active = views.find((view) => view.definition.id === selectedRoom) ?? views[0];
    if (!active) return;

    ui.rooms.replaceChildren();
    for (const view of views) {
      const button = createButton(
        getMuseumGalleryTitle(activeMuseumLanguage, view.definition.title) + ' · ' + view.displayedCount + '/' + view.definition.capacity,
        'museum-room' + (view.definition.id === active.definition.id ? ' is-active' : '')
      );
      button.setAttribute('aria-pressed', String(view.definition.id === active.definition.id));
      button.addEventListener('click', () => {
        selectedRoom = view.definition.id;
        selectedCurio = null;
        render();
      });
      ui.rooms.append(button);
    }

    ui.owned.replaceChildren();
    const roomOwned = active.ownedItems;
    if (roomOwned.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'museum-empty';
      empty.textContent = museumCopy().noOwned;
      ui.owned.append(empty);
    }
    for (const item of roomOwned) {
      const button = createButton(
        (selectedCurio === item.canonicalId ? '✓ ' : '') + item.name,
        'museum-owned-item' + (selectedCurio === item.canonicalId ? ' is-selected' : '')
      );
      button.setAttribute('aria-pressed', String(selectedCurio === item.canonicalId));
      const meta = document.createElement('small');
      meta.textContent = item.id + ' · ' + museumCopy().ownedTag;
      const wrapper = document.createElement('span');
      wrapper.append(button, meta);
      button.addEventListener('click', () => {
        selectedCurio = selectedCurio === item.canonicalId ? null : item.canonicalId;
        render();
      });
      ui.owned.append(wrapper);
    }

    ui.pedestals.replaceChildren();
    for (let index = 0; index < active.definition.capacity; index += 1) {
      const placement = active.placedItems.find((entry) => entry.pedestalIndex === index);
      if (placement) {
        const card = document.createElement('article');
        card.className = 'museum-pedestal is-occupied';
        const name = document.createElement('strong');
        name.textContent = placement.item.name;
        const id = document.createElement('small');
        id.textContent = museumCopy().pedestal(index + 1, placement.item.id);
        const remove = createButton(museumCopy().remove, 'museum-action museum-remove');
        remove.addEventListener('click', () => {
          if (!snapshot || !state || busy) return;
          try {
            state = removeAstrixMuseumCurio(state, placement.item.canonicalId);
            saveLayout(snapshot, state);
            setStatus(museumCopy().removed);
            render();
          } catch (error) {
            setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().removeError, true);
          }
        });
        card.append(name, id, remove);
        ui.pedestals.append(card);
      } else {
        const button = createButton(
          selectedCurio ? museumCopy().placeSelected : museumCopy().emptyPedestal(index + 1),
          'museum-pedestal'
        );
        button.disabled = !selectedCurio || busy;
        button.addEventListener('click', () => {
          if (!snapshot || !state || !selectedCurio || busy) return;
          try {
            state = placeAstrixMuseumCurio(
              state, snapshot, selectedCurio, active.definition.id, index
            );
            saveLayout(snapshot, state);
            selectedCurio = null;
            setStatus(museumCopy().placed);
            render();
          } catch (error) {
            setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().placeError, true);
          }
        });
        ui.pedestals.append(button);
      }
    }
    ui.account.textContent = museumCopy().linkedAccount(snapshot.accountLinkId.slice(0, 8));
  };

  applyStaticCopy();
  const loadSnapshot = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(museumCopy().connecting);
    try {
      const fresh = await getAstrixMuseumBridgeClient().getSnapshot();
      const previous = loadLayout(fresh);
      state = reconcileAstrixMuseumGallery(previous, fresh);
      snapshot = fresh;
      needsDiscordLink = false;
      selectedCurio = null;
      if (!ASTRIX_MUSEUM_GALLERIES.some((gallery) => gallery.id === selectedRoom)) {
        selectedRoom = ASTRIX_MUSEUM_GALLERIES[0]?.id ?? '';
      }
      saveLayout(fresh, state);
      const total = getAstrixCurioExhibits(fresh).length;
      setStatus(museumCopy().synced(total));
      render();
      ui.share.hidden = false;
      ui.revoke.hidden = false;
      ui.unlink.hidden = false;
    } catch (error) {
      snapshot = null;
      state = null;
      ui.rooms.replaceChildren();
      ui.owned.replaceChildren();
      ui.pedestals.replaceChildren();
      ui.share.hidden = true;
      ui.revoke.hidden = true;
      ui.unlink.hidden = true;
      ui.shareUrl.value = '';
      ui.shareUrl.hidden = true;
      const message = error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().cannotReach;
      setStatus(message, true);
      if (/sign in to Pocket Worlds/i.test(message)) {
        document.querySelector<HTMLDialogElement>('#account-dialog')?.showModal();
      }
      needsDiscordLink = /link.*Discord|Discord account/i.test(message);
      ui.link.hidden = !needsDiscordLink;
      ui.account.textContent = museumCopy().connectAccount;
    } finally {
      setBusy(false);
      ui.link.hidden = !needsDiscordLink;
    }
  };

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  refresh.addEventListener('click', () => void loadSnapshot());
  share.addEventListener("click", async () => {
    if (busy || !snapshot || !state) return;
    setBusy(true);
    setStatus(museumCopy().creating);
    try {
      const result = await getAstrixMuseumBridgeClient().createPublicShare();
      const url = new URL(window.location.origin + window.location.pathname);
      url.searchParams.set("museum-share", result.shareToken);
      ui.shareUrl.value = url.toString();
      ui.shareUrl.hidden = false;
      try { await navigator.clipboard?.writeText(url.toString()); } catch { /* The readonly field remains available for manual copy. */ }
      setStatus(museumCopy().shareCreated(new Date(result.expiresAt).toLocaleString()));
    } catch (error) {
      setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().createError, true);
    } finally {
      setBusy(false);
    }
  });

  revoke.addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    setStatus(museumCopy().revoking);
    try {
      await getAstrixMuseumBridgeClient().revokePublicShare();
      ui.shareUrl.value = "";
      ui.shareUrl.hidden = true;
      setStatus(museumCopy().revoked);
    } catch (error) {
      setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().revokeError, true);
    } finally {
      setBusy(false);
    }
  });

  unlink.addEventListener("click", async () => {
    if (busy) return;
    if (!window.confirm(museumCopy().confirmUnlink)) return;
    setBusy(true);
    setStatus(museumCopy().unlinking);
    try {
      await getAstrixMuseumBridgeClient().revokePublicShare();
      await unlinkDiscordAccount();
      snapshot = null;
      state = null;
      needsDiscordLink = true;
      ui.rooms.replaceChildren();
      ui.owned.replaceChildren();
      ui.pedestals.replaceChildren();
      ui.account.textContent = museumCopy().notLinked;
      ui.share.hidden = true;
      ui.revoke.hidden = true;
      ui.unlink.hidden = true;
      ui.shareUrl.value = "";
      ui.shareUrl.hidden = true;
      ui.link.hidden = false;
      setStatus(museumCopy().unlinked);
    } catch (error) {
      setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().unlinkError, true);
    } finally {
      setBusy(false);
    }
  });

  link.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    setStatus(museumCopy().linking);
    try {
      await linkDiscordAccount();
      setBusy(false);
      setStatus(museumCopy().linked);
      await loadSnapshot();
    } catch (error) {
      setStatus(error instanceof Error ? localizeMuseumError(error.message, activeMuseumLanguage) : museumCopy().linkError, true);
    } finally {
      setBusy(false);
    }
  });

  window.addEventListener('astrix:museum-open', () => {
    if (!dialog.open) dialog.showModal();
    ui.link.hidden = Boolean(snapshot);
    void loadSnapshot();
  });
  const refreshLanguage = () => {
    activeMuseumLanguage = getSavedAppLanguage();
    applyStaticCopy();
    if (snapshot && state) render();
  };
  window.addEventListener("astrix:play-language", refreshLanguage);
  document.querySelector<HTMLSelectElement>("#app-language-select")?.addEventListener("change", refreshLanguage);
  // Keep account controls outside the modal when the bridge is unavailable;
  // users can sign in normally without losing their current Museum context.
}
