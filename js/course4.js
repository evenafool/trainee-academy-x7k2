// 第四季「世界巡演篇」：第 55 天起（第 19 章起）；第 49～54 天是旅遊篇，所以第四季從第 55 天開始
// 主線：敏雅的世界地圖（世界巡演）→ 第一站洛杉磯（LA，Leo 小時候長大的城市）→ 之後的城市
// 副線（Leo 的出道路）：男生組出道名單沒有他 → 沮喪，你陪著他，但要不要繼續是他自己決定 → 追加選拔（第 21 章起）→ 季末出道，你在台下第一個應援
// 一點點情愫：Leo 把心意放在心裡（送幸運硬幣），主角是傻大姊，以為只是朋友；感情線排在出道主線後面
// 健康的偶像夢：睡飽再練、多喝水、調時差靠陽光和短短的午覺；難過時可以一個人靜一靜，也可以讓朋友陪

const S = (who, en, ko, kr, zh, bg) => ({ who, en, ko, kr, zh, bg });
const L = (c, en, ko, kr, zh) => ({ c, en, ko, kr, zh });
const P = (bg, cast, say, extra = {}) => ({ bg, cast: cast.map(([c, e, pose]) => ({ c, e, pose })), say: say.map(([c, t, sub, opt]) => ({ c, t, sub, ...opt })), ...extra });
const W = (emoji, zh, en, ko, kr, note, scenes) => ({ emoji, zh, en, ko, kr, note, scenes });

export const CHAPTERS4 = [
  { id: 19, title: '世界地圖上的圈圈', emoji: '🗺️', bg: 'practice', desc: '世界巡演要出發了；同一天，男生組的出道名單也公布了' },
  { id: 20, title: '第一站：洛杉磯', emoji: '🌴', bg: 'airport', desc: '飛到 Leo 長大的城市：大太陽、時差，還有第一場美國演唱會' },
];

