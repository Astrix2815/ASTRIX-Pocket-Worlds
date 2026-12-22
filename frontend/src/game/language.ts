export const APP_LANGUAGES = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: AppLanguage; label: string; flag: string }> = [
  { value: 'en', label: 'English', flag: '🇬🇧' },
  { value: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
  { value: 'ja', label: '日本語', flag: '🇯🇵' },
  { value: 'zh-CN', label: '简体中文', flag: '🇨🇳' },
  { value: 'hi', label: 'हिन्दी', flag: '🇮🇳' },
  { value: 'ko', label: '한국어', flag: '🇰🇷' }
];

export const APP_LANGUAGE_STORAGE_KEY = 'astrix-pocket-worlds:language:v1';

type PhraseMap = Record<string, string>;

const PHRASES: Record<AppLanguage, PhraseMap> = {
  en: {},
  vi: {
    'MY WORLD': 'THẾ GIỚI CỦA TÔI', 'Switch world': 'Chuyển thế giới', 'Autosaved locally': 'Đã tự động lưu trên thiết bị',
    'Rename': 'Đổi tên', 'Copy': 'Sao chép', 'Delete': 'Xóa', 'Import': 'Nhập', 'Export world': 'Xuất thế giới',
    'Backup all': 'Sao lưu tất cả', 'Save world': 'Lưu thế giới', 'Play': 'Chơi', 'Back to Build': 'Quay lại xây dựng',
    'Player': 'Người chơi', 'YOUR SPACES': 'KHÔNG GIAN CỦA BẠN', 'MY WORLDS': 'THẾ GIỚI CỦA TÔI',
    'My Worlds': 'Thế giới của tôi', 'Shared with me': 'Được chia sẻ với tôi', 'Community': 'Cộng đồng',
    'Your worlds start private. Invite friends when you are ready.': 'Thế giới của bạn mặc định ở chế độ riêng tư. Hãy mời bạn bè khi bạn sẵn sàng.',
    'CREATIVE MODE': 'CHẾ ĐỘ SÁNG TẠO', 'NO QUESTS': 'KHÔNG BẮT BUỘC NHIỆM VỤ',
    'Editing tools': 'Công cụ chỉnh sửa', 'Select': 'Chọn', 'Paint': 'Tô', 'Erase': 'Tẩy',
    'History': 'Lịch sử', 'Undo': 'Hoàn tác', 'Redo': 'Làm lại', 'Canvas zoom': 'Thu phóng bản đồ',
    'Fit': 'Vừa khung', 'Click': 'Nhấp', 'place': 'đặt', 'Wheel': 'Con lăn', 'zoom': 'thu phóng',
    'undo': 'hoàn tác', 'Explore mode': 'Chế độ khám phá', 'Explore your world.': 'Khám phá thế giới của bạn.',
    'LOCAL WORLD': 'THẾ GIỚI CỤC BỘ', 'World navigation': 'Điều hướng thế giới', 'World collections': 'Bộ sưu tập thế giới',
    'Create world': 'Tạo thế giới', 'Build your world': 'Xây dựng thế giới', 'BUILD YOUR WORLD': 'XÂY DỰNG THẾ GIỚI',
    'Asset library': 'Thư viện vật phẩm', 'Asset category': 'Danh mục vật phẩm', 'Terrain': 'Địa hình',
    'Nature': 'Thiên nhiên', 'Friends': 'Bạn bè', 'Build': 'Công trình', 'Find a friend': 'Tìm bạn',
    'Search 64 characters...': 'Tìm trong 64 nhân vật...', 'Available assets': 'Vật phẩm có sẵn',
    'Grass': 'Cỏ', 'Water': 'Nước', 'Stone': 'Đá', 'Sand': 'Cát', 'Tree': 'Cây', 'Flower': 'Hoa',
    'Your Source Art': 'HÌNH ẢNH CỦA BẠN', 'YOUR SOURCE ART': 'HÌNH ẢNH CỦA BẠN',
    'Character Studio': 'Xưởng nhân vật', 'Import original artwork, inspect transparency and bounds, and prepare it for companion and puppet tools. Analysis runs locally in your browser.': 'Nhập ảnh gốc, kiểm tra nền trong suốt và kích thước, rồi chuẩn bị cho công cụ nhân vật đồng hành. Việc phân tích diễn ra ngay trong trình duyệt.',
    '＋ Import character image': '＋ Nhập ảnh nhân vật', 'PNG, JPG or WebP · up to 8 MB per image': 'PNG, JPG hoặc WebP · tối đa 8 MB mỗi ảnh',
    'Close editor': 'Đóng trình chỉnh sửa', 'NON-DESTRUCTIVE SOURCE EDIT': 'CHỈNH SỬA KHÔNG PHÁ HỦY ẢNH GỐC',
    'Background cleanup': 'Xóa nền', 'Brush': 'Cọ', 'Magic erase': 'Xóa vùng màu', 'Auto edge erase': 'Xóa viền tự động',
    'Color tolerance': 'Dung sai màu', 'Restore': 'Khôi phục', 'Reset to original': 'Khôi phục ảnh gốc',
    'Save edit': 'Lưu chỉnh sửa', 'Export transparent PNG': 'Xuất PNG trong suốt',
    'Erase background pixels, then save your edit.': 'Xóa các điểm ảnh nền, sau đó lưu chỉnh sửa.',
    'How to build': 'Cách xây dựng', 'Choose an asset, then paint on the map. Switch to Select to move and edit objects.': 'Chọn vật phẩm rồi tô lên bản đồ. Chuyển sang Chọn để di chuyển và chỉnh sửa đối tượng.',
    'Selected object': 'Đối tượng đã chọn', 'SELECTED OBJECT': 'ĐỐI TƯỢNG ĐÃ CHỌN',
    'Duplicate': 'Nhân bản', 'Lock': 'Khóa', 'Unlock': 'Mở khóa', 'Delete object': 'Xóa đối tượng',
    'LOCAL AUTOSAVE': 'TỰ ĐỘNG LƯU CỤC BỘ', 'Explore your world · WASD / arrows to move · E to interact': 'Khám phá thế giới · WASD / phím mũi tên để di chuyển · E để tương tác',
    'Interact · E': 'Tương tác · E', 'Move up': 'Đi lên', 'Move down': 'Đi xuống', 'Move left': 'Sang trái', 'Move right': 'Sang phải',
    'Chat freely': 'Trò chuyện tự do', 'Clear chat': 'Xóa trò chuyện', 'Load on-device AI': 'Tải AI về thiết bị',
    'Spend time together': 'Cùng dành thời gian', '◉ Picnic': '◉ Đi picnic', '✦ Stargaze': '✦ Ngắm sao',
    '▣ Save photo': '▣ Lưu ảnh', 'How are you?': 'Bạn khỏe không?', 'Your hobbies': 'Sở thích của bạn',
    'A story': 'Kể chuyện', 'Write a message…': 'Viết lời nhắn…', 'Send': 'Gửi',
    'Listen': 'Lắng nghe', 'Encourage': 'Động viên', 'Joke': 'Đùa vui', 'Give gift': 'Tặng quà',
    'Accept optional request': 'Nhận lời nhờ (tùy chọn)', 'This friend has no request.': 'Người bạn này chưa có lời nhờ nào.',
    'Multiverse Storybook': 'Sách truyện Đa vũ trụ', 'Ask for a story': 'Xin kể chuyện',
    'Game world': 'Thế giới trò chơi', 'Character': 'Nhân vật', 'Listen to this tale': 'Nghe câu chuyện này',
    'Surprise me': 'Chọn ngẫu nhiên', 'Close': 'Đóng', 'Previous part': 'Phần trước', 'Next part': 'Phần tiếp',
    'Choose another tale': 'Chọn truyện khác', 'Close story': 'Đóng truyện',
    'Read the official character introduction': 'Đọc giới thiệu nhân vật chính thức',
    'An original Pocket Worlds retelling inspired by the linked public character profile. Not official game dialogue or canon.': 'Câu chuyện kể lại nguyên tác của Pocket Worlds, lấy cảm hứng từ hồ sơ nhân vật công khai được liên kết. Không phải lời thoại hay cốt truyện chính thức.',
    'Social emotes': 'Biểu cảm xã hội', '👋 Wave': '👋 Vẫy tay', '♡ Heart': '♡ Trái tim', '♪ Dance': '♪ Nhảy', '✦ Cheer': '✦ Cổ vũ',
    'Playing as': 'Đang chơi với tên', 'Position': 'Vị trí', 'Player name (1–24 characters)': 'Tên người chơi (1–24 ký tự)',
    'Language': 'Ngôn ngữ', 'Multiverse Lobby': 'Sảnh Đa vũ trụ',
    '✦ Lobby': '✦ Sảnh',
    'Voice Plaza is a preview. A shared voice service is not connected yet.': 'Quảng trường thoại chỉ là bản xem trước. Dịch vụ thoại chung chưa được kết nối.',
    'This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.': 'Lối vào Storybook hiện là bản xem trước cục bộ. Di chuyển nhiều người chơi chưa được kết nối.',
    'Gateway preview only. This destination world is not connected yet.': 'Chỉ là bản xem trước cổng dịch chuyển. Thế giới đích chưa được kết nối.', 'Enter lobby': 'Vào sảnh',
    'Grand Atrium': 'Đại sảnh', 'Voice plaza': 'Quảng trường trò chuyện', 'Community commons': 'Không gian cộng đồng',
    'Voice Plaza': 'Quảng trường thoại', 'Voice room code': 'Mã phòng thoại', 'Voice chat': 'Trò chuyện thoại', 'Join voice': 'Tham gia thoại', 'Leave voice': 'Rời phòng thoại', 'Audio is peer-to-peer; this service only connects the calls.': 'Âm thanh truyền trực tiếp giữa người chơi; máy chủ này chỉ kết nối cuộc gọi.', 'Small room: up to eight players. Some networks need TURN support.': 'Phòng nhỏ tối đa tám người. Một số mạng cần máy chủ TURN.', 'Connected to voice room {roomId}.': 'Đã kết nối phòng thoại {roomId}.', 'Requesting microphone permission…': 'Đang xin quyền sử dụng micro…', 'Left the voice room.': 'Đã rời phòng thoại.', 'Tap the page once to allow incoming voice audio.': 'Nhấp vào trang một lần để cho phép phát âm thanh thoại.', 'Voice disconnected. Rejoin to talk again.': 'Mất kết nối thoại. Hãy tham gia lại để tiếp tục.', 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.': 'Quảng trường thoại đã sẵn sàng. Nhấn Tham gia thoại để kết nối với những người chơi khác trong phòng.',
    'Enable microphone': 'Bật micro', 'Mute microphone': 'Tắt micro', 'Unmute microphone': 'Bật tiếng micro',
    'Push to talk': 'Giữ để nói', 'Open microphone': 'Mở micro', 'Microphone permission is required.': 'Cần cấp quyền sử dụng micro.',
    'Voice is not configured yet.': 'Chức năng thoại chưa được cấu hình máy chủ.',
    'Your voice will be shared with nearby players.': 'Giọng nói của bạn sẽ được truyền đến những người chơi ở gần.',
    'No one is nearby.': 'Hiện không có ai ở gần.', 'Nearby players': 'Người chơi ở gần',
    'Free conversation': 'Trò chuyện tự do với nhân vật',
    'Say hi, ask a question, or tell me something about yourself.': 'Chào hỏi, đặt câu hỏi hoặc kể cho mình nghe điều gì đó nhé.',
    'Message this character': 'Nhắn tin cho nhân vật',
    'Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.': 'Chat offline luôn miễn phí. AI cục bộ cần WebGPU và tải mô hình ở lần đầu; hội thoại được xử lý trong trình duyệt.',
    'Close pals': 'Bạn thân thiết', 'Good friends': 'Bạn tốt', 'Getting comfy': 'Dần thân quen', 'Familiar': 'Đã quen', 'New hello': 'Mới gặp',
    'Central Lobby': 'Sảnh trung tâm',
    'Players in this lobby': 'Người chơi trong sảnh này',
    'You are alone in this lobby for now.': 'Hiện tại bạn đang ở sảnh một mình.',
    'Connecting to the shared lobby…': 'Đang kết nối đến sảnh chung…',
    'Shared lobby connected.': 'Đã kết nối đến sảnh chung.',
    'Online lobby is not configured yet.': 'Sảnh trực tuyến chưa được cấu hình.',
    'Shared lobby disconnected. Reconnecting is not automatic yet.': 'Đã mất kết nối sảnh chung. Hiện chưa hỗ trợ tự kết nối lại.',
    'Up to 32 people can share the central lobby.': 'Tối đa 32 người có thể cùng vào sảnh trung tâm.',
    'Central Lobby presence only shares your display name and location in this room.': 'Sảnh trung tâm chỉ chia sẻ tên hiển thị và vị trí của bạn trong phòng này.',
  },
  ja: {
    'MY WORLD': 'マイワールド', 'Switch world': 'ワールド切替', 'Autosaved locally': 'この端末に自動保存',
    'Rename': '名前を変更', 'Copy': 'コピー', 'Delete': '削除', 'Import': 'インポート', 'Export world': 'ワールドを書き出す',
    'Backup all': 'すべてバックアップ', 'Save world': 'ワールドを保存', 'Play': 'プレイ', 'Back to Build': 'ビルドに戻る',
    'Player': 'プレイヤー', 'YOUR SPACES': 'あなたのスペース', 'MY WORLDS': 'マイワールド',
    'My Worlds': 'マイワールド', 'Shared with me': '共有されたワールド', 'Community': 'コミュニティ',
    'Your worlds start private. Invite friends when you are ready.': 'ワールドは最初は非公開です。準備ができたら友達を招待しましょう。',
    'CREATIVE MODE': 'クリエイティブモード', 'NO QUESTS': 'クエスト不要',
    'Editing tools': '編集ツール', 'Select': '選択', 'Paint': 'ペイント', 'Erase': '消去',
    'History': '履歴', 'Undo': '元に戻す', 'Redo': 'やり直す', 'Canvas zoom': 'キャンバスのズーム',
    'Fit': '全体表示', 'Click': 'クリック', 'place': '配置', 'Wheel': 'ホイール', 'zoom': 'ズーム',
    'undo': '元に戻す', 'Explore mode': '探索モード', 'Explore your world.': '自分のワールドを探索しよう。',
    'LOCAL WORLD': 'ローカルワールド', 'World navigation': 'ワールドナビゲーション', 'World collections': 'ワールドコレクション',
    'Create world': 'ワールドを作成', 'Build your world': 'ワールドを作ろう', 'BUILD YOUR WORLD': 'ワールドを作ろう',
    'Asset library': 'アセットライブラリ', 'Asset category': 'アセットカテゴリ', 'Terrain': '地形',
    'Nature': '自然', 'Friends': '仲間', 'Build': '建築', 'Find a friend': '仲間を探す',
    'Search 64 characters...': '64人のキャラクターを検索...', 'Available assets': '利用可能なアセット',
    'Grass': '草', 'Water': '水', 'Stone': '石', 'Sand': '砂', 'Tree': '木', 'Flower': '花',
    'YOUR SOURCE ART': '元のイラスト', 'Character Studio': 'キャラクタースタジオ',
    '＋ Import character image': '＋ キャラクター画像を読み込む', 'PNG, JPG or WebP · up to 8 MB per image': 'PNG、JPG、WebP · 画像1枚最大8MB',
    'Close editor': 'エディターを閉じる', 'NON-DESTRUCTIVE SOURCE EDIT': '元画像を保持して編集',
    'Background cleanup': '背景を削除', 'Brush': 'ブラシ', 'Magic erase': 'マジック消去', 'Auto edge erase': '境界を自動消去',
    'Color tolerance': '色の許容範囲', 'Restore': '復元', 'Reset to original': '元画像に戻す',
    'Save edit': '編集を保存', 'Export transparent PNG': '透過PNGを書き出す',
    'Erase background pixels, then save your edit.': '背景ピクセルを消去して編集内容を保存します。',
    'How to build': '作り方', 'Selected object': '選択中のオブジェクト', 'SELECTED OBJECT': '選択中のオブジェクト',
    'Duplicate': '複製', 'Lock': 'ロック', 'Unlock': 'ロック解除', 'Delete object': 'オブジェクトを削除',
    'LOCAL AUTOSAVE': 'ローカル自動保存', 'Chat freely': '自由に会話', 'Clear chat': '会話を消去',
    'Load on-device AI': '端末内AIを読み込む', 'Spend time together': '一緒に過ごす',
    '◉ Picnic': '◉ ピクニック', '✦ Stargaze': '✦ 星空を見る', '▣ Save photo': '▣ 写真を保存',
    'How are you?': '元気？', 'Your hobbies': '好きなこと', 'A story': '物語を聞く',
    'Write a message…': 'メッセージを書く…', 'Send': '送信', 'Listen': '聞く', 'Encourage': '励ます', 'Joke': '冗談',
    'Give gift': 'プレゼントする', 'Accept optional request': 'お願いを受ける（任意）', 'This friend has no request.': 'この友達からのお願いはありません。',
    'Multiverse Storybook': 'マルチバース・ストーリーブック', 'Ask for a story': '物語を聞く',
    'Game world': 'ゲームの世界', 'Character': 'キャラクター', 'Listen to this tale': 'この物語を聞く',
    'Surprise me': 'おまかせ', 'Close': '閉じる', 'Previous part': '前の章', 'Next part': '次の章',
    'Choose another tale': '別の物語を選ぶ', 'Close story': '物語を閉じる',
    'Read the official character introduction': '公式キャラクター紹介を読む',
    'Social emotes': 'ソーシャルエモート', '👋 Wave': '👋 手を振る', '♡ Heart': '♡ ハート', '♪ Dance': '♪ ダンス', '✦ Cheer': '✦ 応援',
    'Language': '言語', 'Multiverse Lobby': 'マルチバース・ロビー',
    '✦ Lobby': '✦ ロビー',
    'Voice Plaza is a preview. A shared voice service is not connected yet.': 'ボイス広場はプレビューです。共有ボイスサービスはまだ接続されていません。',
    'This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.': 'ストーリーブック入口はローカルプレビューです。マルチプレイヤー移動はまだ接続されていません。',
    'Gateway preview only. This destination world is not connected yet.': 'ゲートのプレビューです。移動先のワールドはまだ接続されていません。', 'Enter lobby': 'ロビーに入る',
    'Grand Atrium': '大アトリウム', 'Voice plaza': 'ボイス広場', 'Community commons': 'コミュニティ広場',
    'Voice Plaza': 'ボイス広場', 'Voice room code': 'ボイスルームコード', 'Voice chat': 'ボイスチャット', 'Join voice': 'ボイスに参加', 'Leave voice': 'ボイスから退出', 'Audio is peer-to-peer; this service only connects the calls.': '音声はプレイヤー間で直接送信され、このサービスは接続の確立だけを行います。', 'Small room: up to eight players. Some networks need TURN support.': '小規模ルームは最大8人です。一部のネットワークではTURNが必要です。', 'Connected to voice room {roomId}.': 'ボイスルーム {roomId} に接続しました。', 'Requesting microphone permission…': 'マイクの使用許可を確認しています…', 'Left the voice room.': 'ボイスルームから退出しました。', 'Tap the page once to allow incoming voice audio.': '受信音声を再生するにはページを一度タップしてください。', 'Voice disconnected. Rejoin to talk again.': 'ボイス接続が切れました。もう一度参加してください。', 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.': 'ボイス広場の準備ができました。「ボイスに参加」を押して同じルームのプレイヤーと接続してください。',
    'Enable microphone': 'マイクを有効にする', 'Mute microphone': 'マイクをミュート', 'Unmute microphone': 'ミュート解除',
    'Push to talk': 'プッシュ・トゥ・トーク', 'Open microphone': 'マイクを開く',
    'Microphone permission is required.': 'マイクの使用許可が必要です。',
    'Voice is not configured yet.': 'ボイスサーバーはまだ設定されていません。',
    'Your voice will be shared with nearby players.': 'あなたの声は近くのプレイヤーに届きます。',
    'No one is nearby.': '近くにプレイヤーはいません。', 'Nearby players': '近くのプレイヤー',
    'Free conversation': 'キャラクターと自由に会話',
    'Say hi, ask a question, or tell me something about yourself.': '挨拶したり、質問したり、自分のことを話してみてね。',
    'Message this character': 'このキャラクターにメッセージを送る',
    'Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.': 'オフライン会話は無料です。端末内AIはWebGPUが必要で、初回にモデルをダウンロードします。会話はブラウザー内で処理されます。',
    'Close pals': '親友', 'Good friends': '仲良し', 'Getting comfy': '仲良くなってきた', 'Familiar': '顔なじみ', 'New hello': '初めまして',
    'Central Lobby': '中央ロビー',
    'Players in this lobby': 'このロビーのプレイヤー',
    'You are alone in this lobby for now.': '今はまだロビーにあなた一人です。',
    'Connecting to the shared lobby…': '共有ロビーに接続中…',
    'Shared lobby connected.': '共有ロビーに接続しました。',
    'Online lobby is not configured yet.': 'オンラインロビーはまだ設定されていません。',
    'Shared lobby disconnected. Reconnecting is not automatic yet.': '共有ロビーとの接続が切れました。自動再接続にはまだ対応していません。',
    'Up to 32 people can share the central lobby.': '中央ロビーには最大32人が一緒に参加できます。',
    'Central Lobby presence only shares your display name and location in this room.': '中央ロビーでは、この部屋での表示名と位置のみが共有されます。',
  },
  'zh-CN': {
    'MY WORLD': '我的世界', 'Switch world': '切换世界', 'Autosaved locally': '已自动保存在本地',
    'Rename': '重命名', 'Copy': '复制', 'Delete': '删除', 'Import': '导入', 'Export world': '导出世界',
    'Backup all': '备份全部', 'Save world': '保存世界', 'Play': '开始游玩', 'Back to Build': '返回建造',
    'Player': '玩家', 'YOUR SPACES': '你的空间', 'MY WORLDS': '我的世界',
    'My Worlds': '我的世界', 'Shared with me': '与我共享', 'Community': '社区',
    'Your worlds start private. Invite friends when you are ready.': '你的世界默认是私密的，准备好后再邀请朋友。',
    'CREATIVE MODE': '创造模式', 'NO QUESTS': '无需任务',
    'Editing tools': '编辑工具', 'Select': '选择', 'Paint': '绘制', 'Erase': '擦除',
    'History': '历史记录', 'Undo': '撤销', 'Redo': '重做', 'Canvas zoom': '画布缩放',
    'Fit': '适应窗口', 'Click': '点击', 'place': '放置', 'Wheel': '滚轮', 'zoom': '缩放',
    'undo': '撤销', 'Explore mode': '探索模式', 'Explore your world.': '探索你的世界。',
    'LOCAL WORLD': '本地世界', 'World navigation': '世界导航', 'World collections': '世界收藏',
    'Create world': '创建世界', 'Build your world': '建造你的世界', 'BUILD YOUR WORLD': '建造你的世界',
    'Asset library': '素材库', 'Asset category': '素材类别', 'Terrain': '地形',
    'Nature': '自然', 'Friends': '伙伴', 'Build': '建筑', 'Find a friend': '寻找伙伴',
    'Search 64 characters...': '搜索64位角色...', 'Available assets': '可用素材',
    'Grass': '草地', 'Water': '水', 'Stone': '石头', 'Sand': '沙地', 'Tree': '树木', 'Flower': '花朵',
    'YOUR SOURCE ART': '你的原始素材', 'Character Studio': '角色工作室',
    '＋ Import character image': '＋ 导入角色图片', 'PNG, JPG or WebP · up to 8 MB per image': 'PNG、JPG 或 WebP · 每张图片最多 8 MB',
    'Close editor': '关闭编辑器', 'NON-DESTRUCTIVE SOURCE EDIT': '非破坏性源图编辑',
    'Background cleanup': '背景清理', 'Brush': '画笔', 'Magic erase': '智能擦除', 'Auto edge erase': '自动边缘擦除',
    'Color tolerance': '颜色容差', 'Restore': '恢复', 'Reset to original': '恢复原图',
    'Save edit': '保存编辑', 'Export transparent PNG': '导出透明 PNG',
    'Erase background pixels, then save your edit.': '擦除背景像素，然后保存编辑。',
    'How to build': '建造指南', 'Selected object': '已选对象', 'SELECTED OBJECT': '已选对象',
    'Duplicate': '复制对象', 'Lock': '锁定', 'Unlock': '解锁', 'Delete object': '删除对象',
    'LOCAL AUTOSAVE': '本地自动保存', 'Chat freely': '自由聊天', 'Clear chat': '清除聊天记录',
    'Load on-device AI': '加载本地 AI', 'Spend time together': '一起度过时光',
    '◉ Picnic': '◉ 野餐', '✦ Stargaze': '✦ 观星', '▣ Save photo': '▣ 保存照片',
    'How are you?': '你今天怎么样？', 'Your hobbies': '你的爱好', 'A story': '讲个故事',
    'Write a message…': '输入消息…', 'Send': '发送', 'Listen': '倾听', 'Encourage': '鼓励', 'Joke': '开个玩笑',
    'Give gift': '赠送礼物', 'Accept optional request': '接受可选请求', 'This friend has no request.': '这位朋友暂时没有请求。',
    'Multiverse Storybook': '多元宇宙故事集', 'Ask for a story': '请讲个故事',
    'Game world': '游戏世界', 'Character': '角色', 'Listen to this tale': '听这个故事',
    'Surprise me': '随机选择', 'Close': '关闭', 'Previous part': '上一章', 'Next part': '下一章',
    'Choose another tale': '选择另一个故事', 'Close story': '关闭故事',
    'Read the official character introduction': '阅读官方角色介绍',
    'Social emotes': '社交表情', '👋 Wave': '👋 挥手', '♡ Heart': '♡ 爱心', '♪ Dance': '♪ 跳舞', '✦ Cheer': '✦ 欢呼',
    'Language': '语言', 'Multiverse Lobby': '多元宇宙大厅',
    '✦ Lobby': '✦ 大厅',
    'Voice Plaza is a preview. A shared voice service is not connected yet.': '语音广场目前仅为预览，共享语音服务尚未连接。',
    'This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.': '故事书入口目前是本地预览，多人世界传送尚未连接。',
    'Gateway preview only. This destination world is not connected yet.': '这只是传送门预览，目标世界尚未连接。', 'Enter lobby': '进入大厅',
    'Grand Atrium': '中央大厅', 'Voice plaza': '语音广场', 'Community commons': '社区中心',
    'Voice Plaza': '语音广场', 'Voice room code': '语音房间代码', 'Voice chat': '语音聊天', 'Join voice': '加入语音', 'Leave voice': '离开语音房间', 'Audio is peer-to-peer; this service only connects the calls.': '音频在玩家之间点对点传输；此服务只负责建立连接。', 'Small room: up to eight players. Some networks need TURN support.': '小型房间最多容纳八名玩家。某些网络需要 TURN 中继支持。', 'Connected to voice room {roomId}.': '已连接语音房间 {roomId}。', 'Requesting microphone permission…': '正在请求麦克风权限…', 'Left the voice room.': '已离开语音房间。', 'Tap the page once to allow incoming voice audio.': '点击一次页面以允许播放接收的语音。', 'Voice disconnected. Rejoin to talk again.': '语音连接已断开。请重新加入以继续通话。', 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.': '语音广场已准备就绪。点击“加入语音”即可连接房间中的其他玩家。',
    'Enable microphone': '开启麦克风', 'Mute microphone': '静音麦克风', 'Unmute microphone': '取消静音',
    'Push to talk': '按住说话', 'Open microphone': '打开麦克风',
    'Microphone permission is required.': '需要麦克风权限。',
    'Voice is not configured yet.': '语音服务器尚未配置。',
    'Your voice will be shared with nearby players.': '你的声音会传给附近的玩家。',
    'No one is nearby.': '附近没有其他玩家。', 'Nearby players': '附近玩家',
    'Free conversation': '与角色自由聊天',
    'Say hi, ask a question, or tell me something about yourself.': '打个招呼、问个问题，或分享一点你的故事吧。',
    'Message this character': '给这位角色发消息',
    'Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.': '离线聊天始终免费。本地 AI 需要 WebGPU，并会在首次使用时下载模型文件；对话在浏览器中处理。',
    'Close pals': '亲密伙伴', 'Good friends': '好朋友', 'Getting comfy': '渐渐熟悉', 'Familiar': '熟悉', 'New hello': '初次见面',
    'Central Lobby': '中央大厅',
    'Players in this lobby': '大厅中的玩家',
    'You are alone in this lobby for now.': '目前大厅里只有你。',
    'Connecting to the shared lobby…': '正在连接共享大厅…',
    'Shared lobby connected.': '已连接共享大厅。',
    'Online lobby is not configured yet.': '在线大厅尚未配置。',
    'Shared lobby disconnected. Reconnecting is not automatic yet.': '共享大厅连接已断开，目前尚不支持自动重连。',
    'Up to 32 people can share the central lobby.': '中央大厅最多可容纳32名玩家。',
    'Central Lobby presence only shares your display name and location in this room.': '中央大厅仅会共享你在此房间中的显示名称和位置。',
  },
  hi: {
    'MY WORLD': 'मेरी दुनिया', 'Switch world': 'दुनिया बदलें', 'Autosaved locally': 'डिवाइस पर अपने-आप सहेजा गया',
    'Rename': 'नाम बदलें', 'Copy': 'कॉपी करें', 'Delete': 'हटाएँ', 'Import': 'आयात करें', 'Export world': 'दुनिया निर्यात करें',
    'Backup all': 'सबका बैकअप', 'Save world': 'दुनिया सहेजें', 'Play': 'खेलें', 'Back to Build': 'निर्माण पर लौटें',
    'Player': 'खिलाड़ी', 'YOUR SPACES': 'आपकी जगहें', 'MY WORLDS': 'मेरी दुनियाएँ',
    'My Worlds': 'मेरी दुनियाएँ', 'Shared with me': 'मेरे साथ साझा', 'Community': 'समुदाय',
    'Your worlds start private. Invite friends when you are ready.': 'आपकी दुनिया पहले निजी रहती है। तैयार होने पर दोस्तों को आमंत्रित करें।',
    'CREATIVE MODE': 'रचनात्मक मोड', 'NO QUESTS': 'कोई मिशन अनिवार्य नहीं',
    'Editing tools': 'संपादन उपकरण', 'Select': 'चुनें', 'Paint': 'रंग भरें', 'Erase': 'मिटाएँ',
    'History': 'इतिहास', 'Undo': 'पूर्ववत', 'Redo': 'फिर से करें', 'Canvas zoom': 'कैनवास ज़ूम',
    'Fit': 'फिट करें', 'Click': 'क्लिक', 'place': 'रखें', 'Wheel': 'माउस व्हील', 'zoom': 'ज़ूम',
    'undo': 'पूर्ववत', 'Explore mode': 'खोज मोड', 'Explore your world.': 'अपनी दुनिया का अन्वेषण करें।',
    'LOCAL WORLD': 'स्थानीय दुनिया', 'World navigation': 'दुनिया नेविगेशन', 'World collections': 'दुनिया संग्रह',
    'Create world': 'दुनिया बनाएँ', 'Build your world': 'अपनी दुनिया बनाएँ', 'BUILD YOUR WORLD': 'अपनी दुनिया बनाएँ',
    'Asset library': 'सामग्री पुस्तकालय', 'Asset category': 'सामग्री श्रेणी', 'Terrain': 'भूमि',
    'Nature': 'प्रकृति', 'Friends': 'दोस्त', 'Build': 'निर्माण', 'Find a friend': 'दोस्त खोजें',
    'Search 64 characters...': '64 पात्रों में खोजें...', 'Available assets': 'उपलब्ध सामग्री',
    'Grass': 'घास', 'Water': 'पानी', 'Stone': 'पत्थर', 'Sand': 'रेत', 'Tree': 'पेड़', 'Flower': 'फूल',
    'YOUR SOURCE ART': 'आपकी मूल कला', 'Character Studio': 'चरित्र स्टूडियो',
    '＋ Import character image': '＋ चरित्र चित्र आयात करें', 'PNG, JPG or WebP · up to 8 MB per image': 'PNG, JPG या WebP · प्रति चित्र अधिकतम 8 MB',
    'Close editor': 'संपादक बंद करें', 'NON-DESTRUCTIVE SOURCE EDIT': 'मूल चित्र सुरक्षित रखकर संपादन',
    'Background cleanup': 'पृष्ठभूमि साफ़ करें', 'Brush': 'ब्रश', 'Magic erase': 'मैजिक मिटाएँ', 'Auto edge erase': 'किनारा अपने-आप मिटाएँ',
    'Color tolerance': 'रंग सहनशीलता', 'Restore': 'बहाल करें', 'Reset to original': 'मूल पर लौटें',
    'Save edit': 'संपादन सहेजें', 'Export transparent PNG': 'पारदर्शी PNG निर्यात करें',
    'Erase background pixels, then save your edit.': 'पृष्ठभूमि पिक्सेल मिटाएँ और संपादन सहेजें।',
    'How to build': 'बनाने का तरीका', 'Selected object': 'चुनी गई वस्तु', 'SELECTED OBJECT': 'चुनी गई वस्तु',
    'Duplicate': 'प्रतिलिपि', 'Lock': 'लॉक करें', 'Unlock': 'अनलॉक करें', 'Delete object': 'वस्तु हटाएँ',
    'LOCAL AUTOSAVE': 'स्थानीय स्वतः सहेजना', 'Chat freely': 'खुलकर बात करें', 'Clear chat': 'चैट मिटाएँ',
    'Load on-device AI': 'डिवाइस पर AI लोड करें', 'Spend time together': 'साथ समय बिताएँ',
    '◉ Picnic': '◉ पिकनिक', '✦ Stargaze': '✦ तारे देखें', '▣ Save photo': '▣ फ़ोटो सहेजें',
    'How are you?': 'आप कैसे हैं?', 'Your hobbies': 'आपकी रुचियाँ', 'A story': 'एक कहानी',
    'Write a message…': 'संदेश लिखें…', 'Send': 'भेजें', 'Listen': 'सुनें', 'Encourage': 'हौसला बढ़ाएँ', 'Joke': 'मज़ाक',
    'Give gift': 'उपहार दें', 'Accept optional request': 'वैकल्पिक अनुरोध स्वीकारें', 'This friend has no request.': 'इस दोस्त का कोई अनुरोध नहीं है।',
    'Multiverse Storybook': 'मल्टीवर्स कहानी-पुस्तक', 'Ask for a story': 'कहानी सुनाएँ',
    'Game world': 'गेम की दुनिया', 'Character': 'पात्र', 'Listen to this tale': 'यह कहानी सुनें',
    'Surprise me': 'कोई कहानी चुनें', 'Close': 'बंद करें', 'Previous part': 'पिछला भाग', 'Next part': 'अगला भाग',
    'Choose another tale': 'दूसरी कहानी चुनें', 'Close story': 'कहानी बंद करें',
    'Read the official character introduction': 'आधिकारिक पात्र परिचय पढ़ें',
    'Social emotes': 'सामाजिक भाव', '👋 Wave': '👋 हाथ हिलाएँ', '♡ Heart': '♡ दिल', '♪ Dance': '♪ नाचें', '✦ Cheer': '✦ उत्साह बढ़ाएँ',
    'Language': 'भाषा', 'Multiverse Lobby': 'मल्टीवर्स लॉबी',
    '✦ Lobby': '✦ लॉबी',
    'Voice Plaza is a preview. A shared voice service is not connected yet.': 'वॉइस प्लाज़ा अभी केवल पूर्वावलोकन है। साझा वॉइस सेवा अभी जुड़ी नहीं है।',
    'This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.': 'स्टोरीबुक प्रवेश अभी स्थानीय पूर्वावलोकन है। मल्टीप्लेयर यात्रा अभी जुड़ी नहीं है।',
    'Gateway preview only. This destination world is not connected yet.': 'यह केवल गेटवे पूर्वावलोकन है। गंतव्य दुनिया अभी जुड़ी नहीं है।', 'Enter lobby': 'लॉबी में जाएँ',
    'Grand Atrium': 'विशाल प्रांगण', 'Voice plaza': 'वॉइस चौक', 'Community commons': 'समुदाय केंद्र',
    'Voice Plaza': 'वॉइस प्लाज़ा', 'Voice room code': 'वॉइस रूम कोड', 'Voice chat': 'वॉइस चैट', 'Join voice': 'वॉइस में जुड़ें', 'Leave voice': 'वॉइस रूम छोड़ें', 'Audio is peer-to-peer; this service only connects the calls.': 'ऑडियो खिलाड़ियों के बीच सीधे भेजा जाता है; यह सेवा केवल कॉल का कनेक्शन बनाती है।', 'Small room: up to eight players. Some networks need TURN support.': 'छोटे कमरे में अधिकतम आठ खिलाड़ी। कुछ नेटवर्क को TURN सहायता चाहिए।', 'Connected to voice room {roomId}.': 'वॉइस रूम {roomId} से जुड़ गए।', 'Requesting microphone permission…': 'माइक्रोफ़ोन की अनुमति माँगी जा रही है…', 'Left the voice room.': 'वॉइस रूम छोड़ दिया गया।', 'Tap the page once to allow incoming voice audio.': 'आने वाली आवाज़ सुनने के लिए पेज पर एक बार टैप करें।', 'Voice disconnected. Rejoin to talk again.': 'वॉइस कनेक्शन टूट गया। बात करने के लिए फिर से जुड़ें।', 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.': 'वॉइस प्लाज़ा तैयार है। इस कमरे के खिलाड़ियों से जुड़ने के लिए वॉइस में जुड़ें दबाएँ।',
    'Enable microphone': 'माइक्रोफ़ोन चालू करें', 'Mute microphone': 'माइक्रोफ़ोन म्यूट करें', 'Unmute microphone': 'माइक्रोफ़ोन अनम्यूट करें',
    'Push to talk': 'बोलने के लिए दबाएँ', 'Open microphone': 'माइक्रोफ़ोन खोलें',
    'Microphone permission is required.': 'माइक्रोफ़ोन की अनुमति आवश्यक है।',
    'Voice is not configured yet.': 'वॉइस सर्वर अभी कॉन्फ़िगर नहीं है।',
    'Your voice will be shared with nearby players.': 'आपकी आवाज़ पास के खिलाड़ियों तक पहुँचेगी।',
    'No one is nearby.': 'आस-पास कोई खिलाड़ी नहीं है।', 'Nearby players': 'पास के खिलाड़ी',
    'Free conversation': 'इस पात्र से खुलकर बात करें',
    'Say hi, ask a question, or tell me something about yourself.': 'नमस्ते कहें, सवाल पूछें या अपने बारे में कुछ बताएँ।',
    'Message this character': 'इस पात्र को संदेश भेजें',
    'Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.': 'ऑफ़लाइन चैट हमेशा मुफ़्त है। डिवाइस AI के लिए WebGPU चाहिए और पहली बार मॉडल डाउनलोड होगा; बातचीत आपके ब्राउज़र में चलती है।',
    'Close pals': 'गहरे दोस्त', 'Good friends': 'अच्छे दोस्त', 'Getting comfy': 'दोस्ती बढ़ रही है', 'Familiar': 'पहचान हो गई', 'New hello': 'नई मुलाक़ात',
    'Central Lobby': 'केंद्रीय लॉबी',
    'Players in this lobby': 'इस लॉबी में खिलाड़ी',
    'You are alone in this lobby for now.': 'अभी इस लॉबी में आप अकेले हैं।',
    'Connecting to the shared lobby…': 'साझा लॉबी से जुड़ रहे हैं…',
    'Shared lobby connected.': 'साझा लॉबी से कनेक्शन हो गया।',
    'Online lobby is not configured yet.': 'ऑनलाइन लॉबी अभी कॉन्फ़िगर नहीं है।',
    'Shared lobby disconnected. Reconnecting is not automatic yet.': 'साझा लॉबी का कनेक्शन टूट गया। अभी अपने-आप दोबारा जुड़ना उपलब्ध नहीं है।',
    'Up to 32 people can share the central lobby.': 'केंद्रीय लॉबी में अधिकतम 32 खिलाड़ी साथ आ सकते हैं।',
    'Central Lobby presence only shares your display name and location in this room.': 'केंद्रीय लॉबी में केवल आपका दिखने वाला नाम और इस कमरे में आपकी जगह साझा होती है।',
  },
  ko: {
    'MY WORLD': '나의 월드', 'Switch world': '월드 전환', 'Autosaved locally': '기기에 자동 저장됨',
    'Rename': '이름 변경', 'Copy': '복사', 'Delete': '삭제', 'Import': '가져오기', 'Export world': '월드 내보내기',
    'Backup all': '전체 백업', 'Save world': '월드 저장', 'Play': '플레이', 'Back to Build': '건축으로 돌아가기',
    'Player': '플레이어', 'YOUR SPACES': '나의 공간', 'MY WORLDS': '나의 월드',
    'My Worlds': '나의 월드', 'Shared with me': '공유받은 월드', 'Community': '커뮤니티',
    'Your worlds start private. Invite friends when you are ready.': '월드는 기본적으로 비공개입니다. 준비되면 친구를 초대하세요.',
    'CREATIVE MODE': '크리에이티브 모드', 'NO QUESTS': '퀘스트 필수 아님',
    'Editing tools': '편집 도구', 'Select': '선택', 'Paint': '칠하기', 'Erase': '지우기',
    'History': '기록', 'Undo': '실행 취소', 'Redo': '다시 실행', 'Canvas zoom': '캔버스 확대/축소',
    'Fit': '화면 맞춤', 'Click': '클릭', 'place': '배치', 'Wheel': '휠', 'zoom': '확대',
    'undo': '실행 취소', 'Explore mode': '탐험 모드', 'Explore your world.': '나만의 월드를 탐험하세요.',
    'LOCAL WORLD': '로컬 월드', 'World navigation': '월드 탐색', 'World collections': '월드 모음',
    'Create world': '월드 만들기', 'Build your world': '월드 만들기', 'BUILD YOUR WORLD': '월드 만들기',
    'Asset library': '에셋 라이브러리', 'Asset category': '에셋 카테고리', 'Terrain': '지형',
    'Nature': '자연', 'Friends': '친구', 'Build': '건축', 'Find a friend': '친구 찾기',
    'Search 64 characters...': '64명의 캐릭터 검색...', 'Available assets': '사용 가능한 에셋',
    'Grass': '잔디', 'Water': '물', 'Stone': '돌', 'Sand': '모래', 'Tree': '나무', 'Flower': '꽃',
    'YOUR SOURCE ART': '내 원본 아트', 'Character Studio': '캐릭터 스튜디오',
    '＋ Import character image': '＋ 캐릭터 이미지 가져오기', 'PNG, JPG or WebP · up to 8 MB per image': 'PNG, JPG 또는 WebP · 이미지당 최대 8MB',
    'Close editor': '편집기 닫기', 'NON-DESTRUCTIVE SOURCE EDIT': '원본을 보존하는 편집',
    'Background cleanup': '배경 정리', 'Brush': '브러시', 'Magic erase': '매직 지우기', 'Auto edge erase': '가장자리 자동 지우기',
    'Color tolerance': '색상 허용 오차', 'Restore': '복원', 'Reset to original': '원본으로 초기화',
    'Save edit': '편집 저장', 'Export transparent PNG': '투명 PNG 내보내기',
    'Erase background pixels, then save your edit.': '배경 픽셀을 지운 뒤 편집 내용을 저장하세요.',
    'How to build': '건축 방법', 'Selected object': '선택한 오브젝트', 'SELECTED OBJECT': '선택한 오브젝트',
    'Duplicate': '복제', 'Lock': '잠금', 'Unlock': '잠금 해제', 'Delete object': '오브젝트 삭제',
    'LOCAL AUTOSAVE': '로컬 자동 저장', 'Chat freely': '자유롭게 대화', 'Clear chat': '대화 지우기',
    'Load on-device AI': '기기 내 AI 불러오기', 'Spend time together': '함께 시간 보내기',
    '◉ Picnic': '◉ 피크닉', '✦ Stargaze': '✦ 별 보기', '▣ Save photo': '▣ 사진 저장',
    'How are you?': '오늘 어때요?', 'Your hobbies': '좋아하는 것', 'A story': '이야기 듣기',
    'Write a message…': '메시지 입력…', 'Send': '보내기', 'Listen': '들어주기', 'Encourage': '응원하기', 'Joke': '농담',
    'Give gift': '선물하기', 'Accept optional request': '선택 요청 수락', 'This friend has no request.': '이 친구에게는 요청이 없습니다.',
    'Multiverse Storybook': '멀티버스 스토리북', 'Ask for a story': '이야기 부탁하기',
    'Game world': '게임 세계', 'Character': '캐릭터', 'Listen to this tale': '이 이야기 듣기',
    'Surprise me': '무작위 선택', 'Close': '닫기', 'Previous part': '이전 장', 'Next part': '다음 장',
    'Choose another tale': '다른 이야기 선택', 'Close story': '이야기 닫기',
    'Read the official character introduction': '공식 캐릭터 소개 읽기',
    'Social emotes': '소셜 이모트', '👋 Wave': '👋 손 흔들기', '♡ Heart': '♡ 하트', '♪ Dance': '♪ 춤추기', '✦ Cheer': '✦ 응원',
    'Language': '언어', 'Multiverse Lobby': '멀티버스 로비',
    '✦ Lobby': '✦ 로비',
    'Voice Plaza is a preview. A shared voice service is not connected yet.': '보이스 플라자는 미리보기입니다. 공유 음성 서비스는 아직 연결되지 않았습니다.',
    'This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.': '스토리북 입구는 로컬 미리보기입니다. 멀티플레이어 이동은 아직 연결되지 않았습니다.',
    'Gateway preview only. This destination world is not connected yet.': '게이트 미리보기입니다. 목적지 월드는 아직 연결되지 않았습니다.', 'Enter lobby': '로비 입장',
    'Grand Atrium': '대형 아트리움', 'Voice plaza': '보이스 광장', 'Community commons': '커뮤니티 공간',
    'Voice Plaza': '보이스 플라자', 'Voice room code': '보이스 룸 코드', 'Voice chat': '음성 채팅', 'Join voice': '음성 채널 참가', 'Leave voice': '음성 채널 나가기', 'Audio is peer-to-peer; this service only connects the calls.': '오디오는 플레이어끼리 직접 전송되며, 이 서비스는 연결 설정만 담당합니다.', 'Small room: up to eight players. Some networks need TURN support.': '소규모 방은 최대 8명입니다. 일부 네트워크에서는 TURN 중계가 필요합니다.', 'Connected to voice room {roomId}.': '음성 방 {roomId}에 연결되었습니다.', 'Requesting microphone permission…': '마이크 권한을 요청하는 중…', 'Left the voice room.': '음성 방에서 나왔습니다.', 'Tap the page once to allow incoming voice audio.': '수신 음성을 재생하려면 페이지를 한 번 탭하세요.', 'Voice disconnected. Rejoin to talk again.': '음성 연결이 끊겼습니다. 다시 참가해 주세요.', 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.': '보이스 플라자가 준비되었습니다. 음성 참가를 눌러 같은 방의 플레이어와 연결하세요.',
    'Enable microphone': '마이크 켜기', 'Mute microphone': '마이크 음소거', 'Unmute microphone': '마이크 음소거 해제',
    'Push to talk': '눌러서 말하기', 'Open microphone': '마이크 열기',
    'Microphone permission is required.': '마이크 권한이 필요합니다.',
    'Voice is not configured yet.': '음성 서버가 아직 설정되지 않았습니다.',
    'Your voice will be shared with nearby players.': '내 목소리가 근처 플레이어에게 전달됩니다.',
    'No one is nearby.': '근처에 플레이어가 없습니다.', 'Nearby players': '근처 플레이어',
    'Free conversation': '캐릭터와 자유롭게 대화하기',
    'Say hi, ask a question, or tell me something about yourself.': '인사하거나 질문하거나 네 이야기를 들려줘.',
    'Message this character': '이 캐릭터에게 메시지 보내기',
    'Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.': '오프라인 대화는 항상 무료입니다. 기기 내 AI는 WebGPU가 필요하며 처음에 모델을 다운로드합니다. 대화는 브라우저에서 처리됩니다.',
    'Close pals': '절친', 'Good friends': '좋은 친구', 'Getting comfy': '점점 친해지는 중', 'Familiar': '낯익은 사이', 'New hello': '첫 만남',
    'Central Lobby': '중앙 로비',
    'Players in this lobby': '이 로비의 플레이어',
    'You are alone in this lobby for now.': '아직 이 로비에는 나 혼자 있어요.',
    'Connecting to the shared lobby…': '공유 로비에 연결하는 중…',
    'Shared lobby connected.': '공유 로비에 연결되었습니다.',
    'Online lobby is not configured yet.': '온라인 로비가 아직 설정되지 않았습니다.',
    'Shared lobby disconnected. Reconnecting is not automatic yet.': '공유 로비 연결이 끊겼습니다. 아직 자동 재연결은 지원하지 않습니다.',
    'Up to 32 people can share the central lobby.': '중앙 로비에는 최대 32명이 함께 입장할 수 있습니다.',
    'Central Lobby presence only shares your display name and location in this room.': '중앙 로비에서는 이 방에서 표시되는 이름과 위치만 공유됩니다.',
  }
};

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && (APP_LANGUAGES as readonly string[]).includes(value);
}

