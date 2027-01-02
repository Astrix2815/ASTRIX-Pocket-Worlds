import type { AppLanguage } from './language';
import type { NexusInteriorLayout } from './nexus-city-interiors';

type LocalizedCopy = readonly [vi:string, ja:string, zhCN:string, hi:string, ko:string];

const LANGUAGE_SLOT:Partial<Record<AppLanguage,number>>=Object.freeze({
  vi:0,ja:1,'zh-CN':2,hi:3,ko:4
});

/** English source phrase -> VI / JA / Simplified Chinese / Hindi / Korean. */
const COPY:Readonly<Record<string,LocalizedCopy>>=Object.freeze({
  'Connected world systems':['Các hệ thống thế giới đã kết nối','接続されたワールドシステム','已连接的世界系统','कनेक्टेड विश्व प्रणालियाँ','연결된 월드 시스템'],
  'ASTRIX Museum':['Bảo tàng ASTRIX','ASTRIXミュージアム','ASTRIX 收藏馆','ASTRIX संग्रहालय','ASTRIX 박물관'],
  'Co-op activities · 2–8 players':['Hoạt động hợp tác · 2–8 người chơi','協力アクティビティ · 2～8人','合作活动 · 2–8 名玩家','सहकारी गतिविधियाँ · 2–8 खिलाड़ी','협동 활동 · 2–8명'],
  'Astral Arcade':['Đấu trường Tinh Tú','アストラル・アーケード','星界街机','एस्ट्रल आर्केड','아스트랄 아케이드'],
  'Meadow Cottage':['Nhà Đồng Cỏ','メドウ・コテージ','草 meadow 小屋','घास के मैदान का कॉटेज','초원 코티지'],
  'Glasshouse Conservatory':['Nhà Kính Vườn Thực Vật','ガラス温室','玻璃温室','काँच का वनस्पति गृह','유리 온실'],
  'Meadow Rowhouse':['Nhà Phố Đồng Cỏ','メドウ・ロウハウス','草地联排屋','घास के मैदान का रो-हाउस','초원 연립주택'],
  'Riverside Cottage':['Nhà Ven Sông','川辺のコテージ','河畔小屋','नदी किनारे का कॉटेज','강변 코티지'],
  'Market Hall':['Nhà Chợ','マーケットホール','集市大厅','बाज़ार भवन','시장 회관'],
  'Clockwork Workshop':['Xưởng Đồng Hồ Cơ Khí','時計仕掛け工房','发条工坊','घड़ी机制 कार्यशाला','태엽 공방'],
  'Village Bakery':['Tiệm Bánh Làng','村のパン屋','村庄面包店','गाँव की बेकरी','마을 빵집'],
  'Artisan Guildhall':['Hội Quán Nghệ Nhân','職人ギルドホール','工匠公会大厅','कारीगर संघ भवन','장인 길드 회관'],
  'Astral Dome Observatory':['Đài Thiên Văn Mái Vòm Tinh Tú','星空ドーム天文台','星穹天文台','तारकीय गुंबद वेधशाला','별빛 돔 천문대'],
  'Meridian Clocktower':['Tháp Đồng Hồ Meridian','子午線時計塔','子午线钟楼','मेरिडियन घंटाघर','자오선 시계탑'],
  'Moon Archive':['Thư Khố Ánh Trăng','月のアーカイブ','月之档案馆','चंद्र अभिलेखागार','달빛 기록관'],
  'Creator Gallery':['Phòng Trưng Bày Sáng Tạo','クリエイターギャラリー','创作者画廊','रचनाकार गैलरी','창작자 갤러리'],
  'Willowbank Inn':['Quán Trọ Bờ Liễu','柳辺の宿','柳岸旅馆','विलो किनारे की सराय','버드나무 여관'],
  'Willow Cottage':['Nhà Liễu Rủ','柳のコテージ','柳树小屋','विलो कॉटेज','버드나무 오두막'],
  'Harbour Boathouse':['Nhà Thuyền Bến Cảng','港のボートハウス','港湾船屋','बंदरगाह नौकाघर','항구 보트하우스'],
  'Canal Corner House':['Nhà Góc Kênh Đào','運河角の家','运河转角屋','नहर के मोड़ का घर','운하 모퉁이 집'],
  'Entry console':['Bàn trang trí lối vào','玄関コンソール','入口玄关桌','प्रवेश कंसोल','현관 콘솔'],
  'A neatly arranged console table welcomes you into your town home.':['Chiếc bàn được sắp xếp gọn gàng chào đón bạn về nhà.','きれいに整えられたコンソールテーブルが、我が家へ帰ったあなたを迎えます。','摆放整齐的玄关桌欢迎你回家。','सलीके से सजी कंसोल मेज़ आपके घर में स्वागत करती है।','깔끔하게 정돈된 현관 콘솔이 집에 온 당신을 반깁니다.'],
  'Upper-floor staircase':['Cầu thang lên tầng trên','上階への階段','通往楼上的楼梯','ऊपरी मंज़िल की सीढ़ियाँ','위층 계단'],
  'The staircase leads to a quiet upstairs reading room.':['Cầu thang dẫn lên phòng đọc sách yên tĩnh ở tầng trên.','階段の先には、静かな2階の読書室があります。','楼梯通向安静的楼上阅读室。','सीढ़ियाँ ऊपर के शांत पठन कक्ष तक जाती हैं।','계단을 오르면 조용한 위층 독서실로 이어집니다.'],
  'Reading nook':['Góc đọc sách','読書コーナー','阅读角','पढ़ने का कोना','독서 공간'],
  'A bright window seat looks out over the canal and town rooftops.':['Chỗ ngồi cạnh cửa sổ sáng sủa nhìn ra con kênh và những mái nhà trong phố.','明るい窓辺の席から運河と街並みの屋根を眺められます。','明亮的窗边座位可以眺望运河和城镇屋顶。','खिड़की के पास की उजली सीट से नहर और नगर की छतें दिखती हैं।','밝은 창가 좌석에서 운하와 마을 지붕을 바라볼 수 있습니다.'],
  'Pinecrest A-Frame':['Nhà Chữ A Đỉnh Thông','パインクレストAフレーム','松岭A字屋','पाइनक्रेस्ट ए-फ्रेम','파인크레스트 A프레임'],
  'Herbalist Cabin':['Nhà Thảo Dược','薬草師の小屋','草药师小屋','जड़ी-बूटी विशेषज्ञ की कुटिया','약초사의 오두막'],
  'Sunroom Garden House':['Nhà Vườn Có Phòng Kính','サンルーム付きガーデンハウス','阳光房花园屋','सन룸 वाला बगीचा घर','선룸 정원집'],
  'Whisperwood Cottage':['Nhà Gỗ Rừng Thì Thầm','ささやきの森のコテージ','低语森林小屋','व्हिस्परवुड कॉटेज','속삭이는 숲 오두막'],

  'Shop counter':['Quầy hàng','売り場カウンター','商店柜台','दुकान का काउंटर','상점 카운터'],
  'You browse the shop counter and its daily wares.':['Bạn xem những món hàng được bày bán hôm nay.','今日の商品をカウンターで眺めます。','你浏览柜台上今日出售的商品。','आप आज काउंटर पर रखे सामान को देखते हैं।','카운터에 놓인 오늘의 상품을 둘러봅니다.'],
  'Supply shelf':['Kệ vật dụng','備品棚','用品货架','सामान की शेल्फ़','보급품 선반'],
  'The shelves hold tools and little travelling supplies.':['Trên kệ có dụng cụ và vài món đồ dành cho chuyến đi.','棚には道具や旅の小物が並んでいます。','架上摆着工具和一些旅行用品。','शेल्फ़ पर औज़ार और यात्रा का छोटा सामान रखा है।','선반에는 도구와 여행용품이 놓여 있습니다.'],
  'Shop ledger':['Sổ ghi chép cửa hàng','店の台帳','商店账簿','दुकान का बहीखाता','상점 장부'],
  'The shop ledger records the town’s deliveries.':['Sổ ghi lại những chuyến hàng được chuyển đến thị trấn.','町への配達記録が記されています。','账簿记录着运抵城镇的货物。','इसमें नगर की माल डिलीवरी का लेखा है।','마을로 들어온 물품 배송 내역이 기록되어 있습니다.'],

  'Workshop bench':['Bàn làm việc','作業台','工作台','कार्य मेज़','작업대'],
  'You inspect the tools and unfinished inventions.':['Bạn xem những dụng cụ và phát minh còn dang dở.','道具と作りかけの発明品を調べます。','你查看工具和未完成的发明。','आप औज़ारों और अधूरे आविष्कारों को देखते हैं।','도구와 미완성 발명품을 살펴봅니다.'],
  'Parts cabinet':['Tủ linh kiện','部品棚','零件柜','पुर्ज़ों की अलमारी','부품 보관장'],
  'Gears, timber and spare parts are neatly sorted here.':['Bánh răng, gỗ và linh kiện dự phòng được sắp xếp gọn gàng.','歯車や木材、予備部品がきれいに整理されています。','齿轮、木材和备用零件都整齐地分类摆放。','गियर, लकड़ी और अतिरिक्त पुर्ज़े करीने से रखे हैं।','기어와 목재, 예비 부품이 가지런히 정리되어 있습니다.'],
  'Blueprint table':['Bàn bản vẽ','設計図のテーブル','蓝图桌','नक्शे की मेज़','설계도 테이블'],
  'A new design is pinned to the workshop table.':['Một bản thiết kế mới được ghim trên bàn xưởng.','工房のテーブルに新しい設計図が留められています。','一张新设计图被钉在工坊桌上。','कार्यशाला की मेज़ पर नया डिज़ाइन लगा है।','공방 테이블에 새 설계도가 고정되어 있습니다.'],

  'Seedling beds':['Luống cây non','苗床','幼苗苗圃','पौधों की क्यारियाँ','모종 화단'],
  'The seedlings sway gently beneath the glass roof.':['Những cây non khẽ lay động dưới mái kính.','ガラス屋根の下で苗がそよそよ揺れています。','幼苗在玻璃屋顶下轻轻摇曳。','काँच की छत के नीचे पौधे धीरे-धीरे लहरा रहे हैं।','유리 지붕 아래 모종들이 살랑입니다.'],
  'Watering station':['Trạm tưới cây','水やり場','浇水站','पानी देने का स्थान','물 주는 곳'],
  'The watering station is full and ready for the next round.':['Trạm tưới đã đầy nước, sẵn sàng cho lượt tiếp theo.','水やり場には水が満ち、次の作業の準備ができています。','浇水站已经备好水，可以进行下一轮照料。','पानी देने की जगह भर चुकी है और अगली बारी के लिए तैयार है।','물 주는 곳에 물이 가득 차 다음 작업을 기다립니다.'],
  'Seed box':['Hộp hạt giống','種の箱','种子盒','बीज का डिब्बा','씨앗 상자'],
  'You find carefully labelled seeds for the next season.':['Bạn tìm thấy những hạt giống được ghi nhãn cẩn thận cho mùa tới.','次の季節のために丁寧にラベル付けされた種を見つけます。','你找到为下个季节仔细标记的种子。','आपको अगले मौसम के लिए नाम लिखे हुए बीज मिलते हैं।','다음 계절을 위해 꼼꼼히 표시된 씨앗을 찾습니다.'],

  'Inn desk':['Quầy lễ tân','宿のフロント','旅馆前台','सराय का स्वागत काउंटर','여관 안내 데스크'],
  'The innkeeper welcomes you and offers a place to rest.':['Chủ quán chào đón bạn và mời bạn nghỉ ngơi.','宿の主人が迎え、休める場所を案内してくれます。','旅馆老板欢迎你，并为你安排休息的地方。','सराय का मालिक आपका स्वागत कर आराम की जगह देता है।','여관 주인이 반갑게 맞으며 쉴 곳을 권합니다.'],
  'Hearth':['Lò sưởi','暖炉','壁炉','अंगीठी','벽난로'],
  'The fire crackles softly. It feels warm and safe.':['Lửa reo tí tách, mang lại cảm giác ấm áp và an toàn.','火が静かにはぜ、暖かく安心できる気持ちになります。','炉火轻轻作响，让人感到温暖而安心。','आग धीरे-धीरे चटकती है। यहाँ गर्माहट और सुकून है।','불이 잔잔히 타닥이며 따뜻하고 아늑한 기분을 줍니다.'],
  'Dining table':['Bàn ăn','食卓','餐桌','खाने की मेज़','식탁'],
  'The table is set for a shared evening meal.':['Bàn ăn đã được chuẩn bị cho bữa tối quây quần.','みんなで囲む夕食の準備が整っています。','餐桌已摆好，准备共享晚餐。','साथ में शाम का भोजन करने के लिए मेज़ सजी है।','함께 저녁 식사를 할 수 있도록 식탁이 차려져 있습니다.'],

  'Guild board':['Bảng thông báo hội quán','ギルド掲示板','公会公告板','गिल्ड सूचना-पट्ट','길드 게시판'],
  'Current town projects and requests are pinned here.':['Các dự án và yêu cầu hiện tại của thị trấn được ghim tại đây.','町の進行中の計画や依頼が掲示されています。','镇上的当前项目和委托都张贴在这里。','नगर की मौजूदा परियोजनाएँ और अनुरोध यहाँ लगे हैं।','마을의 진행 중인 계획과 의뢰가 여기에 게시되어 있습니다.'],
  'Craft table':['Bàn chế tác','クラフトテーブル','制作桌','कारीगरी की मेज़','제작 테이블'],
  'Lumen bookmark':['Dấu sách Lumen','ルーメンのしおり','流明书签','ल्यूमेन बुकमार्क','루멘 책갈피'],
  'Moonlight lantern':['Đèn lồng Ánh Trăng','月明かりのランタン','月光灯笼','चाँदनी लालटेन','달빛 등불'],
  'Aurora garden stool':['Ghế Vườn Cực Quang','オーロラの庭スツール','极光花园凳','ऑरोरा बगीचा स्टूल','오로라 정원 스툴'],
  'Resonance chime':['Chuông Gió Cộng Hưởng','共鳴の風鈴','共鸣风铃','अनुनाद पवन घंटी','공명 풍경'],
  'Echo bookmark':['Dấu Sách Vọng Âm','こだまのしおり','回响书签','प्रतिध्वनि बुकमार्क','메아리 책갈피'],
  'You inspect the guild’s shared crafting plans.':['Bạn xem những kế hoạch chế tác chung của hội.','ギルドで共有している制作計画を確認します。','你查看公会共享的制作计划。','आप गिल्ड की साझा निर्माण योजनाएँ देखते हैं।','길드에서 함께 진행하는 제작 계획을 살펴봅니다.'],
  'Guild display':['Tủ trưng bày hội quán','ギルド展示ケース','公会展柜','गिल्ड प्रदर्शन कक्ष','길드 전시함'],
  'The display case holds symbols of the guild’s history.':['Tủ trưng bày lưu giữ những biểu tượng trong lịch sử hội.','展示ケースにはギルドの歴史を伝える品が収められています。','展柜里收藏着象征公会历史的物品。','प्रदर्शन केस में गिल्ड के इतिहास की निशानियाँ हैं।','전시함에는 길드의 역사를 상징하는 물건들이 담겨 있습니다.'],

  'Telescope':['Kính thiên văn','望遠鏡','望远镜','दूरबीन','망원경'],
  'You look through the telescope at a distant constellation.':['Bạn nhìn qua kính thiên văn để ngắm một chòm sao xa.','望遠鏡をのぞき、遠くの星座を眺めます。','你透过望远镜观察远处的星座。','आप दूरबीन से दूर के तारामंडल को देखते हैं।','망원경으로 멀리 있는 별자리를 바라봅니다.'],
  'Star chart':['Bản đồ sao','星図','星图','तारों का नक्शा','별자리 지도'],
  'The chart maps the night sky above Nexus City.':['Bản đồ ghi lại bầu trời đêm phía trên Nexus City.','この星図にはNexus Cityの夜空が描かれています。','这张星图描绘了Nexus City上方的夜空。','यह नक्शा Nexus City के ऊपर के रात के आकाश को दर्शाता है।','이 별자리 지도에는 Nexus City의 밤하늘이 담겨 있습니다.'],
  'Armillary sphere':['Quả cầu thiên văn','天球儀','浑天仪','खगोलीय गोला','혼천의'],
  'The little rings turn slowly around a glowing star.':['Những vòng nhỏ xoay chậm quanh một ngôi sao phát sáng.','小さな輪が光る星の周りをゆっくり回っています。','小环绕着一颗发光的星星缓缓转动。','छल्ले चमकते तारे के चारों ओर धीरे-धीरे घूमते हैं।','작은 고리들이 빛나는 별 주위를 천천히 돕니다.'],

  'Archive shelf':['Kệ lưu trữ','書庫の棚','档案书架','अभिलेख शेल्फ़','자료 보관 서가'],
  'You browse records from the many connected worlds.':['Bạn tìm đọc tư liệu từ những thế giới được kết nối.','つながった多くの世界の記録を読みます。','你翻阅来自多个相连世界的档案。','आप जुड़े हुए अनेक संसारों के अभिलेख देखते हैं।','연결된 여러 세계의 기록을 살펴봅니다.'],
  'Reading desk':['Bàn đọc sách','読書机','阅读桌','पढ़ने की मेज़','독서 책상'],
  'A journal is open to a page about old gateways.':['Một cuốn nhật ký đang mở ở trang viết về những cổng dịch chuyển cổ.','古いゲートウェイについて書かれたページが開いています。','一本日记翻开在记载古老传送门的那一页。','एक पुरानी डायरी पुराने द्वारों वाले पन्ने पर खुली है।','오래된 관문에 관한 페이지가 펼쳐진 일기가 놓여 있습니다.'],
  'Catalogue':['Mục lục tra cứu','目録','目录索引','सूची-पत्र','목록'],
  'The catalogue helps locate a story or a resident’s record.':['Mục lục giúp tìm một câu chuyện hoặc hồ sơ của cư dân.','目録から物語や住民の記録を探せます。','目录可以帮助你查找故事或居民档案。','सूची से कहानी या निवासी का रिकॉर्ड ढूँढ़ा जा सकता है।','목록에서 이야기나 주민의 기록을 찾을 수 있습니다.'],

  'First exhibit':['Hiện vật thứ nhất','最初の展示','第一件展品','पहली प्रदर्शनी','첫 번째 전시'],
  'An artwork captures a memory from another world.':['Một tác phẩm lưu giữ ký ức từ thế giới khác.','作品には別の世界の思い出が描かれています。','一件艺术品记录着来自另一个世界的回忆。','एक कलाकृति दूसरे संसार की याद को सहेजती है।','작품 하나에 다른 세계의 추억이 담겨 있습니다.'],
  'Second exhibit':['Hiện vật thứ hai','二つ目の展示','第二件展品','दूसरी प्रदर्शनी','두 번째 전시'],
  'The colours shift as the gallery lights pass over it.':['Màu sắc thay đổi khi ánh đèn phòng trưng bày lướt qua.','ギャラリーの光が当たると色合いが変わります。','展厅灯光掠过时，色彩随之变化。','गैलरी की रोशनी पड़ते ही रंग बदलते दिखाई देते हैं।','전시실 조명이 스치면 색이 달라 보입니다.'],
  'Guest book':['Sổ lưu bút','ゲストブック','访客留言簿','अतिथि पुस्तिका','방명록'],
  'Visitors leave kind notes for the creators.':['Khách tham quan để lại lời nhắn dễ thương cho người sáng tạo.','来場者がクリエイターに温かなメッセージを残します。','访客会为创作者留下友善的话语。','आगंतुक रचनाकारों के लिए प्यारे संदेश छोड़ते हैं।','방문객들이 창작자에게 다정한 글을 남깁니다.'],

  'Resting nook':['Góc nghỉ ngơi','休憩スペース','休息角落','आराम का कोना','휴식 공간'],
  'A soft bed sits beneath the timber rafters.':['Một chiếc giường êm nằm dưới những xà gỗ.','木の梁の下に柔らかなベッドがあります。','木梁下放着一张柔软的床。','लकड़ी की कड़ियों के नीचे एक मुलायम बिस्तर है।','나무 서까래 아래 포근한 침대가 놓여 있습니다.'],
  'Cabin hearth':['Lò sưởi trong nhà gỗ','小屋の暖炉','木屋壁炉','कुटिया की अंगीठी','오두막 벽난로'],
  'The small hearth keeps the cabin warm.':['Lò sưởi nhỏ giữ cho căn nhà gỗ luôn ấm.','小さな暖炉が小屋を暖めています。','小壁炉让木屋保持温暖。','छोटी अंगीठी कुटिया को गर्म रखती है।','작은 벽난로가 오두막을 따뜻하게 해 줍니다.'],
  'Herb bundles':['Bó thảo mộc','ハーブの束','草药束','जड़ी-बूटियों के गुच्छे','약초 다발'],
  'Bundles of forest herbs are drying above the shelf.':['Những bó thảo mộc rừng đang được phơi phía trên kệ.','棚の上で森のハーブが乾かされています。','森林草药束正在架子上方晾干。','शेल्फ़ के ऊपर जंगल की जड़ी-बूटियाँ सूख रही हैं।','선반 위에서 숲 약초 다발이 말라가고 있습니다.'],

  'Potting bench':['Bàn trồng cây','植え替え台','栽培工作台','गमले लगाने की मेज़','분갈이 작업대'],
  'You find pots, soil and a fresh set of seeds.':['Bạn tìm thấy chậu, đất và một bộ hạt giống mới.','鉢や土、新しい種のセットが見つかります。','你找到花盆、土壤和一批新种子。','आपको गमले, मिट्टी और नए बीज मिलते हैं।','화분과 흙, 새 씨앗 한 묶음을 찾았습니다.'],
  'Sunroom window':['Cửa kính phòng nắng','サンルームの窓','阳光房窗户','सनरूम की खिड़की','선룸 창문'],
  'Sunlight warms the glass and the leaves nearby.':['Ánh nắng sưởi ấm ô kính và những chiếc lá bên cạnh.','日差しがガラスと近くの葉を温めています。','阳光温暖着玻璃和旁边的叶片。','धूप काँच और पास की पत्तियों को गर्म करती है।','햇살이 유리와 가까이 있는 잎들을 따뜻하게 합니다.'],
  'Watering can':['Bình tưới cây','じょうろ','浇水壶','पानी का कनस्तर','물뿌리개'],
  'A full watering can is ready by the door.':['Một bình tưới đầy nước đang chờ cạnh cửa.','ドアのそばに水の入ったじょうろがあります。','门边放着一壶装满水的浇水壶。','दरवाज़े के पास पानी से भरा कनस्तर रखा है।','문 옆에 물이 가득 든 물뿌리개가 준비되어 있습니다.'],

  'Bread oven':['Lò nướng bánh mì','パン窯','面包炉','ब्रेड ओवन','빵 화덕'],
  'Warm loaves are cooling beside the stone oven.':['Những ổ bánh nóng đang nguội bên cạnh lò đá.','石窯のそばで焼きたてのパンが冷まされています。','热面包正在石炉旁冷却。','पत्थर के ओवन के पास गरम रोटियाँ ठंडी हो रही हैं।','돌 오븐 옆에서 따뜻한 빵이 식고 있습니다.'],
  'Pastry counter':['Quầy bánh ngọt','ペストリーカウンター','糕点柜台','पेस्ट्री काउंटर','페이스트리 진열대'],
  'Fresh pastries and rolls are arranged behind the glass.':['Bánh ngọt và bánh cuộn mới được xếp sau lớp kính.','焼きたてのペストリーやロールパンがガラスの向こうに並んでいます。','新鲜糕点和面包卷摆放在玻璃柜后。','ताज़ी पेस्ट्री और रोल काँच के पीछे सजे हैं।','갓 만든 페이스트리와 롤빵이 유리 너머에 진열되어 있습니다.'],
  'Dough table':['Bàn nhào bột','生地作りの台','面团桌','आटा गूँधने की मेज़','반죽 작업대'],
  'A dusting of flour covers the wooden kneading table.':['Một lớp bột mì phủ trên chiếc bàn nhào bột bằng gỗ.','木製のこね台に小麦粉が薄く広がっています。','木制揉面桌上薄薄地铺着一层面粉。','लकड़ी की मेज़ पर आटे की हल्की परत जमी है।','나무 반죽 작업대 위에 밀가루가 얇게 흩뿌려져 있습니다.'],

  'Clock mechanism':['Bộ máy đồng hồ','時計機構','钟表机械','घड़ी का तंत्र','시계 장치'],
  'The great clock mechanism ticks steadily above the city.':['Bộ máy đồng hồ lớn tích tắc đều đặn phía trên thành phố.','街を見下ろす大時計の機構が規則正しく時を刻んでいます。','城市上方的巨大钟表机械稳定地滴答作响。','शहर के ऊपर विशाल घड़ी का तंत्र लगातार टिक-टिक करता है।','도시 위의 거대한 시계 장치가 일정하게 움직입니다.'],
  'Gear assembly':['Cụm bánh răng','歯車の組み立て','齿轮组件','गियर संयोजन','기어 조립부'],
  'Interlocking brass gears turn behind a safety rail.':['Những bánh răng đồng ăn khớp xoay sau lan can bảo vệ.','安全柵の奥で真鍮の歯車がかみ合って回っています。','黄铜齿轮在护栏后相互咬合转动。','सुरक्षा रेलिंग के पीछे पीतल के गियर एक-दूसरे से जुड़कर घूमते हैं।','안전 난간 뒤에서 황동 기어들이 맞물려 돌아갑니다.'],
  'Pendulum':['Con lắc','振り子','摆锤','लोलक','진자'],
  'The pendulum swings in a calm, precise rhythm.':['Con lắc đung đưa theo nhịp điệu bình tĩnh và chính xác.','振り子が穏やかで正確なリズムで揺れています。','摆锤以平稳而精准的节奏摆动。','लोलक शांत और सटीक लय में झूलता है।','진자가 차분하고 정확한 리듬으로 흔들립니다.'],

  'Moored boat':['Thuyền neo bến','係留されたボート','停泊的小船','बंधी हुई नाव','정박한 배'],
  'A little wooden boat is tied and ready for the river.':['Một chiếc thuyền gỗ nhỏ được buộc sẵn, sẵn sàng ra sông.','小さな木の船がつながれ、川へ出る準備ができています。','一艘小木船已经系好，随时可以驶向河道。','छोटी लकड़ी की नाव बँधी है और नदी के लिए तैयार है।','작은 나무배가 묶여 있고 강으로 나갈 준비가 되어 있습니다.'],
  'Tide chart':['Bản đồ thủy triều','潮汐図','潮汐图','ज्वार-भाटा का नक्शा','조수표'],
  'The chart marks safe crossings and the quiet-water route.':['Bản đồ đánh dấu lối qua sông an toàn và tuyến nước lặng.','安全な渡し場と流れの穏やかな航路が記されています。','图上标出了安全渡口和水流平缓的路线。','नक्शे में सुरक्षित पार और शांत पानी का रास्ता दिखाया गया है।','안전한 건넘길과 잔잔한 물길이 표시되어 있습니다.'],
  'Rope rack':['Giá treo dây thừng','ロープ掛け','绳索架','रस्सी का रैक','밧줄 걸이'],
  'Coiled ropes, oars and hooks hang neatly on the wall.':['Dây thừng cuộn, mái chèo và móc được treo gọn trên tường.','巻いたロープやオール、フックが壁に整然と掛けられています。','卷好的绳索、船桨和挂钩整齐地挂在墙上。','दीवार पर लिपटी रस्सियाँ, चप्पू और हुक करीने से टँगे हैं।','감아 둔 밧줄과 노, 갈고리가 벽에 가지런히 걸려 있습니다.'],

  'Herb drying rack':['Giàn phơi thảo mộc','ハーブ乾燥棚','草药晾晒架','जड़ी-बूटी सुखाने का रैक','약초 건조대'],
  'Bundles of mint, fern and moonleaf dry above the hearth.':['Bạc hà, dương xỉ và lá trăng được phơi phía trên lò sưởi.','暖炉の上でミントやシダ、ムーンリーフが乾かされています。','薄荷、蕨叶和月叶在壁炉上方晾晒。','अंगीठी के ऊपर पुदीना, फर्न और मूनलीफ़ सूख रहे हैं।','벽난로 위에서 민트와 고사리, 문리프를 말리고 있습니다.'],
  'Herbal shelf':['Kệ thảo dược','薬草棚','草药架','जड़ी-बूटियों की शेल्फ़','약초 선반'],
  'Small jars are labelled with careful handwritten notes.':['Những chiếc lọ nhỏ được dán nhãn bằng nét chữ cẩn thận.','小瓶には丁寧な手書きのラベルが付いています。','小罐子上贴着工整的手写标签。','छोटे जार पर सावधानी से हाथ से लिखे लेबल लगे हैं।','작은 병에는 정성스럽게 손으로 쓴 라벨이 붙어 있습니다.'],
  'Mortar and pestle':['Cối và chày','乳鉢と乳棒','研钵和研杵','ओखली और मूसल','절구와 공이'],
  'A fragrant herbal blend rests in the stone mortar.':['Một hỗn hợp thảo mộc thơm nằm trong chiếc cối đá.','石の乳鉢には香りのよい薬草が入っています。','香气四溢的草药混合物放在石钵里。','पत्थर की ओखली में सुगंधित जड़ी-बूटियों का मिश्रण रखा है।','향긋한 약초 혼합물이 돌절구 안에 담겨 있습니다.'],

  'Bed':['Giường','ベッド','床铺','बिस्तर','침대'],
  'The bed is neatly made and ready for a short rest.':['Giường được dọn gọn gàng, sẵn sàng cho một giấc nghỉ ngắn.','ベッドは整えられ、ひと休みできるようになっています。','床铺整理得很整齐，可以稍作休息。','बिस्तर करीने से लगा है और थोड़े आराम के लिए तैयार है।','침대가 말끔하게 정돈되어 잠시 쉬기 좋습니다.'],
  'Home table':['Bàn trong nhà','家のテーブル','家用桌子','घर की मेज़','집 안 테이블'],
  'A small note and a warm cup are waiting on the table.':['Một mẩu giấy nhắn và tách nước ấm đang chờ trên bàn.','テーブルには小さなメモと温かい飲み物が置かれています。','桌上放着一张小纸条和一杯热饮。','मेज़ पर एक छोटा नोट और गर्म पेय रखा है।','테이블 위에 작은 쪽지와 따뜻한 음료가 놓여 있습니다.'],
  'Keepsake shelf':['Kệ kỷ vật','思い出の棚','纪念品架','यादगार वस्तुओं की शेल्फ़','기념품 선반'],
  'You find a little keepsake from the resident’s travels.':['Bạn tìm thấy một món kỷ vật nhỏ từ những chuyến đi của cư dân.','住民の旅の思い出が詰まった小さな品を見つけます。','你发现了一件居民旅行时留下的小纪念品。','आपको निवासी की यात्राओं की एक छोटी यादगार चीज़ मिलती है।','주민의 여행에서 가져온 작은 기념품을 발견합니다.'],

  'EXIT':['LỐI RA','出口','出口','बाहर','나가기'],
  'MOVE: D-PAD · E: USE · ESC: EXIT':['DI CHUYỂN: PHÍM ĐIỀU HƯỚNG · E: DÙNG · ESC: THOÁT','移動: 十字キー · E: 使用 · ESC: 出口','移动：方向键 · E：使用 · ESC：退出','चलें: दिशा-पैड · E: उपयोग · ESC: बाहर','이동: 방향 패드 · E: 사용 · ESC: 나가기'],
  'WASD / ARROWS / D-PAD TO WALK · E: INTERACT · ESC: EXIT':['WASD / PHÍM MŨI TÊN / D-PAD: DI CHUYỂN · E: TƯƠNG TÁC · ESC: THOÁT','WASD / 矢印キー / 十字キーで移動 · E: 調べる · ESC: 出口','WASD / 方向键 / 方向键盘移动 · E：互动 · ESC：退出','WASD / तीर / दिशा-पैड से चलें · E: बातचीत · ESC: बाहर','WASD / 방향키 / 방향 패드로 이동 · E: 상호작용 · ESC: 나가기'],
  'Entered {title}. Move around the room, press E near furniture to interact, and use Esc to return to Nexus City.':['Đã vào {title}. Di chuyển trong phòng, nhấn E gần đồ vật để tương tác, hoặc Esc để trở lại Nexus City.','{title}に入りました。部屋を移動し、家具の近くでEを押して調べるか、EscでNexus Cityへ戻ります。','已进入{title}。在房间内移动，靠近家具按E互动，按Esc返回Nexus City。','{title} में प्रवेश किया। कमरे में चलें, फर्नीचर के पास E दबाकर बातचीत करें, या Esc से Nexus City लौटें।','{title}에 들어왔습니다. 방을 이동하고 가구 근처에서 E를 눌러 상호작용하거나 Esc로 Nexus City에 돌아가세요.'],
  'You head back outside to Nexus City.':['Bạn trở ra Nexus City.','Nexus Cityの外へ戻ります。','你回到了Nexus City。','आप वापस Nexus City के बाहर आ जाते हैं।','Nexus City 바깥으로 돌아갑니다.'],
  'There is nothing close enough to interact with.':['Không có gì đủ gần để tương tác.','近くに調べられるものはありません。','附近没有可以互动的东西。','बातचीत करने के लिए पास में कुछ नहीं है।','상호작용할 만큼 가까운 대상이 없습니다.'],
  'This building interior is not available yet.':['Nội thất của công trình này hiện chưa khả dụng.','この建物の室内はまだ利用できません。','这栋建筑的室内目前尚未开放。','इस इमारत का अंदरूनी भाग अभी उपलब्ध नहीं है।','이 건물의 내부는 아직 이용할 수 없습니다.'],
  'This place is closed right now.':['Địa điểm này hiện đang đóng cửa.','この施設は現在閉まっています。','这里目前已经关门。','यह स्थान अभी बंद है।','이 장소는 현재 문을 닫았습니다.'],
  'Open until {time}.':['Mở cửa đến {time}.','{time}まで営業しています。','营业至{time}。','{time} तक खुला है।','{time}까지 영업합니다.'],
  'Closed for the day. The next opening day follows the town calendar.':['Hôm nay đã đóng cửa. Ngày mở cửa tiếp theo theo lịch của thị trấn.','本日は閉店しました。次の営業日は町のカレンダーに従います。','今日已停止营业。下次营业日以城镇日历为准。','आज के लिए बंद है। अगला खुलने का दिन नगर कैलेंडर के अनुसार होगा।','오늘은 영업이 종료되었습니다. 다음 영업일은 마을 일정에 따릅니다.'],
  'Closed now. Opens at {opensAt} and closes at {closesAt}.':['Hiện đang đóng cửa. Mở lúc {opensAt} và đóng lúc {closesAt}.','現在は閉まっています。{opensAt}に開店し、{closesAt}に閉店します。','目前已关门。{opensAt}开门，{closesAt}关门。','अभी बंद है। {opensAt} पर खुलेगा और {closesAt} पर बंद होगा।','현재 문을 닫았습니다. {opensAt}에 열고 {closesAt}에 닫습니다.'],

  'A world of wind, stars and wandering':['Thế giới của gió, những vì sao và hành trình khám phá','風と星、旅が広がる世界','风、星辰与漫游的世界','हवा, तारों और यात्राओं की दुनिया','바람과 별, 모험이 있는 세계'],
  'A railway between distant worlds':['Tuyến đường sắt nối những thế giới xa xôi','遠い世界を結ぶ鉄道','连接遥远世界的星际铁路','दूरस्थ दुनियाओं के बीच रेलमार्ग','먼 세계를 잇는 철도'],
  'A city full of neon and hidden paths':['Thành phố rực ánh neon với những lối đi ẩn','ネオンと隠れた道に満ちた街','霓虹闪烁、暗藏小径的城市','नियॉन और छिपे रास्तों से भरा शहर','네온과 숨겨진 길이 가득한 도시'],
  'A quiet horizon after the echoes':['Chân trời yên bình sau những dư âm','残響の先に広がる静かな地平線','回响之后的宁静地平线','गूँज के बाद का शांत क्षितिज','메아리 뒤에 펼쳐진 고요한 지평선'],
  'A frontier waiting to be explored':['Miền biên cương đang chờ được khám phá','探索を待つ開拓地','等待探索的边境','खोजे जाने की प्रतीक्षा करता सीमांत','탐험을 기다리는 개척지'],
  'Stories shared across the worlds':['Những câu chuyện được sẻ chia giữa các thế giới','世界を越えて共有される物語','跨越世界分享的故事','दुनियाओं के पार साझा की गई कहानियाँ','세계 너머로 나누는 이야기'],
  'Meet, wave and spend time together':['Gặp gỡ, vẫy tay và cùng nhau tận hưởng thời gian','出会い、手を振り、一緒に過ごす場所','相遇、挥手，一起度过时光','मिलें, हाथ हिलाएँ और साथ समय बिताएँ','만나고 손을 흔들며 함께 시간을 보내는 곳'],
  'A place for real-time conversations':['Nơi trò chuyện theo thời gian thực','リアルタイムで会話する場所','实时交流的地方','रीयल-टाइम बातचीत की जगह','실시간 대화를 나누는 공간'],
  'Showcase worlds and character art':['Trưng bày thế giới và tranh nhân vật','ワールドとキャラクターアートを展示','展示世界与角色美术','दुनियाओं और किरदारों की कला दिखाएँ','월드와 캐릭터 아트를 전시']
,
  'Gather today’s materials':['Thu thập nguyên liệu hôm nay','今日の素材を集める','收集今日的材料','आज की सामग्री जुटाएँ','오늘의 재료 모으기'],
  'Available once per town day · {items}':['Mỗi ngày trong lịch thị trấn một lần · {items}','町の一日につき一度 · {items}','每个城镇日可收集一次 · {items}','नगर के प्रत्येक दिन में एक बार · {items}','마을의 하루에 한 번 · {items}'],
  'You have already gathered from this spot today.':['Hôm nay bạn đã thu thập ở đây rồi.','今日はこの場所で収集済みです。','今天已经从这里收集过了。','आज आप इस जगह से सामग्री जुटा चुके हैं।','오늘은 이 장소에서 이미 재료를 모았습니다.'],
  'Your bag is full. Make room before gathering here.':['Túi đã đầy. Hãy dọn chỗ trước khi thu thập.','バッグがいっぱいです。空きを作ってから集めてください。','背包已满。请腾出空间后再收集。','बैग भरा है। यहाँ से सामग्री लेने से पहले जगह बनाएँ।','가방이 가득 찼습니다. 공간을 만든 뒤 다시 모으세요.'],
  'Buy {quantity} {item} · {price} coins':['Mua {quantity} {item} · {price} xu','{item}を{quantity}個購入 · {price}コイン','购买{quantity}个{item} · {price}金币','{quantity} {item} खरीदें · {price} सिक्के','{item} {quantity}개 구매 · {price}코인'],
  'Not enough coins.':['Không đủ xu.','コインが足りません。','金币不足。','पर्याप्त सिक्के नहीं हैं।','코인이 부족합니다.'],
  'One market pack · stored in your Pocket Inventory.':['Một gói hàng · được lưu vào túi đồ.','市場の1セット · ポケットバッグに保管されます。','一份市场包 · 存入随身背包。','एक बाज़ार पैक · आपकी इन्वेंटरी में रखा जाएगा।','시장 1묶음 · 주머니 가방에 보관됩니다.'],
  'Sell {quantity} {item} · {price} coins':['Bán {quantity} {item} · {price} xu','{item}を{quantity}個売却 · {price}コイン','出售{quantity}个{item} · {price}金币','{quantity} {item} बेचें · {price} सिक्के','{item} {quantity}개 판매 · {price}코인'],
  'Town buy-back · one full pack.':['Thị trấn thu mua lại · một gói đầy đủ.','町の買い戻し · 1セット分です。','城镇回购 · 整整一包。','नगर की पुनर्खरीद · एक पूरा पैक।','마을 되사기 · 한 묶음 전체입니다.'],
  'You do not have a full pack to sell.':['Bạn chưa có đủ một gói để bán.','売却できる1セット分の素材がありません。','你没有足够的一整包可出售。','बेचने के लिए आपके पास पूरा पैक नहीं है।','판매할 한 묶음이 충분하지 않습니다.'],
  'Complete {order} · reward {reward} coins':['Hoàn thành {order} · nhận {reward} xu','{order}を達成 · 報酬 {reward}コイン','完成{order} · 奖励{reward}金币','{order} पूरा करें · {reward} सिक्के इनाम','{order} 완료 · 보상 {reward}코인'],
  'This order is already complete for today.':['Đơn hàng hôm nay đã hoàn thành rồi.','本日の依頼はすでに完了しています。','今天的订单已经完成。','आज का ऑर्डर पहले ही पूरा हो चुका है।','오늘의 의뢰는 이미 완료했습니다.'],
  'Requires {items}.':['Cần có {items}.','必要素材：{items}。','需要：{items}。','आवश्यक सामग्री: {items}।','필요 재료: {items}.'],
  'Not enough materials yet · needs {items}.':['Chưa đủ nguyên liệu · cần {items}.','素材が足りません · 必要：{items}。','材料不足 · 需要：{items}。','अभी सामग्री कम है · चाहिए {items}।','재료가 부족합니다 · 필요: {items}.'],
  'Morning bakery order':['Đơn bánh buổi sáng','朝のパン屋の依頼','清晨面包订单','सुबह की बेकरी का ऑर्डर','아침 빵집 의뢰'],
  'Guild supply delivery':['Giao vật tư cho hội quán','ギルドへの資材配達','公会物资配送','गिल्ड सामग्री की डिलीवरी','길드 보급품 배달'],
  'Clocktower gear repair':['Sửa bánh răng tháp đồng hồ','時計塔の歯車修理','钟楼齿轮维修','घंटाघर के गियर की मरम्मत','시계탑 톱니 수리'],
  'Willowbank supper order':['Đơn bữa tối Willowbank','ウィローバンクの夕食依頼','柳岸旅馆晚餐订单','विलोबैंक रात्रिभोज का ऑर्डर','윌로뱅크 저녁 식사 의뢰'],
  'Gathering complete. Your materials are in your Pocket Inventory.':['Đã thu thập. Nguyên liệu đã được thêm vào túi đồ.','収集しました。素材はポケットバッグに入りました。','收集完成。材料已存入随身背包。','सामग्री मिल गई। वे आपकी इन्वेंटरी में रख दी गई हैं।','수집 완료. 재료가 주머니 가방에 들어갔습니다.'],
  'Market purchase complete. Your materials are in your Pocket Inventory.':['Đã mua hàng. Nguyên liệu đã được thêm vào túi đồ.','購入しました。素材はポケットバッグに入りました。','购买完成。材料已存入随身背包。','खरीद पूरी हुई। सामग्री आपकी इन्वेंटरी में रख दी गई है।','구매 완료. 재료가 주머니 가방에 들어갔습니다.'],
  'Market sale complete. Coins were added to your wallet.':['Đã bán hàng. Xu đã được cộng vào ví.','売却しました。コインがウォレットに追加されました。','出售完成。金币已加入钱包。','बिक्री पूरी हुई। सिक्के आपके वॉलेट में जोड़ दिए गए।','판매 완료. 코인이 지갑에 추가되었습니다.'],
  'Town order fulfilled. Your reward was added to your wallet.':['Đã hoàn thành đơn hàng. Phần thưởng đã được cộng vào ví.','町の依頼を達成しました。報酬がウォレットに追加されました。','城镇订单已完成。奖励已加入钱包。','नगर का ऑर्डर पूरा हुआ। इनाम आपके वॉलेट में जोड़ दिया गया।','마을 의뢰 완료. 보상이 지갑에 추가되었습니다.'],
  'This gathering spot is not available.':['Điểm thu thập này không khả dụng.','この採集場所は利用できません。','这个采集点不可用。','यह संग्रह स्थान उपलब्ध नहीं है।','이 채집 장소는 이용할 수 없습니다.'],
  'This town order is not available here.':['Đơn hàng thị trấn này không có tại đây.','この町の依頼はここでは受けられません。','这里没有这项城镇订单。','यह नगर ऑर्डर यहाँ उपलब्ध नहीं है।','이 마을 의뢰는 여기서 이용할 수 없습니다.'],
  'Choose a valid market item and pack quantity.':['Hãy chọn vật phẩm và số gói hợp lệ.','有効な市場商品とセット数を選んでください。','请选择有效的市场商品和包数。','सही बाज़ार वस्तु और पैक संख्या चुनें।','유효한 시장 상품과 묶음 수량을 선택하세요.'],
  'You need more coins for this market order.':['Bạn cần thêm xu cho đơn mua này.','この市場注文にはコインが足りません。','这笔市场订单需要更多金币。','इस बाज़ार ऑर्डर के लिए और सिक्के चाहिए।','이 시장 주문에는 코인이 더 필요합니다.'],
  'Make room in your bag before buying more materials.':['Hãy dọn chỗ trong túi trước khi mua thêm nguyên liệu.','素材を購入する前にバッグに空きを作ってください。','购买更多材料前请先腾出背包空间。','और सामग्री खरीदने से पहले बैग में जगह बनाएँ।','재료를 더 구매하기 전에 가방 공간을 비우세요.'],
  'Choose a valid market item to sell.':['Hãy chọn vật phẩm bán hợp lệ.','有効な売却商品を選んでください。','请选择有效的出售物品。','बेचने के लिए सही वस्तु चुनें।','판매할 유효한 상품을 선택하세요.'],
  'You do not have all the materials for this order.':['Bạn chưa có đủ nguyên liệu cho đơn hàng này.','この依頼に必要な素材が足りません。','你没有完成订单所需的全部材料。','इस ऑर्डर के लिए सभी सामग्री आपके पास नहीं है।','이 의뢰에 필요한 재료가 모두 없습니다.'],
  'Celebrate {festival} · claim seasonal gift':['Tham gia {festival} · nhận quà theo mùa','{festival}を祝う · 季節の贈り物を受け取る','庆祝{festival} · 领取季节礼物','{festival} मनाएँ · मौसमी उपहार लें','{festival} 축하하기 · 계절 선물 받기'],
  'Today’s festival gift has already been claimed.':['Hôm nay bạn đã nhận quà lễ hội rồi.','本日の祭りの贈り物は受け取り済みです。','今天的节庆礼物已经领取。','आज का उत्सव उपहार पहले ही लिया जा चुका है।','오늘 축제 선물은 이미 받았습니다.'],
  'Festival gift · {items}':['Quà lễ hội · {items}','祭りの贈り物 · {items}','节庆礼物 · {items}','उत्सव उपहार · {items}','축제 선물 · {items}'],
  'This seasonal festival service is not available here.':['Dịch vụ lễ hội này không có tại đây.','この場所では季節祭のサービスを利用できません。','这里没有这项季节庆典服务。','यहाँ यह मौसमी उत्सव सेवा उपलब्ध नहीं है।','이곳에서는 계절 축제 서비스를 이용할 수 없습니다.'],
  'This festival activity is not open right now.':['Hoạt động lễ hội hiện chưa mở.','この祭りの催しは現在開催時間外です。','这项节庆活动目前尚未开放。','यह उत्सव गतिविधि अभी खुली नहीं है।','이 축제 활동은 현재 운영 시간이 아닙니다.'],
  'Make room in your bag before claiming the festival gift.':['Hãy dọn chỗ trong túi trước khi nhận quà lễ hội.','祭りの贈り物を受け取る前にバッグに空きを作ってください。','领取节庆礼物前请先腾出背包空间。','उत्सव उपहार लेने से पहले बैग में जगह बनाएँ।','축제 선물을 받기 전에 가방 공간을 비우세요.'],
  'Festival gift collected. Enjoy the town celebration.':['Đã nhận quà lễ hội. Chúc bạn tận hưởng ngày hội của thị trấn.','祭りの贈り物を受け取りました。町のお祝いを楽しんでください。','已领取节庆礼物。祝你享受城镇庆典。','उत्सव उपहार मिल गया। नगर के समारोह का आनंद लें।','축제 선물을 받았습니다. 마을 축제를 즐기세요.'],
  'Your coin balance is at its limit.':['Số xu của bạn đã đạt giới hạn.','コイン残高が上限に達しています。','你的金币余额已达到上限。','आपके सिक्कों की संख्या सीमा तक पहुँच गई है।','코인 잔액이 한도에 도달했습니다.'],
  'Bloomlight Gathering':['Lễ Hội Ánh Hoa','ブルームライトの集い','繁花集会','ब्लूमलाइट उत्सव','블룸라이트 모임'],
  'Starfall Observatory Night':['Đêm Quan Sát Sao Băng','星降る観測の夜','星陨观测之夜','स्टारफॉल वेधशाला की रात','별똥별 관측의 밤'],
  'Harvest Market':['Chợ Mùa Gặt','収穫祭マーケット','丰收集市','फसल उत्सव बाज़ार','수확 시장'],
  'Snowglow Evening':['Đêm Tuyết Sáng','雪明かりの夕べ','雪辉之夜','स्नोग्लो संध्या','눈빛 축제의 밤'],
  'Plant a seed':['Gieo một hạt giống','種を植える','播下一颗种子','एक बीज बोएँ','씨앗 심기'],
  'Water the planter':['Tưới chậu cây','プランターに水をやる','给花盆浇水','गमले को पानी दें','화분에 물 주기'],
  'Harvest the planter':['Thu hoạch chậu cây','プランターを収穫する','收获花盆','गमले की फसल काटें','화분 수확하기'],
  'Uses 1 seed · water it on two town days.':['Dùng 1 hạt giống · tưới vào hai ngày của thị trấn.','種を1つ使います · 町の日付で2日、水をやりましょう。','消耗1颗种子 · 在两个城镇日浇水。','1 बीज लगेगा · नगर के दो दिन पानी दें।','씨앗 1개 사용 · 마을 날짜로 이틀 동안 물을 주세요.'],
  'You need one seed to plant.':['Bạn cần một hạt giống để gieo.','植えるには種が1つ必要です。','需要一颗种子才能播种。','बोने के लिए एक बीज चाहिए।','심으려면 씨앗 1개가 필요합니다.'],
  'Watered today · {done} of {total} days. Come back tomorrow.':['Hôm nay đã tưới · {done}/{total} ngày. Mai quay lại nhé.','今日は水やり済み · {done}/{total}日。明日また来てください。','今天已浇水 · {done}/{total}天。明天再来。','आज पानी दिया जा चुका · {total} में से {done} दिन। कल फिर आएँ।','오늘 물을 줬습니다 · {total}일 중 {done}일. 내일 다시 오세요.'],
  'Watered {done} of {total} days.':['Đã tưới {done}/{total} ngày.','水やり {done}/{total}日。','已浇水 {done}/{total}天。','{total} में से {done} दिन पानी दिया।','{total}일 중 {done}일 물을 줬습니다.'],
  'Ready · {items}':['Đã sẵn sàng · {items}','収穫できます · {items}','可以收获 · {items}','तैयार · {items}','수확 가능 · {items}'],
  'Make room in your bag before harvesting.':['Hãy dọn chỗ trong túi trước khi thu hoạch.','収穫する前にバッグを空けてください。','收获前请先腾出背包空间。','फसल काटने से पहले बैग में जगह बनाएँ।','수확하기 전에 가방을 비우세요.'],
  'Seed planted. Water it on two town days.':['Đã gieo hạt. Hãy tưới vào hai ngày của thị trấn.','種を植えました。町の日付で2日、水をやりましょう。','已播种。请在两个城镇日浇水。','बीज बो दिया। नगर के दो दिन पानी दें।','씨앗을 심었습니다. 마을 날짜로 이틀 동안 물을 주세요.'],
  'Planter watered.':['Đã tưới chậu cây.','プランターに水をやりました。','花盆已浇水。','गमले को पानी दे दिया।','화분에 물을 줬습니다.'],
  'Harvest complete. The planter is free again.':['Đã thu hoạch. Chậu cây đã trống.','収穫しました。プランターがまた空きました。','收获完成。花盆又空出来了。','फसल कट गई। गमला फिर खाली है।','수확을 마쳤습니다. 화분이 다시 비었습니다.'],
  'Something is already growing in this planter.':['Chậu này đang có cây mọc.','このプランターではもう何か育っています。','这个花盆里已经种着东西。','इस गमले में पहले से कुछ उग रहा है।','이 화분에는 이미 무언가 자라고 있습니다.'],
  'Nothing is planted here yet.':['Ở đây chưa gieo gì.','まだ何も植えていません。','这里还没有种任何东西。','यहाँ अभी कुछ नहीं बोया गया है।','아직 아무것도 심지 않았습니다.'],
  'The crop is ready to harvest.':['Cây đã sẵn sàng thu hoạch.','作物は収穫できます。','作物已经可以收获。','फसल कटाई के लिए तैयार है।','작물을 수확할 수 있습니다.'],
  'You have already watered this planter today.':['Hôm nay bạn đã tưới chậu này rồi.','今日はもうこのプランターに水をやりました。','今天已经给这个花盆浇过水了。','आज आप इस गमले को पानी दे चुके हैं।','오늘은 이미 이 화분에 물을 줬습니다.'],
  'This crop is still growing.':['Cây vẫn đang lớn.','作物はまだ育っています。','作物还在生长。','फसल अभी बढ़ रही है।','작물이 아직 자라는 중입니다.'],
  'This planter is not available.':['Chậu cây này không khả dụng.','このプランターは利用できません。','这个花盆无法使用。','यह गमला उपलब्ध नहीं है।','이 화분은 사용할 수 없습니다.'],
  'Windward Isles':['Quần Đảo Gió','風渡る群島','风行群岛','पवन द्वीपसमूह','바람의 군도'],
  'Astral Transit Garden':['Khu Vườn Trung Chuyển Tinh Tú','星間交通庭園','星际中转花园','तारकीय पारगमन उद्यान','성간 환승 정원'],
  'Neon Echo District':['Khu Phố Vọng Âm Neon','ネオン残響地区','霓虹回响街区','नियॉन प्रतिध्वनि क्षेत्र','네온 메아리 지구'],
  'Echoing Tide Reach':['Bờ Biển Thủy Triều Vang Vọng','潮騒の入り江','回声潮汐海湾','गूँजती लहरों का तट','메아리 물결 해안'],
  'Frostglass Frontier':['Biên Cương Pha Lê Băng','氷硝子の辺境','霜晶边境','हिमकाँच सीमांत','서릿빛 수정 변경'],
  'Entered {world}, a local preview world. Explore the paths and use the return gate to travel back to Nexus City.':['Đã vào {world}, một thế giới xem trước cục bộ. Hãy khám phá các lối đi và dùng cổng trở về để quay lại Nexus City.','{world}のローカルプレビューに入りました。道を探索し、帰還ゲートからNexus Cityへ戻れます。','已进入{world}本地预览世界。探索道路，并使用返回之门回到Nexus City。','आप {world} के स्थानीय पूर्वावलोकन में हैं। रास्तों का अन्वेषण करें और वापसी द्वार से Nexus City लौटें।','{world} 로컬 미리보기 월드에 입장했습니다. 길을 탐험하고 귀환 게이트로 Nexus City에 돌아가세요.'],
  'Returned to Nexus City. Your position in each destination is saved separately.':['Đã trở về Nexus City. Vị trí của bạn ở mỗi thế giới được lưu riêng.','Nexus Cityに戻りました。各ワールドの位置は個別に保存されます。','已返回Nexus City。你在每个目的地的位置都会单独保存。','Nexus City लौट आए। हर गंतव्य में आपकी स्थिति अलग से सहेजी जाती है।','Nexus City로 돌아왔습니다. 각 월드의 위치는 별도로 저장됩니다.'],
  'This local ASTRIX world preview is playable offline. Shared multiplayer travel is not connected yet.':['Bản xem trước thế giới ASTRIX này có thể chơi ngoại tuyến. Chuyển cảnh nhiều người chơi chưa được kết nối.','このASTRIXローカルワールドはオフラインで遊べます。共有マルチプレイヤー移動は未接続です。','这个ASTRIX本地世界可离线游玩，共享多人旅行尚未连接。','यह ASTRIX स्थानीय दुनिया ऑफ़लाइन खेली जा सकती है। साझा मल्टीप्लेयर यात्रा अभी जुड़ी नहीं है।','이 ASTRIX 로컬 월드는 오프라인 플레이가 가능합니다. 공유 멀티플레이 이동은 아직 연결되지 않았습니다.'],
  'Choose a town service.':['Chọn một dịch vụ của thị trấn.','町のサービスを選んでください。','选择一项城镇服务。','नगर की सेवा चुनें।','마을 서비스를 선택하세요.'],
  'There are no services at this station.':['Trạm này hiện không có dịch vụ.','この施設では現在利用できるサービスがありません。','这个站点目前没有可用服务。','इस स्थान पर अभी कोई सेवा उपलब्ध नहीं है。','이 장소에는 현재 이용 가능한 서비스가 없습니다.'],
  'Processing town service…':['Đang xử lý dịch vụ thị trấn…','町のサービスを処理しています…','正在处理城镇服务…','नगर की सेवा संसाधित हो रही है…','마을 서비스를 처리하고 있습니다…'],
  'Use the town service panel to complete this action.':['Dùng bảng dịch vụ thị trấn để hoàn tất thao tác.','町のサービスパネルでこの操作を完了してください。','请使用城镇服务面板完成此操作。','इस काम को पूरा करने के लिए नगर सेवा पैनल का उपयोग करें।','마을 서비스 패널에서 이 작업을 완료하세요.'],

  'Petal bookmark':['Dấu sách cánh hoa','花びらのしおり','花瓣书签','पंखुड़ी बुकमार्क','꽃잎 책갈피'],
  'Woven lantern':['Đèn lồng đan','編み込みランタン','编织灯笼','बुनी हुई लालटेन','짜임 등불'],
  'Garden stool':['Ghế đôn sân vườn','庭のスツール','花园小凳','बगीचे का स्टूल','정원 스툴'],
  'Starwind chime':['Chuông gió sao','星風の風鈴','星风风铃','तारों की पवन घंटी','별바람 풍경'],
  'Craft {item} · {xp} XP':['Chế tác {item} · {xp} XP','{item}を制作 · {xp} XP','制作{item} · {xp} XP','{item} बनाएँ · {xp} XP','{item} 제작 · {xp} XP'],
  'Requires Crafting level {level}.':['Cần kỹ năng Chế tác cấp {level}.','クラフトレベル {level} が必要です。','需要制作技能等级 {level}。','कारीगरी स्तर {level} चाहिए।','제작 레벨 {level}이 필요합니다.'],
  'Needs {items}.':['Cần {items}.','必要な素材：{items}。','需要材料：{items}。','ज़रूरी सामग्री: {items}।','필요한 재료: {items}.'],
  'Ready to craft · {items}.':['Đủ nguyên liệu · {items}.','制作できます · {items}。','可以制作 · {items}。','बनाने के लिए तैयार · {items}।','제작할 수 있어요 · {items}.'],
  'The crafted item will not fit in your bag.':['Túi không còn chỗ cho món đồ chế tác này.','バッグに完成品を入れる空きがありません。','背包没有空间存放这件成品。','बैग में इस बनी हुई वस्तु के लिए जगह नहीं है।','가방에 제작품을 넣을 공간이 없습니다.'],
  'Craft complete. Your item is in your Pocket Inventory.':['Đã chế tác xong. Món đồ đã được thêm vào Túi đồ.','制作完了。完成品をポケットバッグに追加しました。','制作完成，物品已放入随身背包。','बनाना पूरा हुआ। वस्तु आपकी जेब की इन्वेंटरी में है।','제작 완료! 아이템을 주머니 가방에 넣었어요.'],
  'That recipe is not available.':['Công thức này không tồn tại.','そのレシピはありません。','此配方不可用。','यह रेसिपी उपलब्ध नहीं है।','해당 레시피를 사용할 수 없습니다.'],
  'This crafting table is not available.':['Bàn chế tác này không khả dụng.','この作業台は利用できません。','此制作台不可用。','यह क्राफ्टिंग टेबल उपलब्ध नहीं है।','이 제작대를 사용할 수 없습니다.'],
  'You need Crafting level {level} to use this recipe.':['Bạn cần Chế tác cấp {level} để dùng công thức này.','このレシピにはクラフトレベル {level} が必要です。','需要制作等级 {level} 才能使用此配方。','इस रेसिपी के लिए कारीगरी स्तर {level} चाहिए।','이 레시피를 사용하려면 제작 레벨 {level}이 필요합니다.'],
  'You do not have all the materials for this recipe.':['Bạn chưa có đủ nguyên liệu cho công thức này.','このレシピに必要な素材が足りません。','制作此配方所需材料不足。','इस रेसिपी के लिए आपके पास पर्याप्त सामग्री नहीं है。','이 레시피에 필요한 재료가 부족합니다.'],
  'Make room in your bag before crafting this item.':['Hãy chừa chỗ trong túi trước khi chế tác món này.','制作する前にバッグに空きを作ってください。','制作前请先为背包腾出空间。','इस वस्तु को बनाने से पहले बैग में जगह बनाएँ。','제작하기 전에 가방에 공간을 확보하세요.'],
  'Sell crafted {item} · {price} coins':['Bán {item} · {price} xu','{item}を売却 · {price}コイン','出售{item} · {price}金币','{item} बेचें · {price} सिक्के','{item} 판매 · {price} 코인'],
  'Crafted keepsake · {count} owned.':['Vật phẩm thủ công · đang có {count}.','手作り品 · 所持数 {count}。','手工纪念品 · 持有 {count} 件。','हस्तनिर्मित वस्तु · {count} उपलब्ध।','수제 기념품 · {count}개 보유.'],
  'You do not have this crafted item.':['Bạn không có món đồ chế tác này.','この手作り品を持っていません。','你没有这件制作物品。','आपके पास यह बनाई गई वस्तु नहीं है।','이 제작 아이템을 가지고 있지 않습니다.'],
  'Crafted item sold. Coins were added to your wallet.':['Đã bán thành phẩm. Xu đã được cộng vào ví.','手作り品を売却しました。コインを追加しました。','已售出制作物品，金币已加入钱包。','बनी हुई वस्तु बेच दी गई। सिक्के आपके बटुए में जोड़ दिए गए।','제작품을 판매했어요. 코인이 지갑에 추가됐습니다.'],
  'Choose the Market Hall ledger to sell a crafted item.':['Hãy dùng sổ giao dịch ở Market Hall để bán đồ chế tác.','手作り品を売るにはマーケットホールの台帳を使ってください。','请在市场大厅账簿处出售制作物品。','बनी वस्तु बेचने के लिए मार्केट हॉल के बहीखाते का उपयोग करें।','제작품을 판매하려면 마켓 홀 장부를 이용하세요.'],
  'This crafted item cannot be sold here.':['Không thể bán món đồ chế tác này tại đây.','この手作り品はここでは売れません。','此制作物品无法在这里出售。','यह बनाई गई वस्तु यहाँ नहीं बेची जा सकती।','이 제작 아이템은 여기서 판매할 수 없습니다.'],


});

export const NEXUS_CITY_LOCALIZATION_KEYS:readonly string[]=Object.freeze(Object.keys(COPY));

export function translateNexusCityCopy(
  source:string,
  language:AppLanguage,
  values:Record<string,string|number>={}
):string{
  const slot=LANGUAGE_SLOT[language];
  const translated=slot===undefined?source:(COPY[source]?.[slot]??source);
  return translated.replace(/\{([a-zA-Z0-9_]+)\}/g,(_match,name:string)=>
    Object.prototype.hasOwnProperty.call(values,name)?String(values[name]):'{'+name+'}'
  );
}

export function localizeNexusInteriorLayout(
  layout:NexusInteriorLayout,
  language:AppLanguage
):NexusInteriorLayout{
  return {
    ...layout,
    title:translateNexusCityCopy(layout.title,language),
    interactions:layout.interactions.map(item=>({
      ...item,
      label:translateNexusCityCopy(item.label,language),
      message:translateNexusCityCopy(item.message,language)
    }))
  };
}

export function translateNexusGatewaySubtitle(
  _gatewayId:string,
  subtitle:string,
  language:AppLanguage
):string{
  return translateNexusCityCopy(subtitle,language);
}
