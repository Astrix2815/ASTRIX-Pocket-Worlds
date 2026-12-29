import { getAstrixMuseumBridgeClient, getAstrixMuseumPublicVisitorShare, linkDiscordAccount, unlinkDiscordAccount } from './auth-client';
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
import { getAstrixCurioExhibits, type AstrixMuseumSnapshot } from './astrix-museum-bridge';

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
  if (!status || !rooms || !owned || !pedestals || !account || !close || !refresh || !link ||
      !unlink || !sharePanel || !share || !shareStatus || !shareCreated || !shareList) return;

  const ui: MuseumUiElements = {
    dialog, status, rooms, owned, pedestals, account, close, refresh, link,
    unlink, sharePanel, share, shareStatus, shareCreated, shareList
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
    ui.unlink.disabled = value;
    ui.share.disabled = value;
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
        title.textContent = 'Visitor link · ' + item.shareId.slice(0, 8);
        const meta = document.createElement('small');
        const expired = Date.parse(item.expiresAt) <= Date.now();
        meta.textContent = item.revokedAt
          ? 'Revoked ' + new Date(item.revokedAt).toLocaleString()
          : expired
            ? 'Expired ' + new Date(item.expiresAt).toLocaleString()
            : 'Expires ' + new Date(item.expiresAt).toLocaleString();
        details.append(title, meta);
        row.append(details);
        if (!item.revokedAt && !expired) {
          const revoke = createButton('Revoke', 'museum-action museum-remove');
          revoke.addEventListener('click', async () => {
            if (busy) return;
            setBusy(true);
            try {
              await getAstrixMuseumBridgeClient().revokePublicShare(item.shareId);
              ui.shareStatus.textContent = 'Visitor link revoked.';
              await renderShareList();
            } catch (error) {
              ui.shareStatus.textContent = error instanceof Error ? error.message : 'Could not revoke this link.';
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
        empty.textContent = 'No public visitor links yet.';
        ui.shareList.append(empty);
      }
    } catch (error) {
      ui.shareStatus.textContent = error instanceof Error ? error.message : 'Visitor links could not be loaded.';
    }
  };

  const createVisitorLink = async () => {
    if (!snapshot || !state || busy) return;
    setBusy(true);
    ui.shareStatus.textContent = 'Checking the current ASTRIX collection and creating a visitor link…';
    ui.shareCreated.replaceChildren();
    try {
      const placements = state.placements.map((placement) => ({
        canonicalId: placement.canonicalId,
        galleryId: placement.galleryId,
        pedestalIndex: placement.pedestalIndex
      }));
      const created = await getAstrixMuseumBridgeClient().createPublicShare(placements);
      const url = new URL(window.location.href);
      url.searchParams.set('museum-share', created.token);
      const anchor = document.createElement('a');
      anchor.href = url.toString();
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.referrerPolicy = 'no-referrer';
      anchor.textContent = 'Open read-only visitor view · expires ' + new Date(created.expiresAt).toLocaleDateString();
      const copy = createButton('Copy visitor link', 'museum-action');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url.toString());
          ui.shareStatus.textContent = 'Visitor link copied. Anyone with this link can view the selected Curios until it expires or is revoked.';
        } catch {
          ui.shareStatus.textContent = 'Clipboard access is unavailable. Open the visitor link and copy its address.';
        }
      });
      ui.shareCreated.append(anchor, copy);
      ui.shareStatus.textContent = 'Read-only visitor link created. It expires after seven days and can be revoked here.';
      await renderShareList();
    } catch (error) {
      ui.shareStatus.textContent = error instanceof Error ? error.message : 'Could not create a visitor link.';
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
        view.definition.title + ' · ' + view.displayedCount + '/' + view.definition.capacity,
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
      empty.textContent = 'No Curios from this collection are owned on the linked ASTRIX account yet.';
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
        id.textContent = 'Pedestal ' + (index + 1) + ' · ' + placement.item.id;
        const remove = createButton('Remove display', 'museum-action museum-remove');
        remove.addEventListener('click', () => {
          if (!snapshot || !state || busy) return;
          try {
            state = removeAstrixMuseumCurio(state, placement.item.canonicalId);
            saveLayout(snapshot, state);
            setStatus('Removed from display. Your ASTRIX collection ownership is unchanged.');
            render();
          } catch (error) {
            setStatus(error instanceof Error ? error.message : 'Could not remove this exhibit.', true);
          }
        });
        card.append(name, id, remove);
        ui.pedestals.append(card);
      } else {
        const button = createButton(
          selectedCurio ? 'Place selected Curio' : 'Empty pedestal ' + (index + 1),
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
            setStatus('Curio placed. This changes only your Pocket Worlds display layout.');
            render();
          } catch (error) {
            setStatus(error instanceof Error ? error.message : 'Could not place this Curio.', true);
          }
        });
        ui.pedestals.append(button);
      }
    }
    ui.account.textContent = 'Linked ASTRIX account · ' + snapshot.accountLinkId.slice(0, 8);
  };

  const loadSnapshot = async () => {
    if (busy) return;
    setBusy(true);
    setStatus('Connecting to the ASTRIX Curio archive…');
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
      setStatus('Collection synced · ' + total + ' owned Curios across six galleries.');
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
      const message = error instanceof Error ? error.message : 'The ASTRIX Museum could not be reached.';
      setStatus(message, true);
      if (/sign in to Pocket Worlds/i.test(message)) {
        document.querySelector<HTMLDialogElement>('#account-dialog')?.showModal();
      }
      needsDiscordLink = /link.*Discord|Discord account/i.test(message);
      ui.link.hidden = !needsDiscordLink;
      ui.account.textContent = 'Connect your Pocket Worlds account to your ASTRIX Discord account.';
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
    setStatus('Opening Discord account linking…');
    try {
      await linkDiscordAccount();
      setBusy(false);
      setStatus('Discord account linked. Refreshing the Museum…');
      await loadSnapshot();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not link the Discord account.', true);
    } finally {
      setBusy(false);
    }
  });
  share.addEventListener('click', () => void createVisitorLink());
  unlink.addEventListener('click', async () => {
    if (busy || !window.confirm('Revoke every public Museum link and unlink Discord? You will need another sign-in method to keep access to this Pocket Worlds account.')) return;
    setBusy(true);
    setStatus('Revoking visitor links before unlinking Discord…');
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
      ui.account.textContent = 'Discord unlinked. ' + revoked + ' public visitor link(s) revoked.';
      setStatus('Discord account unlinked. Your ASTRIX collection remains unchanged.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Discord could not be unlinked.', true);
    } finally {
      setBusy(false);
    }
  });

  const visitorDialog = element<HTMLDialogElement>(root, '#play-museum-visitor-dialog');
  const visitorStatus = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-status');
  const visitorTitle = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-title');
  const visitorExpiry = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-expiry');
  const visitorGalleries = element<HTMLElement>(visitorDialog ?? root, '#play-museum-visitor-galleries');
  const visitorClose = element<HTMLButtonElement>(visitorDialog ?? root, '#play-museum-visitor-close');
  visitorClose?.addEventListener('click', () => visitorDialog?.close());
  visitorDialog?.addEventListener('click', (event) => { if (event.target === visitorDialog) visitorDialog.close(); });

  const loadVisitorShare = async (token: string) => {
    if (!visitorDialog || !visitorStatus || !visitorGalleries) return;
    visitorDialog.showModal();
    visitorStatus.textContent = 'Loading the owner’s read-only Curio display…';
    visitorGalleries.replaceChildren();
    try {
      const publicView = await getAstrixMuseumPublicVisitorShare(token);
      if (visitorTitle) visitorTitle.textContent = publicView.title;
      if (visitorExpiry) visitorExpiry.textContent = 'Visitor link expires ' + new Date(publicView.expiresAt).toLocaleString();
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
          empty.textContent = 'No Curios are displayed in this gallery.';
          grid.append(empty);
        }
        for (const item of gallery.items) {
          const card = document.createElement('article');
          card.className = 'play-museum-visitor-item';
          const pedestal = document.createElement('small');
          pedestal.textContent = 'Pedestal ' + (item.pedestalIndex + 1);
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
      visitorStatus.textContent = 'Read-only public display · ' + publicView.galleries.reduce((total, gallery) => total + gallery.items.length, 0) + ' Curios.';
    } catch (error) {
      visitorStatus.textContent = error instanceof Error ? error.message : 'This Museum visitor link is unavailable.';
      visitorStatus.dataset.state = 'error';
    } finally {
      const clean = new URL(window.location.href);
      clean.searchParams.delete('museum-share');
      window.history.replaceState({}, '', clean.pathname + clean.search + clean.hash);
    }
  };
  const visitorToken = new URL(window.location.href).searchParams.get('museum-share');
  if (visitorToken) void loadVisitorShare(visitorToken);

  window.addEventListener('astrix:museum-open', () => {
    if (!dialog.open) dialog.showModal();
    ui.link.hidden = Boolean(snapshot);
    void loadSnapshot();
  });
  // Keep account controls outside the modal when the bridge is unavailable;
  // users can sign in normally without losing their current Museum context.
}