export function getSavedAppLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const value = window.localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    return isAppLanguage(value) ? value : 'en';
  } catch {
    return 'en';
  }
}

export function saveAppLanguage(language: AppLanguage): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, language); } catch { /* Session setting still works. */ }
}

export function translate(key: string, language: AppLanguage, values: Record<string, string | number> = {}): string {
  const translated = PHRASES[language][key] ?? key;
  return translated.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : '{' + name + '}'
  );
}

const ORIGINAL_TEXT = new WeakMap<Text, string>();

function applyTextNode(node: Text, language: AppLanguage): void {
  const original = ORIGINAL_TEXT.get(node) ?? node.nodeValue ?? '';
  if (!ORIGINAL_TEXT.has(node)) ORIGINAL_TEXT.set(node, original);
  const trimmed = original.trim();
  if (!trimmed) return;
  const leading = original.match(/^\s*/)?.[0] ?? '';
  const trailing = original.match(/\s*$/)?.[0] ?? '';
  const translated = translate(trimmed, language);
  const output = leading + translated + trailing;
  if (node.nodeValue !== output) node.nodeValue = output;
}

export function applyAppLanguage(language: AppLanguage, root: ParentNode = document): void {
  if (typeof document === 'undefined') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    applyTextNode(node as Text, language);
    node = walker.nextNode();
  }

  const applyAttributes = (element: Element): void => {
    for (const attribute of ['placeholder', 'aria-label', 'title']) {
      const value = element.getAttribute(attribute);
      if (value === null) continue;
      const originalKey = 'data-i18n-original-' + attribute;
      if (!element.hasAttribute(originalKey)) element.setAttribute(originalKey, value);
      const original = element.getAttribute(originalKey) ?? value;
      const translated = translate(original, language);
      if (translated !== value) element.setAttribute(attribute, translated);
    }
  };

  if (root instanceof Element) applyAttributes(root);
  for (const element of root.querySelectorAll('*')) applyAttributes(element);
}
