import type { AppLanguage } from "./language";

export interface MuseumCopy {
  ownerEyebrow: string; title: string; accountStart: string; close: string;
  intro: string; sync: string; link: string; share: string; revoke: string; unlink: string;
  shareLinkLabel: string; galleries: string; owned: string; choose: string; exhibition: string;
  ownerFootnote: string; openCloudSync: string; syncingLayout: string; layoutSynced(version: number): string; layoutSyncUnavailable: string; layoutSyncFailed: string; publicEyebrow: string; publicSubtitle: string; closePublic: string;
  loadingPublic: string; publicFootnote: string; emptyPublic: string; noShares: string; publicUpdated(date: string): string;
  pedestal(index: number, id: string): string; ownedTag: string; noOwned: string;
  remove: string; removed: string; removeError: string; placeSelected: string;
  emptyPedestal(index: number): string; placed: string; placeError: string;
  linkedAccount(id: string): string; connecting: string; synced(count: number): string;
  cannotReach: string; connectAccount: string; creating: string; shareCreated(date: string): string;
  createError: string; revoking: string; revoked: string; expired: string; revokeError: string;
  confirmUnlink: string; unlinking: string; notLinked: string; unlinked: string; unlinkError: string;
  linking: string; linked: string; linkError: string;
}

const COPY: Readonly<Record<AppLanguage, MuseumCopy>> = {
  en: {
    ownerEyebrow: "NEXUS CITY · MOON ARCHIVE", title: "ASTRIX Curio Museum",
    accountStart: "Link your ASTRIX Discord collection to begin.", close: "Close Museum",
    intro: "Your exhibits are Curios you already own in ASTRIX. Arranging them never changes your Bot inventory.",
    sync: "Sync collection", link: "Link Discord account", share: "Create visitor link",
    revoke: "Revoke visitor link", unlink: "Unlink Discord", shareLinkLabel: "Public Museum visitor link",
    galleries: "Galleries", owned: "Owned Curios",
    choose: "Choose a Curio, then place it on an empty pedestal in its matching gallery.",
    exhibition: "Exhibition",
    openCloudSync: "Sync Museum layout to cloud", syncingLayout: "Syncing Museum layout to Player Save cloud…", layoutSynced: (version) => "Museum layout synced to Player Save cloud · version " + version + ".", layoutSyncUnavailable: "Sign in to a Pocket Worlds account before syncing the Museum layout.", layoutSyncFailed: "Could not sync the Museum layout to cloud:",
    ownerFootnote: "Only canonical ASTRIX Curios appear here. Characters and Armaments remain in the Multiverse Index. Display positions are stored in Player Save v8. Visitor links automatically sync the current layout before they are created.",
    publicEyebrow: "ASTRIX · PUBLIC EXHIBITION", publicSubtitle: "Visitor view · only displayed Curios are shown",
    closePublic: "Close public Museum", loadingPublic: "Loading public exhibition…",
    publicFootnote: "This public link reveals displayed ASTRIX Curios only. It does not reveal the owner's account, other collection items or Pocket Worlds save data.",
    emptyPublic: "No Curios are displayed in this gallery.",
    noShares: "No public visitor links yet.",
    publicUpdated: (date) => "Public exhibition · updated " + date,
    pedestal: (n, id) => "Pedestal " + n + " · " + id, ownedTag: "owned",
    noOwned: "No Curios from this collection are owned on the linked ASTRIX account yet.",
    remove: "Remove display", removed: "Removed from display. Your ASTRIX collection ownership is unchanged.",
    removeError: "Could not remove this exhibit.", placeSelected: "Place selected Curio",
    emptyPedestal: (n) => "Empty pedestal " + n,
    placed: "Curio placed. This changes only your Pocket Worlds display layout.",
    placeError: "Could not place this Curio.", linkedAccount: (id) => "Linked ASTRIX account · " + id,
    connecting: "Connecting to the ASTRIX Curio archive…",
    synced: (count) => "Collection synced · " + count + " owned Curios across six galleries.",
    cannotReach: "The ASTRIX Museum could not be reached.",
    connectAccount: "Connect your Pocket Worlds account to your ASTRIX Discord account.",
    creating: "Creating a public visitor link…",
    shareCreated: (date) => "Visitor link created. It expires " + date + ". Copy the link below to share it.",
    createError: "Could not create the public Museum link.", revoking: "Revoking the public visitor link…",
    revoked: "Public visitor link revoked. Existing links no longer open this Museum.",
    expired: "Visitor link expired.",
    revokeError: "Could not revoke the public Museum link.",
    confirmUnlink: "Revoke the public Museum link and unlink the ASTRIX Discord account from Pocket Worlds?",
    unlinking: "Revoking public sharing before unlinking Discord…",
    notLinked: "No ASTRIX Discord account is linked.",
    unlinked: "Public link revoked and Discord account unlinked. Your Pocket Worlds Player Save was not deleted.",
    unlinkError: "Could not unlink the ASTRIX Discord account.",
    linking: "Opening Discord account linking…", linked: "Discord account linked. Refreshing the Museum…",
    linkError: "Could not link the Discord account."
  },
  vi: {
    ownerEyebrow: "NEXUS CITY · NGUYỆT KHỐ", title: "Bảo tàng Curio ASTRIX",
    accountStart: "Liên kết bộ sưu tập Discord ASTRIX để bắt đầu.", close: "Đóng bảo tàng",
    intro: "Vật trưng bày là Curio bạn đã sở hữu trong ASTRIX. Sắp xếp không làm thay đổi kho đồ Bot.",
    sync: "Đồng bộ bộ sưu tập", link: "Liên kết Discord", share: "Tạo liên kết khách xem",
    revoke: "Thu hồi liên kết", unlink: "Hủy liên kết Discord", shareLinkLabel: "Liên kết khách xem bảo tàng",
    galleries: "Phòng trưng bày", owned: "Curio đang sở hữu",
    choose: "Chọn một Curio rồi đặt lên bệ trống trong phòng tương ứng.",
    exhibition: "Khu triển lãm",
    openCloudSync: "Đồng bộ bố cục bảo tàng lên cloud", syncingLayout: "Đang đồng bộ bố cục bảo tàng vào Player Save cloud…", layoutSynced: (version) => "Đã đồng bộ bố cục bảo tàng lên cloud · phiên bản " + version + ".", layoutSyncUnavailable: "Hãy đăng nhập Pocket Worlds trước khi đồng bộ bố cục bảo tàng.", layoutSyncFailed: "Không thể đồng bộ bố cục bảo tàng lên cloud:",
    ownerFootnote: "Chỉ Curio ASTRIX chính thức được trưng bày. Nhân vật và Vũ khí vẫn nằm trong Multiverse Index. Vị trí trưng bày được lưu trong Player Save v8. Liên kết khách xem sẽ tự đồng bộ bố cục mới nhất trước khi tạo.",
    publicEyebrow: "ASTRIX · TRIỂN LÃM CÔNG KHAI", publicSubtitle: "Chế độ khách xem · chỉ hiện Curio đã trưng bày",
    closePublic: "Đóng bảo tàng công khai", loadingPublic: "Đang tải khu triển lãm công khai…",
    publicFootnote: "Liên kết công khai chỉ hiển thị Curio ASTRIX đã trưng bày, không tiết lộ tài khoản, vật phẩm khác hay dữ liệu Player Save.",
    emptyPublic: "Chưa có Curio nào được trưng bày trong phòng này.",
    noShares: "Chưa có liên kết khách xem nào.",
    publicUpdated: (date) => "Triển lãm công khai · cập nhật " + date,
    pedestal: (n, id) => "Bệ " + n + " · " + id, ownedTag: "đã sở hữu",
    noOwned: "Tài khoản ASTRIX đã liên kết chưa sở hữu Curio nào thuộc bộ sưu tập này.",
    remove: "Gỡ trưng bày", removed: "Đã gỡ khỏi khu trưng bày. Quyền sở hữu Curio ASTRIX không thay đổi.",
    removeError: "Không thể gỡ vật trưng bày.", placeSelected: "Đặt Curio đã chọn",
    emptyPedestal: (n) => "Bệ trống " + n,
    placed: "Đã đặt Curio. Thao tác này chỉ thay đổi cách trưng bày trong Pocket Worlds.",
    placeError: "Không thể đặt Curio này.", linkedAccount: (id) => "Tài khoản ASTRIX đã liên kết · " + id,
    connecting: "Đang kết nối kho Curio ASTRIX…",
    synced: (count) => "Đã đồng bộ bộ sưu tập · " + count + " Curio sở hữu trong sáu phòng.",
    cannotReach: "Không thể kết nối Bảo tàng ASTRIX.",
    connectAccount: "Kết nối tài khoản Pocket Worlds với Discord ASTRIX.",
    creating: "Đang tạo liên kết khách xem công khai…",
    shareCreated: (date) => "Đã tạo liên kết khách xem. Liên kết hết hạn " + date + ". Sao chép liên kết bên dưới để chia sẻ.",
    createError: "Không thể tạo liên kết bảo tàng công khai.", revoking: "Đang thu hồi liên kết khách xem…",
    revoked: "Đã thu hồi liên kết khách xem. Các liên kết cũ không thể mở bảo tàng này nữa.",
    expired: "Liên kết khách xem đã hết hạn.",
    revokeError: "Không thể thu hồi liên kết bảo tàng.",
    confirmUnlink: "Thu hồi liên kết công khai và hủy liên kết tài khoản Discord ASTRIX khỏi Pocket Worlds?",
    unlinking: "Đang thu hồi chia sẻ công khai trước khi hủy liên kết Discord…",
    notLinked: "Chưa có tài khoản Discord ASTRIX được liên kết.",
    unlinked: "Đã thu hồi liên kết công khai và hủy liên kết Discord. Player Save Pocket Worlds của bạn vẫn được giữ nguyên.",
    unlinkError: "Không thể hủy liên kết tài khoản Discord ASTRIX.",
    linking: "Đang mở quy trình liên kết Discord…", linked: "Đã liên kết Discord. Đang làm mới bảo tàng…",
    linkError: "Không thể liên kết tài khoản Discord."
  },
  ja: {
    ownerEyebrow: "NEXUS CITY · 月の書庫", title: "ASTRIXキュリオ博物館",
    accountStart: "開始するにはASTRIX Discordコレクションを連携してください。", close: "博物館を閉じる",
    intro: "展示品はASTRIXですでに所有しているキュリオです。配置を変えてもBotの所持品は変わりません。",
    sync: "コレクションを同期", link: "Discordアカウントを連携", share: "公開リンクを作成",
    revoke: "公開リンクを取り消す", unlink: "Discord連携を解除", shareLinkLabel: "博物館の公開リンク",
    galleries: "ギャラリー", owned: "所有キュリオ",
    choose: "キュリオを選び、対応するギャラリーの空いている台座に置いてください。",
    exhibition: "展示",
    openCloudSync: "展示レイアウトをクラウドに同期", syncingLayout: "展示レイアウトをPlayer Saveクラウドに同期しています…", layoutSynced: (version) => "展示レイアウトをクラウドに同期しました · バージョン " + version + "。", layoutSyncUnavailable: "展示レイアウトを同期するにはPocket Worldsにサインインしてください。", layoutSyncFailed: "展示レイアウトをクラウドに同期できませんでした:",
    ownerFootnote: "ここに展示できるのは公式ASTRIXキュリオのみです。キャラクターと武装はMultiverse Indexに残ります。展示位置はPlayer Save v8に保存されます。来場者リンクの作成前に最新レイアウトが自動同期されます。",
    publicEyebrow: "ASTRIX · 公開展示", publicSubtitle: "来場者ビュー · 展示中のキュリオのみ表示",
    closePublic: "公開博物館を閉じる", loadingPublic: "公開展示を読み込んでいます…",
    publicFootnote: "公開リンクでは展示中のASTRIXキュリオのみ表示され、所有者のアカウント、他のコレクション、Player Saveデータは公開されません。",
    emptyPublic: "このギャラリーにはキュリオが展示されていません。",
    noShares: "公開来場者リンクはまだありません。",
    publicUpdated: (date) => "公開展示 · 更新 " + date,
    pedestal: (n, id) => "台座 " + n + " · " + id, ownedTag: "所有済み",
    noOwned: "連携されたASTRIXアカウントには、このコレクションのキュリオがまだありません。",
    remove: "展示から外す", removed: "展示から外しました。ASTRIXでの所有権は変わりません。",
    removeError: "展示を外せませんでした。", placeSelected: "選択したキュリオを置く",
    emptyPedestal: (n) => "空の台座 " + n,
    placed: "キュリオを配置しました。Pocket Worldsの展示レイアウトのみ変更されます。",
    placeError: "このキュリオを配置できませんでした。", linkedAccount: (id) => "連携済みASTRIXアカウント · " + id,
    connecting: "ASTRIXキュリオアーカイブに接続しています…",
    synced: (count) => "コレクション同期完了 · 6つのギャラリーに所有キュリオ " + count + " 件。",
    cannotReach: "ASTRIX博物館に接続できませんでした。",
    connectAccount: "Pocket WorldsアカウントをASTRIX Discordアカウントに接続してください。",
    creating: "公開来場者リンクを作成しています…",
    shareCreated: (date) => "公開リンクを作成しました。有効期限は " + date + " です。下のリンクをコピーして共有してください。",
    createError: "公開博物館リンクを作成できませんでした。", revoking: "公開リンクを取り消しています…",
    revoked: "公開リンクを取り消しました。以前のリンクから博物館を開くことはできません。",
    expired: "公開リンクの有効期限が切れました。",
    revokeError: "公開博物館リンクを取り消せませんでした。",
    confirmUnlink: "公開リンクを取り消し、Pocket WorldsからASTRIX Discordアカウントの連携を解除しますか？",
    unlinking: "Discord連携を解除する前に公開共有を取り消しています…",
    notLinked: "ASTRIX Discordアカウントは連携されていません。",
    unlinked: "公開リンクを取り消し、Discord連携を解除しました。Pocket Worlds Player Saveは削除されていません。",
    unlinkError: "ASTRIX Discordアカウントの連携を解除できませんでした。",
    linking: "Discord連携を開いています…", linked: "Discordアカウントを連携しました。博物館を更新しています…",
    linkError: "Discordアカウントを連携できませんでした。"
  },
  "zh-CN": {
    ownerEyebrow: "NEXUS CITY · 月之档案馆", title: "ASTRIX 奇物博物馆",
    accountStart: "请先关联 ASTRIX Discord 收藏以开始。", close: "关闭博物馆",
    intro: "展品是你在 ASTRIX 中已经拥有的奇物。调整陈列不会改变 Bot 背包。",
    sync: "同步收藏", link: "关联 Discord 账号", share: "创建访客链接",
    revoke: "撤销访客链接", unlink: "解除 Discord 关联", shareLinkLabel: "博物馆公开访客链接",
    galleries: "展厅", owned: "已拥有的奇物",
    choose: "选择一件奇物，然后将它放在对应展厅的空展台上。",
    exhibition: "展览",
    openCloudSync: "将博物馆布局同步到云端", syncingLayout: "正在将博物馆布局同步到 Player Save 云端…", layoutSynced: (version) => "博物馆布局已同步到云端 · 版本 " + version + "。", layoutSyncUnavailable: "请先登录 Pocket Worlds 账号，再同步博物馆布局。", layoutSyncFailed: "无法将博物馆布局同步到云端：",
    ownerFootnote: "这里只展示 ASTRIX 正式奇物。角色和武装仍保留在 Multiverse Index 中。陈列位置保存在 Player Save v8。创建访客链接前会自动同步最新布局。",
    publicEyebrow: "ASTRIX · 公开展览", publicSubtitle: "访客视图 · 仅显示已陈列的奇物",
    closePublic: "关闭公开博物馆", loadingPublic: "正在加载公开展览…",
    publicFootnote: "此公开链接仅显示已陈列的 ASTRIX 奇物，不会公开所有者账号、其他收藏或 Pocket Worlds 存档数据。",
    emptyPublic: "此展厅暂未陈列奇物。",
    noShares: "目前还没有访客链接。",
    publicUpdated: (date) => "公开展览 · 更新于 " + date,
    pedestal: (n, id) => "展台 " + n + " · " + id, ownedTag: "已拥有",
    noOwned: "已关联的 ASTRIX 账号尚未拥有此收藏类别中的奇物。",
    remove: "移除展品", removed: "已从展览中移除。你的 ASTRIX 奇物所有权没有变化。",
    removeError: "无法移除此展品。", placeSelected: "放置所选奇物",
    emptyPedestal: (n) => "空展台 " + n,
    placed: "奇物已放置。这只会更改 Pocket Worlds 中的陈列布局。",
    placeError: "无法放置这件奇物。", linkedAccount: (id) => "已关联 ASTRIX 账号 · " + id,
    connecting: "正在连接 ASTRIX 奇物档案…",
    synced: (count) => "收藏已同步 · 六个展厅共拥有 " + count + " 件奇物。",
    cannotReach: "无法连接 ASTRIX 博物馆。",
    connectAccount: "请将 Pocket Worlds 账号关联到 ASTRIX Discord 账号。",
    creating: "正在创建公开访客链接…",
    shareCreated: (date) => "访客链接已创建，将于 " + date + " 过期。请复制下方链接分享。",
    createError: "无法创建公开博物馆链接。", revoking: "正在撤销访客链接…",
    revoked: "访客链接已撤销。旧链接将无法再打开此博物馆。",
    expired: "访客链接已过期。",
    revokeError: "无法撤销公开博物馆链接。",
    confirmUnlink: "撤销公开博物馆链接并解除 Pocket Worlds 与 ASTRIX Discord 账号的关联吗？",
    unlinking: "正在撤销公开分享，然后解除 Discord 关联…",
    notLinked: "尚未关联 ASTRIX Discord 账号。",
    unlinked: "公开链接已撤销，Discord 账号已解除关联。你的 Pocket Worlds Player Save 未被删除。",
    unlinkError: "无法解除 ASTRIX Discord 账号关联。",
    linking: "正在打开 Discord 账号关联…", linked: "Discord 账号已关联。正在刷新博物馆…",
    linkError: "无法关联 Discord 账号。"
  },
  hi: {
    ownerEyebrow: "NEXUS CITY · मून आर्काइव", title: "ASTRIX क्यूरियो संग्रहालय",
    accountStart: "शुरू करने के लिए अपना ASTRIX Discord संग्रह लिंक करें।", close: "संग्रहालय बंद करें",
    intro: "प्रदर्शित वस्तुएँ वे Curios हैं जो आपके पास ASTRIX में पहले से हैं। सजावट बदलने से Bot inventory नहीं बदलती।",
    sync: "संग्रह सिंक करें", link: "Discord खाता लिंक करें", share: "विज़िटर लिंक बनाएँ",
    revoke: "विज़िटर लिंक रद्द करें", unlink: "Discord अनलिंक करें", shareLinkLabel: "सार्वजनिक Museum विज़िटर लिंक",
    galleries: "गैलरी", owned: "आपके Curios",
    choose: "एक Curio चुनें और उसे उसकी गैलरी के खाली पेडस्टल पर रखें।",
    exhibition: "प्रदर्शनी",
    openCloudSync: "Museum लेआउट क्लाउड पर सिंक करें", syncingLayout: "Museum लेआउट Player Save क्लाउड पर सिंक हो रहा है…", layoutSynced: (version) => "Museum लेआउट क्लाउड पर सिंक हुआ · संस्करण " + version + ".", layoutSyncUnavailable: "Museum लेआउट सिंक करने से पहले Pocket Worlds में साइन इन करें।", layoutSyncFailed: "Museum लेआउट क्लाउड पर सिंक नहीं हो सका:",
    ownerFootnote: "यहाँ केवल आधिकारिक ASTRIX Curios दिखते हैं। Characters और Armaments Multiverse Index में रहते हैं। प्रदर्शन स्थान Player Save v8 में सहेजे जाते हैं। विज़िटर लिंक बनाने से पहले नवीनतम लेआउट अपने आप सिंक होगा।",
    publicEyebrow: "ASTRIX · सार्वजनिक प्रदर्शनी", publicSubtitle: "विज़िटर दृश्य · केवल प्रदर्शित Curios दिखते हैं",
    closePublic: "सार्वजनिक संग्रहालय बंद करें", loadingPublic: "सार्वजनिक प्रदर्शनी लोड हो रही है…",
    publicFootnote: "यह लिंक केवल प्रदर्शित ASTRIX Curios दिखाता है। मालिक का खाता, अन्य संग्रह या Pocket Worlds save data उजागर नहीं होता।",
    emptyPublic: "इस गैलरी में कोई Curio प्रदर्शित नहीं है।",
    noShares: "अभी कोई सार्वजनिक विज़िटर लिंक नहीं है।",
    publicUpdated: (date) => "सार्वजनिक प्रदर्शनी · अपडेट " + date,
    pedestal: (n, id) => "पेडस्टल " + n + " · " + id, ownedTag: "स्वामित्व में",
    noOwned: "लिंक किए गए ASTRIX खाते में इस संग्रह का कोई Curio अभी नहीं है।",
    remove: "प्रदर्शन से हटाएँ", removed: "प्रदर्शन से हटाया गया। आपका ASTRIX संग्रह स्वामित्व नहीं बदला।",
    removeError: "इस प्रदर्शनी को हटाया नहीं जा सका।", placeSelected: "चुना हुआ Curio रखें",
    emptyPedestal: (n) => "खाली पेडस्टल " + n,
    placed: "Curio रख दिया गया। इससे केवल Pocket Worlds का प्रदर्शन लेआउट बदलता है।",
    placeError: "यह Curio नहीं रखा जा सका।", linkedAccount: (id) => "लिंक किया ASTRIX खाता · " + id,
    connecting: "ASTRIX Curio संग्रह से जुड़ रहा है…",
    synced: (count) => "संग्रह सिंक हुआ · छह गैलरी में " + count + " Curios आपके पास हैं।",
    cannotReach: "ASTRIX Museum तक पहुँचा नहीं जा सका।",
    connectAccount: "अपने Pocket Worlds खाते को ASTRIX Discord खाते से जोड़ें।",
    creating: "सार्वजनिक विज़िटर लिंक बनाया जा रहा है…",
    shareCreated: (date) => "विज़िटर लिंक बनाया गया। यह " + date + " को समाप्त होगा। साझा करने के लिए नीचे कॉपी करें।",
    createError: "सार्वजनिक Museum लिंक नहीं बनाया जा सका।", revoking: "विज़िटर लिंक रद्द किया जा रहा है…",
    revoked: "सार्वजनिक विज़िटर लिंक रद्द किया गया। पुराने लिंक अब यह संग्रहालय नहीं खोलेंगे।",
    expired: "विज़िटर लिंक की समय-सीमा समाप्त हो गई है।",
    revokeError: "सार्वजनिक Museum लिंक रद्द नहीं किया जा सका।",
    confirmUnlink: "क्या सार्वजनिक Museum लिंक रद्द करके ASTRIX Discord खाते को Pocket Worlds से अनलिंक करना है?",
    unlinking: "Discord अनलिंक करने से पहले सार्वजनिक शेयर रद्द हो रहा है…",
    notLinked: "कोई ASTRIX Discord खाता लिंक नहीं है।",
    unlinked: "सार्वजनिक लिंक रद्द और Discord अनलिंक किया गया। आपका Pocket Worlds Player Save नहीं हटाया गया।",
    unlinkError: "ASTRIX Discord खाता अनलिंक नहीं हो सका।",
    linking: "Discord खाता लिंक खोला जा रहा है…", linked: "Discord खाता लिंक हुआ। Museum रीफ़्रेश हो रहा है…",
    linkError: "Discord खाता लिंक नहीं हो सका।"
  },
  ko: {
    ownerEyebrow: "NEXUS CITY · 달빛 기록관", title: "ASTRIX 큐리오 박물관",
    accountStart: "시작하려면 ASTRIX Discord 컬렉션을 연결하세요.", close: "박물관 닫기",
    intro: "전시품은 ASTRIX에서 이미 소유한 Curio입니다. 배치를 바꿔도 Bot 인벤토리는 변하지 않습니다.",
    sync: "컬렉션 동기화", link: "Discord 계정 연결", share: "방문자 링크 만들기",
    revoke: "방문자 링크 취소", unlink: "Discord 연결 해제", shareLinkLabel: "박물관 공개 방문자 링크",
    galleries: "갤러리", owned: "보유 Curio",
    choose: "Curio를 선택한 뒤 해당 갤러리의 빈 전시대에 배치하세요.",
    exhibition: "전시",
    openCloudSync: "박물관 레이아웃을 클라우드에 동기화", syncingLayout: "박물관 레이아웃을 Player Save 클라우드에 동기화하는 중…", layoutSynced: (version) => "박물관 레이아웃이 클라우드에 동기화되었습니다 · 버전 " + version + ".", layoutSyncUnavailable: "박물관 레이아웃을 동기화하려면 Pocket Worlds에 로그인하세요.", layoutSyncFailed: "박물관 레이아웃을 클라우드에 동기화하지 못했습니다:",
    ownerFootnote: "공식 ASTRIX Curio만 여기에 전시됩니다. 캐릭터와 무장은 Multiverse Index에 남아 있습니다. 전시 위치는 Player Save v8에 저장됩니다. 방문자 링크를 만들기 전에 최신 레이아웃이 자동 동기화됩니다.",
    publicEyebrow: "ASTRIX · 공개 전시", publicSubtitle: "방문자 보기 · 전시된 Curio만 표시됩니다",
    closePublic: "공개 박물관 닫기", loadingPublic: "공개 전시를 불러오는 중…",
    publicFootnote: "공개 링크는 전시된 ASTRIX Curio만 보여 줍니다. 소유자 계정, 다른 컬렉션 또는 Pocket Worlds 저장 데이터는 공개하지 않습니다.",
    emptyPublic: "이 갤러리에 전시된 Curio가 없습니다.",
    noShares: "아직 공개 방문자 링크가 없습니다。",
    publicUpdated: (date) => "공개 전시 · 업데이트 " + date,
    pedestal: (n, id) => "전시대 " + n + " · " + id, ownedTag: "보유",
    noOwned: "연결된 ASTRIX 계정에 아직 이 컬렉션의 Curio가 없습니다.",
    remove: "전시에서 제거", removed: "전시에서 제거했습니다. ASTRIX 소유권은 변경되지 않았습니다.",
    removeError: "전시품을 제거하지 못했습니다.", placeSelected: "선택한 Curio 배치",
    emptyPedestal: (n) => "빈 전시대 " + n,
    placed: "Curio를 배치했습니다. Pocket Worlds 전시 레이아웃만 변경됩니다.",
    placeError: "이 Curio를 배치하지 못했습니다.", linkedAccount: (id) => "연결된 ASTRIX 계정 · " + id,
    connecting: "ASTRIX Curio 아카이브에 연결하는 중…",
    synced: (count) => "컬렉션 동기화 완료 · 여섯 갤러리에 보유 Curio " + count + "개.",
    cannotReach: "ASTRIX 박물관에 연결할 수 없습니다.",
    connectAccount: "Pocket Worlds 계정을 ASTRIX Discord 계정에 연결하세요.",
    creating: "공개 방문자 링크를 만드는 중…",
    shareCreated: (date) => "방문자 링크를 만들었습니다. " + date + "에 만료됩니다. 아래 링크를 복사해 공유하세요.",
    createError: "공개 박물관 링크를 만들지 못했습니다.", revoking: "방문자 링크를 취소하는 중…",
    revoked: "공개 방문자 링크를 취소했습니다. 기존 링크로는 박물관을 열 수 없습니다.",
    expired: "방문자 링크가 만료되었습니다。",
    revokeError: "공개 박물관 링크를 취소하지 못했습니다.",
    confirmUnlink: "공개 박물관 링크를 취소하고 Pocket Worlds에서 ASTRIX Discord 계정 연결을 해제할까요?",
    unlinking: "Discord 연결 해제 전에 공개 공유를 취소하는 중…",
    notLinked: "연결된 ASTRIX Discord 계정이 없습니다.",
    unlinked: "공개 링크를 취소하고 Discord 연결을 해제했습니다. Pocket Worlds Player Save는 삭제되지 않았습니다.",
    unlinkError: "ASTRIX Discord 계정 연결을 해제하지 못했습니다.",
    linking: "Discord 계정 연결을 여는 중…", linked: "Discord 계정이 연결되었습니다. 박물관을 새로 고치는 중…",
    linkError: "Discord 계정을 연결하지 못했습니다."
  }
};