export const WORDS4 = {
  // ── 第十九章 世界地圖上的圈圈 ──
  tour: W('🌍', '巡演', 'tour', '투어', 'tueo', '外來語 tour → 투어；世界巡演＝월드 투어（world tour）', [
    S('mina', "We're going on a world tour!", '우리 월드 투어 가요!', 'Uri woldeu tueo gayo!', '我們要去世界巡演了！', 'practice'),
    S('me', 'The tour starts in LA.', '투어는 LA에서 시작해요.', 'Tueoneun Elei-eseo sijakhaeyo.', '巡演從 LA 開始。', 'airport')]),
  city: W('🏙️', '城市', 'city', '도시', 'dosi', '漢字詞「都市」→ 도시；大城市＝큰 도시', [
    S('mina', 'The first city is LA.', '첫 번째 도시는 LA예요.', 'Cheot beonjjae dosineun Elei-yeyo.', '第一個城市是 LA。', 'practice'),
    S('me', 'What a big city!', '정말 큰 도시예요!', 'Jeongmal keun dosiyeyo!', '好大的城市！', 'street')]),
  list: W('📜', '名單', 'list', '명단', 'myeongdan', '漢字詞「名單」→ 명단，跟中文一樣！出道名單＝데뷔 명단', [
    S('mina', 'The debut list is out.', '데뷔 명단이 나왔어요.', 'Debwi myeongdani nawasseoyo.', '出道名單公布了。', 'practice'),
    S('me', "Leo's name isn't on the list.", '명단에 레오 이름이 없어요.', 'Myeongdane Reo ireumi eopseoyo.', '名單上沒有 Leo 的名字。', 'practice')]),
  alone: W('🧍', '一個人', 'alone', '혼자', 'honja', '혼자＝一個人；一個人待著＝혼자 있어요', [
    S('leo', 'I often practice alone.', '저는 자주 혼자 연습해요.', 'Jeoneun jaju honja yeonseuphaeyo.', '我常常一個人練習。', 'practice'),
    S('me', "You're not alone.", '혼자가 아니에요.', 'Honjaga anieyo.', '你不是一個人。', 'street')]),
  playground: W('🎠', '遊樂場', 'playground', '놀이터', 'noriteo', '놀이（玩）＋터（地方）＝玩耍的地方', [
    S('me', 'Leo is at the playground.', '레오는 놀이터에 있어요.', 'Reoneun noriteoe isseoyo.', 'Leo 在遊樂場。', 'street'),
    S('leo', 'I danced at the playground as a kid.', '어릴 때 놀이터에서 춤췄어요.', 'Eoril ttae noriteoeseo chumchwosseoyo.', '我小時候在遊樂場跳舞。', 'street')]),
  giveup: W('🏳️', '放棄', 'give up', '포기해요', 'pogihaeyo', '漢字詞「拋棄」→ 포기；不要放棄＝포기하지 마요', [
    S('leo', 'Should I give up?', '포기할까요…?', 'Pogihalkkayo…?', '我該放棄嗎…？', 'street'),
    S('me', "I didn't give up on Korean!", '저는 한국어 포기 안 했어요!', 'Jeoneun hangugeo pogi an haesseoyo!', '我可沒有放棄韓文！', 'room')]),
  sweat: W('💦', '汗', 'sweat', '땀', 'ttam', '땀＝汗；流汗＝땀이 나요，擦汗＝땀을 닦아요', [
    S('coach', 'Wipe your sweat and drink water!', '땀 닦고 물 마셔요!', 'Ttam dakgo mul masyeoyo!', '擦擦汗，喝點水！', 'practice'),
    S('me', "I'm sweating a lot!", '땀이 많이 나요!', 'Ttami mani nayo!', '我流了好多汗！', 'practice')]),
  reason: W('💡', '理由', 'reason', '이유', 'iyu', '漢字詞「理由」→ 이유，跟中文一模一樣！', [
    S('coach', "What's the reason?", '이유가 뭐예요?', 'Iyuga mwoyeyo?', '理由是什麼？', 'practice'),
    S('leo', 'I found my reason.', '이유를 찾았어요.', 'Iyureul chajasseoyo.', '我找到理由了。', 'practice')]),
  decide: W('✅', '決定', 'decide', '결정해요', 'gyeoljeonghaeyo', '漢字詞「決定」→ 결정，跟中文一樣！我決定了＝결정했어요', [
    S('leo', 'I decided it myself.', '제가 스스로 결정했어요.', 'Jega seuseuro gyeoljeonghaesseoyo.', '是我自己決定的。', 'practice'),
    S('me', 'You decide, Leo.', '레오가 결정해요.', 'Reoga gyeoljeonghaeyo.', 'Leo，你自己決定吧。', 'street')]),
  // ── 第二十章 第一站：洛杉磯 ──
  arrive: W('🛬', '抵達', 'arrive', '도착해요', 'dochakhaeyo', '漢字詞「到着」→ 도착；到了！＝도착!', [
    S('me', 'We arrived in LA!', 'LA에 도착했어요!', 'Elei-e dochakhaesseoyo!', '我們抵達 LA 了！', 'airport'),
    S('mina', 'What time do we arrive?', '몇 시에 도착해요?', 'Myeot sie dochakhaeyo?', '我們幾點到？', 'airport')]),
  sunlight: W('☀️', '陽光', 'sunlight', '햇빛', 'haetbit', '해（太陽）＋빛（光）＝햇빛；中間的 ㅅ 把兩個字黏在一起', [
    S('me', 'The sunlight is so bright!', '햇빛이 정말 밝아요!', 'Haetbichi jeongmal balgayo!', '陽光好亮！', 'street'),
    S('mina', 'Morning sunlight helps with jet lag.', '아침 햇빛은 시차에 좋아요.', 'Achim haetbicheun sichae joayo.', '早上的陽光對調時差很有幫助。', 'street')]),
  jetlag: W('🕐', '時差', 'jet lag', '시차', 'sicha', '漢字詞「時差」→ 시차，跟中文一模一樣！', [
    S('me', "I'm sleepy because of jet lag.", '시차 때문에 졸려요.', 'Sicha ttaemune jollyeoyo.', '因為時差好睏。', 'room'),
    S('mina', 'Jet lag makes us tired.', '시차 때문에 피곤해요.', 'Sicha ttaemune pigonhaeyo.', '時差讓人好累。', 'airport')]),
  coin: W('🪙', '硬幣', 'coin', '동전', 'dongjeon', '漢字詞「銅錢」→ 동전；紙鈔是 지폐（紙幣）', [
    S('leo', 'This is my lucky coin.', '이건 제 행운의 동전이에요.', 'Igeon je haengunui dongjeonieyo.', '這是我的幸運硬幣。', 'stage'),
    S('me', "It's an American coin!", '미국 동전이에요!', 'Miguk dongjeonieyo!', '是美國的硬幣耶！', 'stage')]),
  pocket: W('👝', '口袋', 'pocket', '주머니', 'jumeoni', '주머니＝口袋；放進口袋＝주머니에 넣어요', [
    S('leo', 'Put it in your pocket.', '주머니에 넣어요.', 'Jumeonie neoeoyo.', '放進口袋裡。', 'stage'),
    S('me', "What's in your pocket?", '주머니에 뭐가 있어요?', 'Jumeonie mwoga isseoyo?', '你口袋裡有什麼？', 'room')]),
  memorize: W('🧠', '背、記住', 'memorize', '외워요', 'oewoyo', '외우다＝背起來；背單字＝단어를 외워요', [
    S('me', 'I memorize three words a day.', '하루에 단어 세 개를 외워요.', 'Harue daneo se gaereul oewoyo.', '我一天背三個單字。', 'room'),
    S('leo', "Don't just memorize it. Feel it.", '외우지 말고 느껴요.', 'Oeuji malgo neukkyeoyo.', '不要只是背，要用心感受。', 'cafe')]),
  understand: W('💬', '聽懂、理解', 'understand', '이해해요', 'ihaehaeyo', '漢字詞「理解」→ 이해；我懂了＝이해했어요', [
    S('me', 'Do you understand Korean?', '한국어를 이해해요?', 'Hangugeoreul ihaehaeyo?', '你聽得懂韓文嗎？', 'stage'),
    S('mina', 'Everyone understands music.', '음악은 모두가 이해해요.', 'Eumageun moduga ihaehaeyo.', '音樂大家都懂。', 'stage')]),
  lyrics: W('📝', '歌詞', 'lyrics', '가사', 'gasa', '漢字詞「歌詞」→ 가사，跟中文一樣！', [
    S('me', 'I memorized all the lyrics.', '가사를 다 외웠어요.', 'Gasareul da oewosseoyo.', '歌詞我全部背起來了。', 'practice'),
    S('leo', 'The fans know the Korean lyrics!', '팬들이 한국어 가사를 알아요!', 'Paendeuri hangugeo gasareul arayo!', '粉絲們都會韓文歌詞！', 'stage')]),
  singalong: W('🎶', '跟著唱', 'sing along', '따라 불러요', 'ttara bulleoyo', '따라（跟著）＋불러요（唱）；全場一起大合唱，韓國粉絲叫 떼창', [
    S('mina', 'Everyone is singing along!', '다 같이 따라 불러요!', 'Da gachi ttara bulleoyo!', '大家都在跟著唱！', 'stage'),
    S('me', 'Please sing along with me!', '저를 따라 불러 주세요!', 'Jeoreul ttara bulleo juseyo!', '請跟著我一起唱！', 'stage')]),
};

