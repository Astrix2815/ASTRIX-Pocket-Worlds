import { getAstrixMuseumBridgeClient, getAstrixMuseumPublicVisitorShare, getPlayerSaveCloudClient, isOnlineAccountConfigured, linkDiscordAccount, unlinkDiscordAccount } from './auth-client';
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
import { getAstrixCurioExhibits, getAstrixMuseumVisitorTokenFromUrl, clearAstrixMuseumVisitorTokenFromUrl, type AstrixMuseumSnapshot } from './astrix-museum-bridge';
import { getSavedAppLanguage } from './language';
import { getMuseumCopy, getMuseumGalleryTitle, localizeMuseumError } from './museum-localization';
import { syncAstrixMuseumGalleryLayoutToCloud } from './nexus-museum-cloud-sync';

const LEGACY_STORAGE_PREFIX = 'astrix:museum-gallery:v1:';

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
  unlink: HTMLButtonElement;
  sharePanel: HTMLElement;
  share: HTMLButtonElement;
  shareStatus: HTMLElement;
  shareCreated: HTMLElement;
  shareList: HTMLElement;
  cloudSync: HTMLButtonElement;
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

export function mountAstrixMuseumUi(root: ParentNode = document): void {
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
  const unlink = element<HTMLButtonElement>(dialog, '#play-museum-unlink-discord');
  const sharePanel = element<HTMLElement>(dialog, '#play-museum-share-panel');
  const share = element<HTMLButtonElement>(dialog, '#play-museum-create-share');
  const shareStatus = element<HTMLElement>(dialog, '#play-museum-share-status');
  const shareCreated = element<HTMLElement>(dialog, '#play-museum-share-created');
  const shareList = element<HTMLElement>(dialog, '#play-museum-share-list');
  const cloudSync = element<HTMLButtonElement>(dialog, '#play-museum-cloud-sync');
  if (!status || !rooms || !owned || !pedestals || !account || !close || !refresh || !link ||
      !unlink || !sharePanel || !share || !shareStatus || !shareCreated || !shareList || !cloudSync) return;

  const ui: MuseumUiElements = {
    dialog, status, rooms, owned, pedestals, account, close, refresh, link,
    unlink, sharePanel, share, shareStatus, shareCreated, shareList, cloudSync
  };
  dialog.dataset.mounted = 'true';
  const copy = () => getMuseumCopy(getSavedAppLanguage());
  const translateError = (error: unknown) => localizeMuseumError(error instanceof Error ? error.message : copy().cannotReach, getSavedAppLanguage());
  const museumTitle = element<HTMLElement>(dialog, '#play-museum-title');
  const museumAccount = element<HTMLElement>(dialog, '#play-museum-account');
  const ownerEyebrow = element<HTMLElement>(dialog, '#play-museum-owner-eyebrow');
  const sectionTitles = dialog.querySelectorAll<HTMLElement>('.play-museum-section h3');
  const chooseHelp = element<HTMLElement>(dialog, '#play-museum-choose-help');
  const ownerFootnote = element<HTMLElement>(dialog, '#play-museum-owner-footnote');
  const shareTitle = element<HTMLElement>(dialog, '#play-museum-share-title');
  const shareHelp = element<HTMLElement>(dialog, '#play-museum-share-help');
  const visitorTitle = element<HTMLElement>(root, '#play-museum-visitor-title');
  let visitorPublicTitle: string | null = null;
  const visitorEyebrow = element<HTMLElement>(root, '#play-museum-visitor-eyebrow');
  const visitorSubtitle = element<HTMLElement>(root, '#play-museum-visitor-subtitle');
  const visitorFootnote = element<HTMLElement>(root, '#play-museum-visitor-footnote');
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
    ui.unlink.disabled = value;
    ui.share.disabled = value;
    ui.cloudSync.disabled = value;
  };

  const renderShareList = async () => {
    ui.shareList.replaceChildren();
    try {
      const shares = await getAstrixMuseumBridgeClient().listPublicShares();
      for (const item of shares) {
        const row = document.createElement('article');
        row.className = 'play-museum-share-row';
        const details = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = copy().shareLinkLabel + ' · ' + item.shareId.slice(0, 8);
        const meta = document.createElement('small');
        const expired = Date.parse(item.expiresAt) <= Date.now();
        meta.textContent = item.revokedAt
          ? copy().revoked + ' · ' + new Date(item.revokedAt).toLocaleString()
          : expired
            ? copy().expired + ' · ' + new Date(item.expiresAt).toLocaleString()
            : copy().shareCreated(new Date(item.expiresAt).toLocaleString());
        details.append(title, meta);
        row.append(details);
        if (!item.revokedAt && !expired) {
          const revoke = createButton(copy().revoke, 'museum-action museum-remove');
          revoke.addEventListener('click', async () => {
            if (busy) return;
            setBusy(true);
            try {
              await getAstrixMuseumBridgeClient().revokePublicShare(item.shareId);
              ui.shareStatus.textContent = copy().revoked;
              await renderShareList();
            } catch (error) {
              ui.shareStatus.textContent = error instanceof Error ? error.message : copy().revokeError;
            } finally {
              setBusy(false);
            }
          });
          row.append(revoke);
        }
        ui.shareList.append(row);
      }
      if (shares.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'museum-empty';
        empty.textContent = copy().noShares;
        ui.shareList.append(empty);
      }
    } catch (error) {
      ui.shareStatus.textContent = error instanceof Error ? error.message : copy().revokeError;
    }
  };

  const pushCurrentLayoutToCloud = async () => {
    if (!snapshot || !state) throw new Error(copy().cannotReach);
    if (!isOnlineAccountConfigured()) throw new Error(copy().layoutSyncUnavailable);
    return syncAstrixMuseumGalleryLayoutToCloud(
      getPlayerSaveCloudClient(),
      readPlayerSave(window.localStorage),
      state
    );
  };

  const createVisitorLink = async () => {
    if (!snapshot || !state || busy) return;
    setBusy(true);
    ui.shareStatus.textContent = copy().syncingLayout;
    ui.shareCreated.replaceChildren();
    try {
      const synced = await pushCurrentLayoutToCloud();
      setStatus(copy().layoutSynced(synced.version));
      ui.shareStatus.textContent = copy().creating;
      const placements = state.placements.map((placement) => ({
        canonicalId: placement.canonicalId,
        galleryId: placement.galleryId,
        pedestalIndex: placement.pedestalIndex
      }));
      const created = await getAstrixMuseumBridgeClient().createPublicShare(placements);
      const url = new URL(window.location.href);
      // Keep the bearer token in the URL fragment: fragments are not sent in
      // HTTP requests, proxy access logs or Referer headers.
      const shareFragment = new URLSearchParams(url.hash.replace(/^#/, ''));
      shareFragment.set('museum-share', created.token);
      url.hash = shareFragment.toString();
      const anchor = document.createElement('a');
      anchor.href = url.toString();
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.referrerPolicy = 'no-referrer';
      anchor.textContent = copy().shareCreated(new Date(created.expiresAt).toLocaleDateString());
      const copyButton = createButton(copy().share, 'museum-action');
      copyButton.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url.toString());
          ui.shareStatus.textContent = copy().shareCreated(new Date(created.expiresAt).toLocaleDateString());
        } catch {
          ui.shareStatus.textContent = copy().createError;
        }
      });
      ui.shareCreated.append(anchor, copyButton);
      ui.shareStatus.textContent = copy().shareCreated(new Date(created.expiresAt).toLocaleDateString());
      await renderShareList();
    } catch (error) {
      ui.shareStatus.textContent = error instanceof Error ? error.message : copy().createError;
    } finally {
      setBusy(false);
    }
  };

  const render = () => {
    if (!snapshot || !state) return;
    const views = buildAstrixMuseumGalleryViews(snapshot, state);
    const active = views.find((view) => view.definition.id === selectedRoom) ?? views[0];
    if (!active) return;

    ui.rooms.replaceChildren();
    for (const view of views) {
      const button = createButton(
        getMuseumGalleryTitle(getSavedAppLanguage(), view.definition.title) + ' · ' + view.displayedCount + '/' + view.definition.capacity,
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
      empty.textContent = copy().noOwned;
      ui.owned.append(empty);
    }
    for (const item of roomOwned) {
      const button = createButton(
        (selectedCurio === item.canonicalId ? '✓ ' : '') + item.name,
        'museum-owned-item' + (selectedCurio === item.canonicalId ? ' is-selected' : '')
      );
      button.setAttribute('aria-pressed', String(selectedCurio === item.canonicalId));
      const meta = document.createElement('small');
      meta.textContent = item.id + ' · owned';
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
        id.textContent = copy().pedestal(index + 1, placement.item.id);
        const remove = createButton(copy().remove, 'museum-action museum-remove');
        remove.addEventListener('click', () => {
          if (!snapshot || !state || busy) return;
          try {
            state = removeAstrixMuseumCurio(state, placement.item.canonicalId);
            saveLayout(snapshot, state);
            setStatus(copy().removed);
            render();
          } catch (error) {
            setStatus(error instanceof Error ? error.message : copy().removeError, true);
          }
        });
        card.append(name, id, remove);
        ui.pedestals.append(card);
      } else {
        const button = createButton(
          selectedCurio ? copy().placeSelected : copy().emptyPedestal(index + 1),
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
            setStatus(copy().placed);
            render();
          } catch (error) {
            setStatus(error instanceof Error ? error.message : copy().placeError, true);
          }
        });
        ui.pedestals.append(button);
      }
    }
    ui.account.textContent = copy().linkedAccount(snapshot.accountLinkId.slice(0, 8));
  };

  const loadSnapshot = async () => {
    if (busy) return;
    setBusy(true);
    setStatus(copy().connecting);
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
      setStatus(copy().synced(total));
      ui.link.hidden = true;
      ui.unlink.hidden = false;
      ui.sharePanel.hidden = false;
      render();
      ui.shareStatus.textContent = '';
      void renderShareList();
    } catch (error) {
      snapshot = null;
      state = null;
      ui.rooms.replaceChildren();
      ui.owned.replaceChildren();
      ui.pedestals.replaceChildren();
      ui.unlink.hidden = true;
      ui.sharePanel.hidden = true;
      ui.shareCreated.replaceChildren();
      const message = translateError(error);
      setStatus(message, true);
      if (/sign in to Pocket Worlds/i.test(message)) {
        document.querySelector<HTMLDialogElement>('#account-dialog')?.showModal();
      }
      needsDiscordLink = /link.*Discord|Discord account/i.test(message);
      ui.link.hidden = !needsDiscordLink;
      ui.account.textContent = copy().connectAccount;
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
  link.addEventListener('click', async () => {
    if (busy) return;
    setBusy(true);
    setStatus(copy().linking);
    try {
      await linkDiscordAccount();
      setBusy(false);
      setStatus(copy().linked);
      await loadSnapshot();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : copy().linkError, true);
    } finally {
      setBusy(false);
    }
  });
  share.addEventListener('click', () => void createVisitorLink());
  cloudSync.addEventListener('click', async () => {
    if (busy || !snapshot || !state) return;
    setBusy(true);
    setStatus(copy().syncingLayout);
    try {
      const synced = await pushCurrentLayoutToCloud();
      setStatus(copy().layoutSynced(synced.version));
    } catch (error) {
      setStatus(copy().layoutSyncFailed + ' ' + (error instanceof Error ? error.message : copy().cannotReach), true);
    } finally {
      setBusy(false);
    }
  });
  unlink.addEventListener('click', async () => {
    if (busy || !window.confirm(copy().confirmUnlink)) return;
    setBusy(true);
    setStatus(copy().unlinking);
    try {
      const revoked = await unlinkDiscordAccount();
      snapshot = null;
      state = null;
      selectedCurio = null;
      ui.rooms.replaceChildren();
      ui.owned.replaceChildren();
      ui.pedestals.replaceChildren();
      ui.shareList.replaceChildren();
      ui.shareCreated.replaceChildren();
      ui.sharePanel.hidden = true;
      ui.unlink.hidden = true;
      ui.link.hidden = true;
      ui.account.textContent = copy().unlinked + ' (' + String(revoked) + ')';
      setStatus(copy().unlinked);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : copy().unlinkError, true);
    } finally {
      setBusy(false);
    }
  });

  const visitorDialog = element<HTMLDialogElement>(root, '#play-museum-visitor-dialog');
  const visitorStatus = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-status');

  const visitorExpiry = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-expiry');
  const visitorGalleries = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-galleries');
  const visitorClose = element<HTMLButtonElement>(visitorDialog ?? root, '#play-museum-visitor-close');
  visitorClose?.addEventListener('click', () => visitorDialog?.close());
  visitorDialog?.addEventListener('click', (event) => { if (event.target === visitorDialog) visitorDialog.close(); });

  const loadVisitorShare = async (token: string) => {
    if (!visitorDialog || !visitorStatus || !visitorGalleries) return;
    visitorDialog.showModal();
    visitorStatus.textContent = copy().loadingPublic;
    visitorGalleries.replaceChildren();
    try {
      const publicView = await getAstrixMuseumPublicVisitorShare(token);
      visitorPublicTitle = publicView.title;
      if (visitorTitle) visitorTitle.textContent = publicView.title;
      if (visitorExpiry) visitorExpiry.textContent = copy().publicUpdated(new Date(publicView.expiresAt).toLocaleString());
      for (const gallery of publicView.galleries) {
        const section = document.createElement('section');
        section.className = 'play-museum-visitor-gallery';
        const heading = document.createElement('h3');
        heading.textContent = gallery.title;
        const grid = document.createElement('div');
        grid.className = 'play-museum-visitor-items';
        if (gallery.items.length === 0) {
          const empty = document.createElement('p');
          empty.className = 'museum-empty';
          empty.textContent = copy().emptyPublic;
          grid.append(empty);
        }
        for (const item of gallery.items) {
          const card = document.createElement('article');
          card.className = 'play-museum-visitor-item';
          const pedestal = document.createElement('small');
          pedestal.textContent = copy().pedestal(item.pedestalIndex + 1, item.id);
          const name = document.createElement('strong');
          name.textContent = item.name;
          const description = document.createElement('p');
          description.textContent = item.description;
          card.append(pedestal, name, description);
          grid.append(card);
        }
        section.append(heading, grid);
        visitorGalleries.append(section);
      }
      visitorStatus.textContent = copy().publicSubtitle + ' · ' + String(publicView.galleries.reduce((total, gallery) => total + gallery.items.length, 0));
    } catch (error) {
      visitorStatus.textContent = error instanceof Error ? error.message : copy().cannotReach;
      visitorStatus.dataset.state = 'error';
    } finally {
      const clean = clearAstrixMuseumVisitorTokenFromUrl(new URL(window.location.href));
      window.history.replaceState({}, '', clean.pathname + clean.search + clean.hash);
    }
  };
  const applyMuseumLanguage = () => {
    const localized = copy();
    if (museumTitle) museumTitle.textContent = localized.title;
    if (museumAccount && !snapshot) museumAccount.textContent = localized.accountStart;
    if (ownerEyebrow) ownerEyebrow.textContent = localized.ownerEyebrow;
    if (sectionTitles[0]) sectionTitles[0].textContent = localized.galleries;
    if (sectionTitles[1]) sectionTitles[1].textContent = localized.owned;
    if (sectionTitles[2]) sectionTitles[2].textContent = localized.exhibition;
    if (chooseHelp) chooseHelp.textContent = localized.choose;
    if (ownerFootnote) ownerFootnote.textContent = localized.ownerFootnote;
    if (shareTitle) shareTitle.textContent = localized.shareLinkLabel;
    if (shareHelp) shareHelp.textContent = localized.publicFootnote;
    close.setAttribute('aria-label', localized.close);
    refresh.textContent = localized.sync;
    link.textContent = localized.link;
    unlink.textContent = localized.unlink;
    share.textContent = localized.share;
    cloudSync.textContent = localized.openCloudSync;
    if (visitorTitle) visitorTitle.textContent = visitorPublicTitle ?? localized.title;
    if (visitorEyebrow) visitorEyebrow.textContent = localized.publicEyebrow;
    if (visitorSubtitle) visitorSubtitle.textContent = localized.publicSubtitle;
    if (visitorFootnote) visitorFootnote.textContent = localized.publicFootnote;
    const visitorClose = element<HTMLButtonElement>(visitorDialog ?? root, '#play-museum-visitor-close');
    visitorClose?.setAttribute('aria-label', localized.closePublic);
    if (dialog.open && snapshot && state) render();
  };
  applyMuseumLanguage();
  window.addEventListener('astrix:play-language', applyMuseumLanguage);
  document.querySelector<HTMLSelectElement>('#app-language-select')?.addEventListener('change', applyMuseumLanguage);
  root.querySelector<HTMLButtonElement>('#play-museum-open')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('astrix:museum-open'));
  });
  const visitorToken = getAstrixMuseumVisitorTokenFromUrl(new URL(window.location.href));
  if (visitorToken) void loadVisitorShare(visitorToken);

  window.addEventListener('astrix:museum-open', () => {
    if (!dialog.open) dialog.showModal();
    ui.link.hidden = Boolean(snapshot);
    void loadSnapshot();
  });
  // Keep account controls outside the modal when the bridge is unavailable;
  // users can sign in normally without losing their current Museum context.
}