export function getMuseumCopy(language: AppLanguage): MuseumCopy {
  return COPY[language] ?? COPY.en;
}


const GALLERY_TITLES: Readonly<Record<AppLanguage, Readonly<Record<string, string>>>> = {
  en: {
    "The Starbound Atlas": "The Starbound Atlas",
    "Chronicles Beyond Time": "Chronicles Beyond Time",
    "Relics of the Abyss": "Relics of the Abyss",
    "Echoes of Eternity": "Echoes of Eternity",
    "Genesis Remnants": "Genesis Remnants",
    "Heirlooms of the Firmament": "Heirlooms of the Firmament"
  },
  vi: {
    "The Starbound Atlas": "Bản đồ sao",
    "Chronicles Beyond Time": "Biên niên sử vượt thời gian",
    "Relics of the Abyss": "Di vật vực sâu",
    "Echoes of Eternity": "Tiếng vọng vĩnh cửu",
    "Genesis Remnants": "Tàn tích khởi nguyên",
    "Heirlooms of the Firmament": "Gia bảo thiên giới"
  },
  ja: {
    "The Starbound Atlas": "星々の航海図",
    "Chronicles Beyond Time": "時を超える年代記",
    "Relics of the Abyss": "深淵の遺物",
    "Echoes of Eternity": "永遠の残響",
    "Genesis Remnants": "創世の残響",
    "Heirlooms of the Firmament": "天空の家宝"
  },
  "zh-CN": {
    "The Starbound Atlas": "星界图谱",
    "Chronicles Beyond Time": "超越时空编年史",
    "Relics of the Abyss": "深渊遗物",
    "Echoes of Eternity": "永恒回响",
    "Genesis Remnants": "创世残迹",
    "Heirlooms of the Firmament": "苍穹传家宝"
  },
  hi: {
    "The Starbound Atlas": "तारामंडल एटलस",
    "Chronicles Beyond Time": "समय से परे इतिहास",
    "Relics of the Abyss": "अथाह की धरोहर",
    "Echoes of Eternity": "अनंत की प्रतिध्वनि",
    "Genesis Remnants": "सृष्टि के अवशेष",
    "Heirlooms of the Firmament": "आकाश की विरासत"
  },
  ko: {
    "The Starbound Atlas": "별빛 항성도",
    "Chronicles Beyond Time": "시간 너머의 연대기",
    "Relics of the Abyss": "심연의 유물",
    "Echoes of Eternity": "영원의 메아리",
    "Genesis Remnants": "창세의 잔재",
    "Heirlooms of the Firmament": "창공의 가보"
  }
};