export const LEVELS4 = [
  // ── 第十九章 世界地圖上的圈圈 ──
  { id: 'd55', ch: 19, title: '世界巡演的地圖', words: ['tour', 'city', 'list'], bg: 'practice', with: 'mina',
    dialogue: [L('mina', "Look! We're going on a world tour!", '이거 봐요! 우리 월드 투어 가요!', 'Igeo bwayo! Uri woldeu tueo gayo!', '你看！我們要去世界巡演了！'),
      L('me', 'Wow! Which city is first?', '와! 첫 번째 도시는 어디예요?', 'Wa! Cheot beonjjae dosineun eodiyeyo?', '哇！第一個城市是哪裡？'),
      L('mina', 'This circle is LA!', '이 동그라미가 LA예요!', 'I donggeuramiga Elei-yeyo!', '這個圈圈就是 LA！'),
      L('me', "LA is Leo's hometown!", 'LA는 레오 고향이에요!', 'Elei-neun Reo gohyangieyo!', 'LA 是 Leo 的家鄉耶！'),
      L('mina', "The boy group's debut list comes out today, too.", '남자 그룹 데뷔 명단도 오늘 나와요.', 'Namja geurup debwi myeongdando oneul nawayo.', '男生組的出道名單也是今天公布。')] },
  { id: 'd56', ch: 19, title: '遊樂場的鞦韆', words: ['alone', 'playground', 'giveup'], bg: 'street', with: 'leo',
    dialogue: [L('me', 'Leo! Why are you here alone?', '레오! 왜 혼자 여기 있어요?', 'Reo! Wae honja yeogi isseoyo?', 'Leo！你怎麼一個人在這裡？'),
      L('leo', 'I want to be alone for a while.', '잠깐 혼자 있고 싶어요.', 'Jamkkan honja itgo sipeoyo.', '我想一個人待一下。'),
      L('leo', 'As a kid, I danced at a playground like this.', '어릴 때 이런 놀이터에서 춤췄어요.', 'Eoril ttae ireon noriteoeseo chumchwosseoyo.', '我小時候都在這樣的遊樂場跳舞。'),
      L('leo', 'Should I give up now…?', '이제 포기할까요…?', 'Ije pogihalkkayo…?', '現在…我是不是該放棄了？'),
      L('me', "That's for you to decide. I'll stay right here.", '그건 레오가 정하는 거예요. 저는 여기 있을게요.', 'Geugeon Reoga jeonghaneun geoyeyo. Jeoneun yeogi isseulgeyo.', '那要你自己決定。我就在這裡陪你。')] },
  { id: 'd57', ch: 19, title: '自己決定', words: ['sweat', 'reason', 'decide'], bg: 'practice', with: 'leo',
    dialogue: [L('me', 'No way! Leo, you came?', '말도 안 돼요! 레오, 왔어요?', 'Maldo an dwaeyo! Reo, wasseoyo?', '不會吧！Leo，你來了？'),
      L('leo', 'I decided it myself. I will dance again.', '제가 스스로 결정했어요. 다시 춤출래요.', 'Jega seuseuro gyeoljeonghaesseoyo. Dasi chumchullaeyo.', '是我自己決定的。我要再跳舞。'),
      L('me', "What's the reason?", '이유가 뭐예요?', 'Iyuga mwoyeyo?', '理由是什麼？'),
      L('leo', 'I still love dancing. That is my reason.', '아직도 춤이 좋아요. 그게 이유예요.', 'Ajikdo chumi joayo. Geuge iyuyeyo.', '我還是喜歡跳舞，這就是理由。'),
      L('me', "Then let's sweat together in LA!", '그럼 LA에서 같이 땀 흘려요!', 'Geureom Elei-eseo gachi ttam heullyeoyo!', '那我們一起在 LA 揮汗吧！')] },
  { id: 'b19', ch: 19, boss: true, title: '第十九章 BOSS：地球和方位' },
  // ── 第二十章 第一站：洛杉磯 ──
  { id: 'd58', ch: 20, title: '抵達洛杉磯', words: ['arrive', 'sunlight', 'jetlag'], bg: 'airport', with: 'leo',
    dialogue: [L('leo', 'Welcome to LA, my hometown!', '제 고향 LA에 온 걸 환영해요!', 'Je gohyang Elei-e on geol hwanyeonghaeyo!', '歡迎來到我的家鄉 LA！'),
      L('me', 'We arrived safely!', '무사히 도착했어요!', 'Musahi dochakhaesseoyo!', '我們平安抵達了！'),
      L('leo', 'The sunlight is strong. Wear your sunglasses!', '햇빛이 강해요. 선글라스 써요!', 'Haetbichi ganghaeyo. Seongeullaseu sseoyo!', '陽光很強，戴上太陽眼鏡吧！'),
      L('me', "I'm so sleepy… It's the jet lag.", '너무 졸려요… 시차 때문이에요.', 'Neomu jollyeoyo… Sicha ttaemunieyo.', '好睏喔…是時差的關係。'),
      L('leo', 'Take a short nap!', '짧게 낮잠 자요!', 'Jjalge natjam jayo!', '睡個短短的午覺吧！')] },
  { id: 'd59', ch: 20, title: '英文開場白', words: ['coin', 'pocket', 'memorize'], bg: 'cafe', with: 'leo',
    dialogue: [L('me', 'I have to memorize my English greeting.', '영어 인사를 외워야 해요.', 'Yeongeo insareul oewoya haeyo.', '我得背英文的開場問候。'),
      L('leo', 'Say it slowly. Your pronunciation is good!', '천천히 말해요. 발음 좋아요!', 'Cheoncheonhi malhaeyo. Bareum joayo!', '慢慢說，你的發音很好！'),
      L('me', "But I'm so nervous…", '그래도 너무 떨려요…', 'Geuraedo neomu tteollyeoyo…', '可是我好緊張…'),
      L('leo', 'Here. Put this coin in your pocket.', '자, 이 동전을 주머니에 넣어요.', 'Ja, i dongjeoneul jumeonie neoeoyo.', '來，把這枚硬幣放進口袋。'),
      L('me', 'A lucky coin? Thank you!', '행운의 동전이요? 고마워요!', 'Haengunui dongjeoniyo? Gomawoyo!', '幸運硬幣？謝謝你！')] },
  { id: 'd60', ch: 20, title: 'LA 演唱會', words: ['understand', 'lyrics', 'singalong'], bg: 'stage', with: 'mina',
    dialogue: [L('me', 'Will the fans understand our Korean lyrics?', '팬들이 한국어 가사를 이해할까요?', 'Paendeuri hangugeo gasareul ihaehalkkayo?', '粉絲聽得懂韓文歌詞嗎？'),
      L('mina', 'Almost ten thousand fans came!', '팬이 거의 만 명 왔어요!', 'Paeni geoui man myeong wasseoyo!', '來了快一萬個粉絲！'),
      L('me', "Listen! They're singing along in Korean!", '들어 봐요! 한국어로 따라 불러요!', 'Deureo bwayo! Hangugeoro ttara bulleoyo!', '你聽！他們用韓文跟著唱！'),
      L('mina', "It's an encore! Back to the stage!", '앵콜이에요! 다시 무대로 가요!', 'Aengkorieyo! Dasi mudaero gayo!', '是安可！再回到舞台上吧！'),
      L('me', 'Music is a language everyone understands!', '음악은 모두가 이해하는 말이에요!', 'Eumageun moduga ihaehaneun marieyo!', '音樂是大家都懂的語言！')] },
  { id: 'b20', ch: 20, boss: true, title: '第二十章 BOSS：衣服和配件' },
];