export function getMuseumGalleryTitle(language: AppLanguage, title: string): string {
  return GALLERY_TITLES[language]?.[title] ?? title;
}


const ERROR_COPY: Readonly<Record<AppLanguage, {
  signIn: string; discord: string; expired: string; cloudSave: string; layoutSync: string; unavailable: string;
}>> = {
  en: {
    signIn: "Sign in to Pocket Worlds before opening the ASTRIX Museum.",
    discord: "Link your ASTRIX Discord account in Pocket Worlds account settings.",
    expired: "This ASTRIX Museum visitor link is invalid, revoked or expired.",
    cloudSave: "Sync your Player Save to cloud storage before creating a visitor link.",
    layoutSync: "Sync your current ASTRIX Museum layout to cloud Player Save before sharing.",
    unavailable: "The ASTRIX Museum service is temporarily unavailable."
  },
  vi: {
    signIn: "Hãy đăng nhập Pocket Worlds trước khi mở Bảo tàng ASTRIX.",
    discord: "Hãy liên kết tài khoản Discord ASTRIX trong phần cài đặt tài khoản Pocket Worlds.",
    expired: "Liên kết khách xem Bảo tàng ASTRIX không hợp lệ, đã thu hồi hoặc hết hạn.",
    cloudSave: "Hãy đồng bộ Player Save lên cloud trước khi tạo liên kết khách xem.",
    layoutSync: "Hãy đồng bộ bố cục Bảo tàng ASTRIX hiện tại vào Player Save cloud trước khi chia sẻ.",
    unavailable: "Dịch vụ Bảo tàng ASTRIX hiện tạm thời không khả dụng."
  },
  ja: {
    signIn: "ASTRIX博物館を開く前にPocket Worldsへログインしてください。",
    discord: "Pocket Worldsのアカウント設定でASTRIX Discordアカウントを連携してください。",
    expired: "このASTRIX博物館の公開リンクは無効、取り消し済み、または期限切れです。",
    cloudSave: "来場者リンクを作成する前にPlayer Saveをクラウドへ同期してください。",
    layoutSync: "共有する前に現在のASTRIX博物館レイアウトをクラウドPlayer Saveへ同期してください。",
    unavailable: "ASTRIX博物館サービスは一時的に利用できません。"
  },
  "zh-CN": {
    signIn: "请先登录 Pocket Worlds，再打开 ASTRIX 博物馆。",
    discord: "请在 Pocket Worlds 账号设置中关联 ASTRIX Discord 账号。",
    expired: "此 ASTRIX 博物馆访客链接无效、已撤销或已过期。",
    cloudSave: "创建访客链接前，请先将 Player Save 同步到云端。",
    layoutSync: "分享前，请将当前 ASTRIX 博物馆布局同步到云端 Player Save。",
    unavailable: "ASTRIX 博物馆服务暂时不可用。"
  },
  hi: {
    signIn: "ASTRIX Museum खोलने से पहले Pocket Worlds में साइन इन करें।",
    discord: "Pocket Worlds खाता सेटिंग में अपना ASTRIX Discord खाता लिंक करें।",
    expired: "यह ASTRIX Museum विज़िटर लिंक अमान्य, रद्द या समाप्त हो चुका है।",
    cloudSave: "विज़िटर लिंक बनाने से पहले Player Save को cloud में सिंक करें।",
    layoutSync: "साझा करने से पहले मौजूदा ASTRIX Museum लेआउट को cloud Player Save में सिंक करें।",
    unavailable: "ASTRIX Museum सेवा अभी अस्थायी रूप से उपलब्ध नहीं है।"
  },
  ko: {
    signIn: "ASTRIX 박물관을 열기 전에 Pocket Worlds에 로그인하세요.",
    discord: "Pocket Worlds 계정 설정에서 ASTRIX Discord 계정을 연결하세요.",
    expired: "이 ASTRIX 박물관 방문자 링크는 잘못되었거나 취소 또는 만료되었습니다.",
    cloudSave: "방문자 링크를 만들기 전에 Player Save를 클라우드에 동기화하세요.",
    layoutSync: "공유하기 전에 현재 ASTRIX 박물관 레이아웃을 클라우드 Player Save에 동기화하세요.",
    unavailable: "ASTRIX 박물관 서비스를 일시적으로 사용할 수 없습니다."
  }
};

export function localizeMuseumError(message: string, language: AppLanguage): string {
  const copy = ERROR_COPY[language] ?? ERROR_COPY.en;
  const value = String(message ?? "").toLowerCase();
  if (!value) return copy.unavailable;
  if (/sign in|auth_required|authentication.*required|session.*expired/.test(value)) return copy.signIn;
  if (/link.*discord|discord.*account.*required|discord_account_required/.test(value)) return copy.discord;
  if (/museum share.*(not found|expired)|visitor link.*(expired|unavailable)|museum_share_not_found/.test(value)) return copy.expired;
  if (/sync your player save|player_save.*cloud.*required|cloud.*player save/.test(value)) return copy.cloudSave;
  if (/sync the linked astrix museum layout|museum_layout_not_synced|layout.*not.*synced/.test(value)) return copy.layoutSync;
  if (/museum.*(unavailable|could not be reached)|bridge.*(unavailable|not configured)/.test(value)) return copy.unavailable;
  return message;
}