export const STORIES4 = {
  // ── 第十九章 世界地圖上的圈圈 ──
  d55: { kind: '世界巡演篇', title: '畫滿圈圈的地圖',
    panels: [P('practice', [['mina', 'happy', 'point'], ['me', 'shock']], [['mina', '우리 월드 투어 가요!', '我們要去世界巡演了！', { shout: true, w: 'tour', hl: '투어' }], ['me', '세계 지도에 동그라미가 가득해요!', '世界地圖上畫滿了圈圈！']], { cap: '過完年回到首爾，敏雅在練習室攤開一張世界地圖' }),
      P('practice', [['mina', 'smile', 'point'], ['me', 'happy']], [['mina', '첫 번째 도시는 LA예요!', '第一個城市是 LA！', { w: 'city', hl: '도시' }], ['me', 'LA? 레오 고향이에요!', 'LA？那是 Leo 的家鄉耶！']]),
      P('practice', [['leo', 'smile'], ['me', 'shock']], [['me', '명단에… 레오 이름이 없어요.', '名單上…沒有 Leo 的名字。', { think: true, w: 'list', hl: '명단' }], ['leo', '괜찮아요! 친구들 축하해 줘야죠.', '沒關係！要幫朋友們慶祝啊。']], { cap: '同一天下午，男生組的出道名單貼了出來' })],
    fact: 'K-pop 團體的世界巡演，常常會到美國洛杉磯（LA）開唱：那裡住著很多韓國人，還有一大片「韓國城（Koreatown）」。另外，經紀公司公布出道名單時，不是每個練習生都會入選；這一次沒選上，不代表不夠好。' },
  d56: { kind: '世界巡演篇', title: '兩個人的鞦韆',
    panels: [P('street', [['me', 'shock'], ['leo', 'think']], [['me', '레오! 왜 혼자 있어요?', 'Leo！你怎麼一個人在這？', { w: 'alone', hl: '혼자' }], ['leo', '잠깐 혼자 있고 싶어서요.', '只是想一個人待一下。']], { cap: '名單公布那天的傍晚，Leo 沒有來吃晚餐。你在公司後面的小遊樂場找到他' }),
      P('street', [['leo', 'think'], ['me', 'think']], [['leo', '어릴 때 놀이터에서 춤췄어요.', '我小時候都在遊樂場跳舞。', { w: 'playground', hl: '놀이터' }], ['leo', '이제 포기할까요…?', '現在…是不是該放棄了？', { w: 'giveup', hl: '포기' }]], { cap: 'Leo 坐在鞦韆上，輕輕地晃' }),
      P('street', [['me', 'gentle'], ['leo', 'shock']], [['me', '그건 레오가 정하는 거예요.', '那要你自己決定。'], ['me', '저는 레오 편이에요.', '不管怎樣，我都站在你這邊。'], ['me', '그네 같이 타요!', '一起盪鞦韆吧！'], ['leo', '…고마워요.', '…謝謝你。']], { cap: '你沒有再多說什麼，只是坐上旁邊的鞦韆' })],
    fact: '韓國的端午節（단오）有「盪鞦韆」的傳統：朝鮮時代的女生會穿上韓服，比賽誰盪得最高；江陵端午祭還被聯合國教科文組織列為人類非物質文化遺產。台灣的端午節則是划龍舟、吃粽子、立蛋。難過的時候，想一個人靜一靜也沒關係；有朋友或信任的大人陪著，心情會慢慢好起來。' },
  d57: { kind: '世界巡演篇', title: '自己決定的事',
    panels: [P('practice', [['coach', 'cool'], ['me', 'happy']], [['coach', '땀 닦고 물 마셔요!', '擦擦汗，喝點水！', { w: 'sweat', hl: '땀' }], ['me', '네! 한 번 더 할게요!', '好！我再跳一次！']], { cap: '三天後，世界巡演的第一次彩排；伴舞 Leo 的位置一直空著' }),
      P('practice', [['coach', 'smile'], ['me', 'think']], [['coach', '무대에 서는 이유가 뭐예요?', '你站上舞台的理由是什麼？', { w: 'reason', hl: '이유' }], ['me', '팬들한테 용기를 주고 싶어요.', '我想帶給粉絲勇氣。']], { cap: '休息時間，姜教練問了每個人同一個問題' }),
      P('practice', [['leo', 'cool'], ['me', 'shock']], [['me', '말도 안 돼요! 레오?!', '不會吧！Leo？！', { shout: true }], ['leo', '제가 스스로 결정했어요.', '是我自己決定的。', { w: 'decide', hl: '결정했어요' }], ['leo', '아직도 춤이 좋아요.', '我還是喜歡跳舞。']], { cap: '練習室的門打開了，背著舞鞋的 Leo 走了進來' })],
    fact: '練習生沒有進出道名單，不代表夢想結束：有人繼續練習、等下一次機會，也有人換一條路繼續唱歌跳舞。要不要繼續，只有自己能決定；朋友能做的，是陪在旁邊、尊重他的選擇。另外，跳舞流汗是身體在散熱，練習時記得多喝水、累了就休息！' },
  // ── 第二十章 第一站：洛杉磯 ──
  d58: { kind: '世界巡演篇', title: '陽光和時差',
    panels: [P('airport', [['me', 'happy', 'wave'], ['leo', 'happy']], [['me', 'LA에 도착했어요!', '我們到 LA 了！', { shout: true, w: 'arrive', hl: '도착' }], ['leo', '제 고향에 온 걸 환영해요!', '歡迎來到我的家鄉！']], { cap: '從首爾飛了十一個小時，世界巡演的第一站' }),
      P('street', [['me', 'shock'], ['mina', 'smile', 'point']], [['me', '햇빛이 너무 밝아요!', '陽光好刺眼！', { w: 'sunlight', hl: '햇빛' }], ['mina', '아침 햇빛은 시차에 좋아요.', '早上的陽光可以幫忙調時差。']], { cap: '一走出機場，LA 的天空藍得發亮' }),
      P('room', [['me', 'cry'], ['mina', 'gentle']], [['me', '시차 때문에 너무 졸려요…', '時差讓我好睏…', { w: 'jetlag', hl: '시차' }], ['mina', '낮잠은 20분만 자요!', '午覺只睡 20 分鐘就好！'], ['mina', '밤에는 여기 시간에 맞춰 자요.', '晚上就照這裡的時間睡。']], { cap: '到了飯店，你的眼皮重得快張不開' })],
    fact: '首爾和洛杉磯差了 17 個小時（美國夏令時間是 16 個小時），從首爾往東飛到美國，時差特別難調。小撇步：到了當地多曬早上的太陽、午覺睡 20 分鐘左右就好、晚上照當地時間上床。陽光會告訴大腦「現在是白天」，幫身體裡的時鐘快一點調過來！' },
  d59: { kind: '世界巡演篇・幸運玄學', title: '口袋裡的幸運硬幣',
    panels: [P('cafe', [['me', 'think'], ['leo', 'smile', 'point']], [['me', '영어 인사를 외워야 해요.', '我得背英文的開場問候。', { w: 'memorize', hl: '외워야' }], ['leo', '천천히! 발음 좋아요!', '慢慢來！發音很好喔！']], { cap: '演唱會前一天，飯店大廳的咖啡廳' }),
      P('burst', [['me', 'cry']], [['me', '다 까먹었어요!', '全部忘光了！', { shout: true }]], { cap: '彩排時一站上大舞台，你的腦袋一片空白', fx: '空白…' }),
      P('stage', [['leo', 'gentle'], ['me', 'shock']], [['leo', '이 동전, 제 행운의 동전이에요.', '這枚硬幣，是我的幸運硬幣。', { w: 'coin', hl: '동전' }], ['me', '주머니에 쏙! 고마워요!', '收進口袋！謝謝你！', { w: 'pocket', hl: '주머니' }], ['me', '미국 기념품이네요!', '是美國的紀念品耶！'], ['leo', '…네, 그런 셈이에요.', '…嗯，算是吧。']], { cap: '彩排結束，Leo 在後台遞來一枚舊舊的硬幣——他從小帶在身上的那一枚' })],
    fact: '很多美國人相信「撿到一分錢硬幣（penny），一整天都會有好運」。韓國考生會收到叉子（포크，「찍다」也有猜中答案的意思）和衛生紙（휴지，「풀다」也有解開題目的意思）；台灣考生則會吃粽子，祝福「包中」。幸運物可以讓人安心，但真正讓你上台不緊張的，是一遍又一遍的練習！' },
  d60: { kind: '世界巡演篇・精彩', title: 'LA 的大合唱',
    panels: [P('stage', [['me', 'think'], ['seoyun', 'smile']], [['me', '한국어 가사, 이해할까요?', '韓文歌詞，大家聽得懂嗎？', { w: 'understand', hl: '이해할까요' }], ['seoyun', '걱정 마! 거의 만 명이 왔어!', '別擔心！來了快一萬人！']], { cap: 'LA 演唱會開場前，你把手放進口袋，摸到那枚硬幣' }),
      P('burst', [['me', 'shock'], ['seoyun', 'shock']], [['me', 'Hello, LA!', '哈囉，LA！', { shout: true }], ['me', '팬들이 한국어 가사를 불러요!', '粉絲們在唱韓文歌詞！', { w: 'lyrics', hl: '가사' }], ['seoyun', '다 같이 따라 불러!', '大家一起跟著唱！', { w: 'singalong', hl: '따라 불러' }]], { cap: '用英文打完招呼，前奏一下——', fx: '大合唱！' }),
      P('stage', [['mina', 'love'], ['me', 'cry'], ['leo', 'happy']], [['mina', '수고했어요! 안아 줄게요.', '辛苦了！來，抱一個。'], ['me', '앵콜까지… 꿈 같아요.', '連安可都有…好像在做夢。'], ['leo', '최고의 무대였어요!', '是最棒的舞台！']], { cap: '安可舞台結束，回到後台' })],
    fact: '粉絲在演唱會一起大合唱，韓文叫「떼창」（떼＝一群人，창＝唱）。現在世界各地的粉絲都會跟著唱韓文歌詞，很多人就是因為想聽懂歌詞，才開始學韓文！就算聽不懂每一個字，音樂和心意還是傳得過去。' },
};

export const TEASERS4 = {
  d55: '名單公布的那天晚上，Leo 沒有來吃晚餐…',
  d56: '三天後，世界巡演的第一次彩排。伴舞 Leo 的位置，一直空著…',
  d57: '出發前一晚，你把行李箱拉上。明天，就要飛去地球的另一邊了！',
  b19: '第二十章：第一站，洛杉磯！那是 Leo 小時候長大的城市。',
  d58: '睡醒的你，在書桌上看到一張紙條：「明天的開場，要用英文跟大家打招呼喔！——敏雅」',
  d59: '演唱會當天，你把手放進口袋，摸到那枚硬幣…觀眾席的燈，一盞一盞亮了起來。',
  d60: '演唱會結束，Leo 的手機響了——公司宣布，男生組要舉行「追加選拔」！',
  b20: '第二十一章：追加選拔的題目是一支跳舞影片。Leo 想到了一個地方…',
};

export const INTROS4 = {
  d55: '過完年回到首爾，敏雅抱著一大捲紙走進練習室。',
  d56: '名單公布那天的傍晚，你在公司後面的小遊樂場找到 Leo。',
  d57: '彩排休息時，練習室的門被推開了。',
  d58: 'LA 機場的自動門一打開，暖暖的風吹了進來。',
  d59: '飯店大廳的咖啡廳裡，Leo 陪你一句一句練英文開場白。',
  d60: '開場前的後台，聽得到觀眾席傳來的歡呼聲。',
};

export const KEEPSAKES4 = {
  d55: { kind: 'item', name: '敏雅的世界地圖', emoji: '🗺️', desc: '畫滿圈圈的地圖，第一個圈圈在 LA', rarity: 'R' },
  d56: { kind: 'scene', name: '劇照・兩個人的鞦韆', rarity: 'R' },
  d57: { kind: 'scene', name: '劇照・自己決定的事', rarity: 'SR' },
  d58: { kind: 'item', name: 'LA 的太陽眼鏡', emoji: '🕶️', desc: 'LA 的陽光好刺眼，第一天就派上用場', rarity: 'R' },
  d59: { kind: 'item', name: 'Leo 的幸運硬幣', emoji: '🪙', desc: '「放進口袋，會有好運喔。」——Leo', rarity: 'SR' },
  d60: { kind: 'scene', name: '劇照・LA 的大合唱', rarity: 'SR' },
};
