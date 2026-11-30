// ===================== ДАННЫЕ ИГРЫ «ПРЕТЕНДЕНТЫ» (v2) =====================
const DATA = (() => {
  // пять направлений = пять значков = пять ролей карт двора
  const SYMS = ['trade', 'sci', 'war', 'int', 'faith'];
  const SYM = { trade: '⚖️', sci: '📜', war: '⚔️', int: '🔗', faith: '🕯', gold: '🪙' };
  const SYM_NAME = { trade: 'Весы', sci: 'Свитки', war: 'Мечи', int: 'Связи', faith: 'Свечи', gold: 'Золото' };
  const DIRS = {
    trade: { name: 'Торговля', role: 'merchant', c: '#a8781c' },
    sci: { name: 'Наука', role: 'scholar', c: '#2b5ca3' },
    war: { name: 'Война', role: 'knight', c: '#ab3434' },
    int: { name: 'Интриги', role: 'spy', c: '#683c88' },
    faith: { name: 'Вера', role: 'priest', c: '#1f7a74' },
  };
  const TIERS = { v: { name: 'Вассал', many: 'вассалов' }, l: { name: 'Лорд', many: 'лордов' }, g: { name: 'Великий лорд', many: 'великих лордов' } };

  const RULES = {
    startGold: 3,
    maxPlayers: 4,        // за престол борются 2–4 Дома
    courtCapOff: true,    // разовые карты двора «за каждое …» — без предела
    symIncomeMax: 99,     // «+1🪙 за каждые 2 значка» — без предела
    redIncomeMax: 99,     // «+1🪙 за каждый Набег» — без предела
    startTax: 6,          // карт «Подать» в стартовой колоде
    hand: 3,              // карт в руке
    plotSlots: 2,         // замыслов одновременно
    estateRow: 4,
    courtRow: 4,
    vRow: 4, lRow: 3, gRow: 3,          // открытые ряды вассалов, лордов, великих лордов
    needV: 6, needL: 4, needG: 2,       // цель: 6 вассалов + 4 лорда + 2 великих лорда (без модуля его часть выпадает)
    discCap: { v: 4, l: 6, g: 8 },      // скидка за значки направления: не больше
    supportGap: 2,
    supportGold: 1,
    maxRounds: 70,
    rowRefresh: true,     // ряд (владения, двор, твердыни, знамёна), из которого за круг ничего не взяли, обновляется: крайняя карта замешивается в колоду (с 10.24; было — под низ)
    extraAction: 10, extraActionNeeds: 'great', // с «Великими лордами»: раз в ход второе действие за 10🪙
    holdRow: 3,           // твердыни: открытый ряд из 3; купили — открывается следующая из колоды твердынь (копий каждой — по числу игроков); у игрока каждый вид — один
    landNeighbor: false,  // 🟦 Земли — в ход любого игрока
    raidNeighbor: false,  // 🟥 Набеги — в ход любого другого игрока
    courtSeats: 2,        // модуль «Придворные»: 2 места + 1 за каждого лорда
    poachHalf: true,      // Вербовщик: переманенный вассал стоит половину напечатанной цены, золото — в банк
    spyCastle: 0.5,       // от шпиона замок защищает вполовину: в счёт идут 🧱4 из родовых 🧱8 (купленные стены — целиком)
    baseWalls: 8, baseGuard: 0,         // родовой замок: защита от осад и от шпионов (v7: 6 — стены больше не продаются всегда, они в колоде владений)
    interestStep: 10,     // проценты (Монетный двор, Ключник): +1🪙 за каждые 10🪙 в казне
    savingsStep: 5,       // сбережения (Заимодавец Якоб): +1🪙 за каждые 5🪙, без потолка
    siegeLoot: 4,         // захватом можно взять владение ценой до 4🪙
    seatGold: 0,          // добавка тем, кто ходит не первым (в короткой партии давала второму слишком много)
    vassalUpkeep: 1, lordUpkeep: 2, greatUpkeep: 4, // содержание в начале хода (v10.24, решение владельца): каждый вассал 1🪙, лорд 2🪙, великий лорд 4🪙
    catchupGap: 1, catchupHireOnly: true, catchupFrom: 6, catchupTier: 'v', catchupOff: 'balance', // догоняющий наём: если в начале круга у лидера 6+ знамён, кто отстаёт — в этом круге может нанять ещё одного вассала; с «Балансом» вместо него Зависть и Поддержка
    unionGold: 3, unionFirst: 2, unionSyms: 2,  // союз: +3🪙 сразу, первый в провинции за столом ещё +2🪙; 2 значка провинции
    faithNeed: 2, faithDir: 2, faithPure: 3, faithInGame: 4, faithStage2: 3, faithStage3: 5, renounceCost: 3, // вера: 🕯🕯 + 2 значка своего направления («чистая» — 🕯🕯🕯); в партии 4 веры; отречение −3🪙
    basicStock: {},       // отдельного запаса «всегда в продаже» больше нет: Пашня, Пекарня и Каменная стена — обычные карты колоды владений
    // значки: у каждого своё правило (⚔️ — нападение, 🔗 — шпионаж и стража)
    tradeStep: 2,         // ⚖️ Торг: каждые 2⚖️ — всё на рынке вам на 1🪙 дешевле
    sciStep: 4,           // 📜 Знания: каждые 4📜 — +1 карта в руку
    faithStep: 2,         // 🕯 Подаяния: каждые 2🕯 — +1🪙 в начале хода
    shiftCost: 2,         // Гадатель при дворе: сдвиг суммы броска на 1 стоит 2🪙
    purgeCost: 2,         // снять проклятие: действие + 2🪙, проклятие замешивается в колоду владений
    plantSpy: 3,          // подбросить проклятие: шпионаж +3🔗 (удача — у соперника, провал — в колоду владений)
    penanceGold: 5, penanceTrash: 2, // покаяние: шаг 1 — 5🪙 самому бедному сопернику, шаг 2 — 2 карты из руки из игры
    wrathLoot: 6, lustTake: 3, lustLow: 2, sinSummon: 7, // Гнев: сразу — владение до 6🪙; Похоть: 3 карты из сброса соперника, итог броска до 2 — карта ему; все 7 грехов — призыв до 7 знамён
    spyBuyoff: 3,         // откуп от шпионажа до броска: 3🪙 за каждую 🔗 разницы сил (не меньше 3🪙)
    finishRound: true,    // кто-то собрал цель — круг доигрывается; побеждает тот, у кого цель выполнена в конце круга
  };

  const PROV = {
    N: { name: 'Север', gen: 'Севера', icon: '🏔', union: '⚔️⚔️', sym: 'war' },
    S: { name: 'Юг', gen: 'Юга', icon: '🌾', union: '⚖️⚖️', sym: 'trade' },
    E: { name: 'Восток', gen: 'Востока', icon: '🔮', union: '📜📜', sym: 'sci' },
    W: { name: 'Запад', gen: 'Запада', icon: '🌲', union: '🔗🔗', sym: 'int' },
  };

  const ETYPE = {
    land: { name: 'Земля', mark: '🟦', desc: 'Приносит доход в ход любого игрока' },
    craft: { name: 'Ремесло', mark: '🟩', desc: 'Приносит доход в ваш ход' },
    raid: { name: 'Набег', mark: '🟥', desc: 'Срабатывает в ход другого игрока: забирает золото у того, чей ход' },
    hold: { name: 'Твердыня', mark: '🟪', desc: 'Срабатывает в ваш ход: забирает золото у самого богатого соперника' },
    wall: { name: 'Укрепление', mark: '🧱', desc: 'Не срабатывает от кубика; защищает от нападений, захватить нельзя' },
    bad: { name: 'Проклятие', mark: '⬛', desc: 'Подброшено соперником: вредит, пока лежит. Снять — действие и 2🪙, проклятие уходит в колоду владений' },
  };

  // n — числа кубика, t — тип, inc — доход, per — доход «за каждое…», cost — цена, p — провинция, sym — значок
  const ESTATES = {
    // p — провинция (значок на карте); pair — пара: +N🪙, если у вас есть ещё владение этой же провинции;
    // perProv — «+N🪙 за каждое ваше владение» этой провинции
    field: { name: 'Пашня', n: [1], t: 'land', inc: 1, cost: 1, p: 'S', copies: 3 },
    bakery: { name: 'Пекарня', n: [2, 3, 4], t: 'craft', inc: 1, cost: 1, p: 'S', copies: 3 },
    wall: { name: 'Каменная стена', n: [], t: 'wall', inc: 0, cost: 2, walls: 3, fixed: true, copies: 3 }, // v7: обычная карта колоды владений (модули «Осады», «Шпионаж» или «Беды» — v10.25)

    // Север 🏔
    pasture: { name: 'Пастбище', n: [2], t: 'land', inc: 1, cost: 1, p: 'N', copies: 3, pair: 1 },
    barracks: { name: 'Лагерь наёмников', n: [4], t: 'raid', inc: 2, cost: 2, p: 'N', sym: 'war', copies: 3 },
    smithy: { name: 'Кузница', n: [8], t: 'craft', per: 'war', perN: 1, cost: 4, p: 'N', sym: 'war', copies: 3 },
    mine: { name: 'Рудник', n: [9], t: 'land', inc: 5, cost: 5, p: 'N', copies: 3 },
    shrine: { name: 'Капище предков', n: [6], t: 'land', inc: 1, cost: 3, p: 'N', sym: 'faith', copies: 3, pair: 2 },
    citadel: { name: 'Цитадель', n: [4], t: 'hold', inc: 2, cost: 6, p: 'N', copies: 4, mods: { raidShield: 1 }, ptext: '🟥 Набеги и 🟪 Твердыни соперников забирают у вас на 1🪙 меньше' },

    // Юг 🌾
    shop: { name: 'Лавка', n: [4], t: 'craft', perProv: 'S', perN: 1, cost: 2, p: 'S', sym: 'trade', copies: 3 },
    harvesttemple: { name: 'Храм урожая', n: [6], t: 'craft', inc: 2, cost: 4, p: 'S', sym: 'faith', copies: 3, pair: 2 },
    outpost: { name: 'Застава', n: [9, 10], t: 'raid', inc: 3, cost: 3, p: 'S', sym: 'war', copies: 3 },
    granary: { name: 'Королевская житница', n: [6], t: 'hold', inc: 2, cost: 6, p: 'S', copies: 4, mods: { blueBonus: 1 }, ptext: 'каждая ваша 🟦 Земля приносит на 1🪙 больше' },

    // Восток 🔮
    runestone: { name: 'Рунный камень', n: [5], t: 'land', inc: 1, cost: 3, p: 'E', sym: 'sci', copies: 3, pair: 1 },
    caravan: { name: 'Постоялый двор', n: [3], t: 'raid', inc: 2, cost: 2, p: 'E', sym: 'int', copies: 3 },
    library: { name: 'Библиотека', n: [3], t: 'craft', per: 'sci', perN: 1, cost: 2, p: 'E', sym: 'sci', copies: 3 },
    chancery: { name: 'Королевская канцелярия', n: [3], t: 'hold', inc: 1, cost: 8, p: 'E', copies: 4, mods: { regCheap: 1 }, ptext: 'каждое знамя вам на 1🪙 дешевле' },

    // Запад 🌲
    orchard: { name: 'Яблоневый сад', n: [10], t: 'land', inc: 3, cost: 3, p: 'W', copies: 3, pair: 2 },
    den: { name: 'Притон', n: [10], t: 'raid', inc: 3, cost: 3, p: 'W', sym: 'int', copies: 3 },
    port: { name: 'Пристань контрабандистов', n: [11, 12], t: 'raid', inc: 3, cost: 4, p: 'W', sym: 'trade', copies: 3 },
    thieves: { name: 'Гильдия воров', n: [5], t: 'hold', inc: 2, cost: 7, p: 'W', copies: 4, mods: { redBonus: 1 }, ptext: 'ваши 🟥 Набеги забирают на 1🪙 больше' },
    embassy: { name: 'Посольство', n: [1, 2], t: 'hold', inc: 1, cost: 6, p: 'W', copies: 4, mods: { courtCheap: 1 }, ptext: 'карты двора вам на 1🪙 дешевле' },

    // проклятия (v10.14): беды-владения действуют всегда, пока лежат у того, кому их подбросили (кубик не нужен).
    // Купили на рынке владений — сразу подбросьте сопернику: шпионаж +3🔗. Удача — проклятие у него на столе, провал — замешайте в колоду владений.
    // Снять — в свой ход после броска: действие и 2🪙, проклятие уходит в колоду владений. Сколько проклятий на игроке — не ограничено.
    // bad — ключ эффекта в движке, badText — что делает (для журнала и подсказок)
    falsetax: { name: 'Самозваный мытарь', n: [], t: 'bad', bad: 'tax', inc: 0, cost: 2, copies: 1, badText: 'Доход его 🟩 Ремёсел получает тот, кто подбросил.' },
    blight: { name: 'Неурожай', n: [], t: 'bad', bad: 'blight', inc: 0, cost: 2, copies: 1, badText: 'Его 🟦 Земли не приносят дохода.' },
    plaguehouse: { name: 'Чумная слобода', n: [], t: 'bad', bad: 'quarantine', inc: 0, cost: 2, copies: 1, badText: 'Он не покупает владения.' },
    banditpost: { name: 'Разбойничий стан', n: [], t: 'bad', bad: 'bandits', inc: 0, cost: 2, copies: 1, badText: 'Его 🟥 Набеги и 🟪 Твердыни не срабатывают.' },
    ashes: { name: 'Пепелище', n: [], t: 'bad', bad: 'walls', walls: -2, inc: 0, cost: 2, copies: 1, badText: 'Его 🧱 Стены слабее на 2.' },
    evileye: { name: 'Сглаз', n: [], t: 'bad', bad: 'evileye', inc: 0, cost: 2, copies: 1, badText: 'Он бросает только один кубик.' },
    cursedrelic: { name: 'Проклятая реликвия', n: [], t: 'bad', bad: 'relic', inc: 0, cost: 2, copies: 1, badText: 'Его вера не действует: ни ступени, ни обряд, ни карты веры.' },
    schemer: { name: 'Заговор', n: [], t: 'bad', bad: 'schemer', inc: 0, cost: 2, copies: 1, badText: 'Он не нанимает знамёна.' },

    // стартовые владения Домов: по три у каждого (вместо Пашни и Пекарни), в колоду рынка не входят
    // v10.22 (Блок 5 «Дома»): у каждого Дома свои стартовые владения. Числа через «и» — на двух числах сразу;
    // dbl — на любом дубле у кого угодно; draw — ещё и карты владельцу; temp — значки до конца хода; perDiv — «за каждые N значков»;
    // per 'hand' — за каждую карту в руке; perStage — за каждую ступень веры; faithTwice — есть вера: срабатывает ещё раз целиком;
    // fairCourt — в этот ход карта двора без траты действия; courtDisc — следующая карта двора в этот ход дешевле; spy — шпионаж без карты
    vineyard: { name: 'Виноградник', n: [1, 2], t: 'land', inc: 1, cost: 1, p: 'S', house: 'deer' },
    exchange: { name: 'Меняльная контора', n: [3], t: 'land', per: 'trade', perN: 1, cost: 2, p: 'S', house: 'deer' },
    fairsquare: { name: 'Ярмарочная площадь', n: [4, 5], t: 'land', inc: 2, cost: 3, p: 'S', sym: 'trade', walls: 2, house: 'deer' },
    herbgarden: { name: 'Аптекарский огород', n: [1], t: 'land', inc: 1, draw: 1, cost: 1, p: 'E', house: 'owl' },
    scriptorium: { name: 'Скрипторий', n: [2, 3], t: 'land', per: 'sci', perN: 1, draw: 1, cost: 2, p: 'E', house: 'owl' }, // v10.27: Земля (было Ремесло)
    observatory: { name: 'Звездочётная башня', n: [4, 5], t: 'land', inc: 2, draw: 1, cost: 3, p: 'E', sym: 'sci', walls: 2, house: 'owl' }, // v10.27: Земля, 1 карта (было Ремесло, 2 карты)
    huntground: { name: 'Охотничьи угодья', n: [6, 8], t: 'land', inc: 2, cost: 1, p: 'N', house: 'wolf' },
    armory: { name: 'Оружейная', n: [9, 10, 11], t: 'craft', per: 'war', perN: 1, temp: { war: 1 }, cost: 2, p: 'N', house: 'wolf' },
    wolfden: { name: 'Волчье логово', n: [4, 7], t: 'raid', inc: 3, cost: 3, p: 'N', house: 'wolf' }, // v10.27: без ⚔️
    fishvillage: { name: 'Рыбацкая деревня', n: [6], t: 'land', inc: 2, cost: 1, p: 'W', house: 'serpent' },
    privateer: { name: 'Верфь', n: [8, 9], t: 'craft', per: 'raid', perN: 1, cost: 2, p: 'W', house: 'serpent' },
    piratecove: { name: 'Пиратская бухта', n: [5, 7], t: 'raid', inc: 2, cost: 3, p: 'S', house: 'serpent' }, // v10.27: без ⚔️
    apiary: { name: 'Пасека', n: [1], t: 'land', inc: 1, cost: 1, p: 'W', house: 'bear' }, // v10.27: на 1 (было на 1 и 4)
    meadery: { name: 'Ягодная поляна', n: [2], t: 'land', inc: 1, cost: 2, p: 'W', house: 'bear' }, // v10.27: на 2 (было на 2 и 5)
    sacredgrove: { name: 'Священная роща', n: [3], t: 'land', inc: 0, temp: { faith: 2 }, cost: 3, p: 'W', sym: 'faith', house: 'bear' },
    royalgarden: { name: 'Королевский сад', n: [1], t: 'craft', inc: 1, fairCourt: 1, cost: 1, p: 'S', house: 'lion' },
    palacekitchen: { name: 'Дворцовая кухня', n: [2, 3], t: 'craft', per: 'hand', perN: 1, cost: 2, p: 'S', house: 'lion' },
    throneroom: { name: 'Тронный зал', n: [5, 6], t: 'land', inc: 2, courtDisc: 2, cost: 3, p: 'S', sym: 'trade', walls: 2, house: 'lion' }, // v10.27: Земля (было Ремесло)
    poisongarden: { name: 'Сад ядов', n: ['дубль'], dbl: true, t: 'land', inc: 5, cost: 1, p: 'N', house: 'rose' },
    whisperhouse: { name: 'Дом шёпота', n: [6, 7], t: 'craft', inc: 0, spy: [1, 'steal', 2], cost: 2, p: 'N', house: 'rose' },
    dovecote: { name: 'Голубятня', n: [8, 9], t: 'land', inc: 2, temp: { int: 2 }, cost: 3, p: 'N', sym: 'int', walls: 2, house: 'rose' }, // v10.27: Земля (было Ремесло)
    sunfield: { name: 'Солнечная нива', n: [1], t: 'land', inc: 1, faithTwice: 1, cost: 1, p: 'E', house: 'sun' },
    dawntemple: { name: 'Храм зари', n: [2, 3], t: 'land', per: 'faith', perN: 1, temp: { faith: 1 }, cost: 2, p: 'E', house: 'sun' }, // v10.27: Земля (было Ремесло)
    belltower: { name: 'Колокольня', n: [5, 6], t: 'land', inc: 2, perStage: 1, cost: 3, p: 'E', sym: 'faith', walls: 2, house: 'sun' }, // v10.27: Земля (было Ремесло)
  };

  const ROLES = {
    merchant: { name: 'Купец', icon: '🪙' },
    scholar: { name: 'Учёный', icon: '📜' },
    knight: { name: 'Рыцарь', icon: '⚔️' },
    spy: { name: 'Шпион', icon: '🔗' },
    priest: { name: 'Жрец', icon: '🕯' },
  };

  // fx — обычный эффект, ally — «Свита» (если в этот ход уже сыграна карта той же роли),
  // plot — тип замысла ('timed' ⏳ / 'dice' 🎲), pfx — усиленный эффект замысла
  const COURT = {
    tax: { name: 'Подать', role: null, cost: 0, start: true, fx: [['gold', 1]] },
    herald: { name: 'Вестник', role: null, cost: 1, fx: [['draw', 2], ['gold', 1]], plot: 'dice', pn: [2, 12], pfx: [['draw', 3]] },

    // свита Сборщика — Подати: сыграли до него хоть одну «Подать» — +2🪙 за каждую
    collector: { name: 'Сборщик податей', role: 'merchant', cost: 2, fx: [['gold', 1]], ally: [['perPlayed', 'tax', 1]], allyBy: 'tax', plot: 'timed', pfx: [['gold', 5]] },
    spicer: { name: 'Торговец пряностями', role: 'merchant', cost: 2, fx: [['gold', 2], ['draw', 1]], ally: [['gold', 2]], plot: 'dice', pn: [4, 7], pfx: [['gold', 6]] },
    guildmaster: { name: 'Старшина гильдии', role: 'merchant', cost: 7, fx: [['buys', 1], ['discount', 2]], ally: [['gold', 2]] },

    scribe: { name: 'Писарь', role: 'scholar', cost: 1, fx: [['draw', 1], ['gold', 1]], ally: [['draw', 1]], plot: 'timed', pfx: [['draw', 3]] },
    archivist: { name: 'Хранитель свитков', role: 'scholar', cost: 3, fx: [['draw', 1], ['gold', 2]], ally: [['draw', 1]], plot: 'timed', pfx: [['draw', 3]] },
    inventor: { name: 'Зодчий', role: 'scholar', cost: 4, fx: [['regDiscount', 4]], ally: [['gold', 2]], plot: 'timed', pfx: [['regDiscount', 6]] },

    sappers: { name: 'Подкопщики', role: 'knight', cost: 2, fx: [['siege', 2]], plot: 'dice', pn: [3, 10], pfx: [['ambush', 4]], ally: [['gold', 2]] },
    siegeband: { name: 'Осадный отряд', role: 'knight', cost: 4, fx: [['siege', 3]], plot: 'timed', pfx: [['siege', 5]], ally: [['draw', 1]] },

    blackmailer: { name: 'Вымогатель', role: 'spy', cost: 5, fx: [['spy', 3, 'estate', 4]], plot: 'timed', pfx: [['spy', 5, 'estate', 6]], ally: [['gold', 2]] },

    // ---------- Осадные орудия: Разрушение — владение соперника уходит из игры навсегда ----------
    ram: { name: 'Таран', role: 'knight', cost: 3, fx: [['raze', 2, 3, 'wall']], ally: [['gold', 2]], plot: 'dice', pn: [4, 10], pfx: [['raze', 3, 3]] },
    trebuchet: { name: 'Требушет', role: 'knight', cost: 6, fx: [['raze', 4, 99]], plot: 'timed', pfx: [['raze', 6, 99]], copies: 1 },

    // ---------- новые шпионы ----------
    recruiter: { name: 'Вербовщик', role: 'spy', cost: 5, fx: [['spy', 5, 'poach', 1]], copies: 2, ally: [['draw', 1]], plot: 'timed', pfx: [['spy', 5, 'steal', 4]] },
    courtesan: { name: 'Куртизанка', role: 'spy', cost: 3, fx: [['spy', 4, 'lock', 1]], ally: [['gold', 2]], copies: 2 },
    agitator: { name: 'Смутьян', role: 'spy', cost: 3, fx: [['spy', 4, 'tax', 1]], ally: [['draw', 1]], copies: 2 },

    // ---------- козни (v10.14): разовая пакость сопернику. Сыграли — шпионаж +3🔗: удача — вред сразу.
    // Удача или провал — карта уходит в колоду двора (scheme). Модуль «Шпионаж»
    arson: { name: 'Поджог', role: null, cost: 1, scheme: true, fx: [['spy', 3, 'arson', 4]] },
    denounce: { name: 'Донос', role: null, cost: 2, scheme: true, fx: [['spy', 3, 'denounce', 2]] },
    slander: { name: 'Клевета', role: null, cost: 1, scheme: true, fx: [['spy', 3, 'slander', 1]] },
    poisonfeast: { name: 'Отравленный пир', role: null, cost: 2, scheme: true, fx: [['spy', 3, 'feast', 2]] },

    // ---------- грехи (v10.15, модуль «Вера»): 7 карт двора, по одной. На рынке 0🪙; с v10.30 берутся без действия, сколько угодно за ход.
    // Купили — грех ложится перед игроком (p.sins): «Сейчас» (now) срабатывает тут же, «До конца игры» (pen) действует, пока грех лежит.
    // Снять — только покаянием. Все семь у одного игрока — призыв: до 7 знамён из рядов бесплатно и без действия, один раз за партию
    sin_pride: { name: 'Гордыня', role: null, cost: 0, sin: 'pride', copies: 1, fx: [], now: 'наймите любого вассала или лорда из ряда — бесплатно и без траты действия', pen: 'в начале хода платите 1🪙 за каждое своё знамя' },
    sin_greed: { name: 'Алчность', role: null, cost: 0, sin: 'greed', copies: 1, fx: [], now: 'удвойте своё золото', pen: 'в начале хода отдавайте в банк 1🪙 за каждые 5🪙 в казне' },
    sin_wrath: { name: 'Гнев', role: null, cost: 0, sin: 'wrath', copies: 1, fx: [], now: 'заберите владение соперника до 6🪙; оно в руинах', pen: 'чужие 🟥 Набеги срабатывают на вас ещё раз' },
    sin_envy: { name: 'Зависть', role: null, cost: 0, sin: 'envy', copies: 1, fx: [], now: 'заберите у лидера одно знамя — любое, даже великого лорда — оно ваше', pen: 'соперник нанял знамя — вы отдаёте 1🪙 в банк; догоняющего найма у вас нет' },
    sin_gluttony: { name: 'Чревоугодие', role: null, cost: 0, sin: 'gluttony', copies: 1, fx: [], now: 'возьмите 5 карт', pen: 'в руке на 1 карту меньше' },
    sin_sloth: { name: 'Лень', role: null, cost: 0, sin: 'sloth', copies: 1, fx: [], now: 'после этого хода сделайте ещё один — полный: начало хода, карты, бросок, действия. Дубль в нём даёт ещё ход', pen: 'бросайте только один кубик' },
    sin_lust: { name: 'Похоть', role: null, cost: 0, sin: 'lust', copies: 1, fx: [], now: 'заберите себе в руку до 3 карт из сброса соперника', pen: 'итог вашего броска 1–\u20602 — соперник вслепую берёт одну вашу карту себе в сброс: из руки или из сброса, решаете вы' },
    // Покаяние — карта правил веры (rule: на рынок не идёт). Начать — в свой ход до броска; 4 хода подряд, по шагу
    penance: { name: 'Покаяние', role: null, cost: 0, rule: true, fx: [], steps: ['Отдайте 5🪙 самому бедному сопернику.', 'Уберите из игры 2 карты из руки.', 'В этот ход у вас на одно действие меньше.', 'Уберите из игры одно своё владение.'], result: 'Один ваш грех на выбор снят — он уходит в колоду двора.' },

    // ---------- Жрецы (направление «Вера»): Реликварий на рынке; карты вер — ниже ----------
    reliquary: { name: 'Реликварий', role: 'priest', cost: 4, fx: [['goldPerSym', 'faith', 1, 99]], plot: 'timed', pfx: [['goldPerSym', 'faith', 2, 99]] },
    // ---------- карты вер: по 2 у каждой веры, на рынок не идут — их кладёт себе в сброс тот, кто первым принял веру ----------
    reaper: { name: 'Жница', role: 'priest', cost: 0, faith: 'grain', copies: 1, fx: [['goldPerLand', 1]] },
    miller: { name: 'Мельник', role: 'priest', cost: 0, faith: 'grain', copies: 1, fx: [['gold', 1], ['draw', 1]] },
    breadgiver: { name: 'Хлебодар', role: 'priest', cost: 0, faith: 'harvest', copies: 1, fx: [['goldPerCraft', 1]] },
    strada: { name: 'Страда', role: 'priest', cost: 0, faith: 'harvest', copies: 1, fx: [['fire', 'craft']] },
    copyist: { name: 'Переписчик', role: 'priest', cost: 0, faith: 'star', copies: 1, fx: [['draw', 1], ['gold', 2]], ally: [['draw', 1]] },
    magister: { name: 'Магистр', role: 'priest', cost: 0, faith: 'star', copies: 1, fx: [['regDiscount', 4], ['draw', 1]] },
    wake: { name: 'Огненная тризна', role: 'priest', cost: 0, faith: 'flame', copies: 1, fx: [['goldPerRaid', 1]], ally: [['gold', 2]] },
    forge: { name: 'Горн предков', role: 'priest', cost: 0, faith: 'flame', copies: 1, fx: [['goldPerSym', 'war', 1, 99]] },
    orderbanner: { name: 'Знамя ордена', role: 'priest', cost: 0, faith: 'blade', copies: 1, fx: [['goldPerBanner', 1]] },
    ordershield: { name: 'Щит ордена', role: 'priest', cost: 0, faith: 'blade', copies: 1, fx: [['shield'], ['draw', 1]] },
    doublegame: { name: 'Двойная игра', role: 'priest', cost: 0, faith: 'shade', copies: 1, fx: [['echo']] },
    intercept: { name: 'Перехват', role: 'priest', cost: 0, faith: 'shade', copies: 1, fx: [['snatch']] },
    // v10.31: карты новых вер (вместо карт Ока Провидца и Собора Единого)
    tempter: { name: 'Искуситель', role: 'priest', cost: 0, faith: 'chalice', copies: 1, fx: [['draw', 2], ['goldIfSin', 1]] },
    redmass: { name: 'Алая месса', role: 'priest', cost: 0, faith: 'chalice', copies: 1, fx: [['goldPerSinAll', 1]] },
    shriver: { name: 'Духовник', role: 'priest', cost: 0, faith: 'order', copies: 1, fx: [['gold', 2], ['drawIfClean', 1]] },
    exposure: { name: 'Обличение', role: 'priest', cost: 0, faith: 'order', copies: 1, fx: [['exposeSin', 2]] },
    cauldron: { name: 'Котёл зелий', role: 'priest', cost: 0, faith: 'coven', copies: 1, fx: [['temp', 'int', 2], ['draw', 1]] },
    voodoo: { name: 'Кукла-вольт', role: 'priest', cost: 0, faith: 'coven', copies: 1, fx: [['spy', 3, 'denounce', 2]] },
    herbwife: { name: 'Знахарка', role: 'priest', cost: 0, faith: 'ward', copies: 1, fx: [['gold', 1], ['purgeFree']] },
    doorcharm: { name: 'Оберег у порога', role: 'priest', cost: 0, faith: 'ward', copies: 1, fx: [['darkShield']] },

    // ---------- модуль «Придворные»: карту с блоком «При дворе» можно не сыграть, а посадить на место при дворе ----------
    // seat — постоянное свойство, пока карта сидит при дворе: { mods, prod }; stext — то же словами
    fairwarden: { name: 'Ярмарочный староста', role: 'merchant', cost: 3, fx: [['gold', 2], ['draw', 1]], seat: { mods: { marketDiscount: 1 } }, stext: 'Рынок вам на 1🪙 дешевле.' },
    dreamer: { name: 'Толкователь снов', role: 'scholar', cost: 4, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { dreamPeek: 2 } }, stext: 'Вещий сон: в начале хода посмотрите 2 верхние карты своей колоды — каждую оставьте сверху или положите под низ.' },
    astrologer: { name: 'Звездочёт', role: 'scholar', cost: 5, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { extraTurn: 1 } }, stext: 'Выпал дубль на двух кубиках — сделайте ещё один ход.' },
    chronicler: { name: 'Летописец', role: 'scholar', cost: 4, fx: [['draw', 1], ['regDiscount', 2]], ally: [['draw', 1]], plot: 'timed', pfx: [['draw', 3]], seat: { mods: { fetch: 1 } }, stext: 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.' },

    // v9: ещё 8 придворных (по одной копии) — у каждого своё постоянное свойство
    chamberlain: { name: 'Камергер', role: 'merchant', cost: 4, fx: [['gold', 2], ['draw', 1]], copies: 1, seat: { mods: { seatSlots: 1 } }, stext: 'Ещё одно место при дворе: Камергер садится, никого не сгоняя.' },
    revels: { name: 'Церемониймейстер', role: 'merchant', cost: 5, fx: [['gold', 1], ['draw', 1]], copies: 1, seat: { mods: { seatIncome: 1 } }, stext: 'В начале хода +1🪙 за каждого другого вашего придворного.' },
    augur: { name: 'Гадатель', role: 'scholar', cost: 5, fx: [['reroll', 1], ['gold', 1]], copies: 1, seat: { mods: { shift: 1 } }, stext: 'Раз в ход после броска: заплатите 2🪙 — и выпавшая сумма станет на 1 больше или меньше.' },
    gatekeeper: { name: 'Привратник', role: 'knight', cost: 4, fx: [['gold', 2]], ally: [['gold', 1]], copies: 1, seat: { mods: { buyToll: 1 } }, stext: 'Соперник что-то купил на рынке — вам +1🪙 из банка.' },
    huntsman: { name: 'Ловчий', role: 'knight', cost: 4, fx: [['goldPerRaid', 1], ['gold', 1]], ally: [['draw', 1]], copies: 1, seat: { mods: { redBonus: 1 } }, stext: 'Каждый ваш 🟥 Набег забирает на 1🪙 больше.' },
    cupbearer: { name: 'Кравчий', role: 'merchant', cost: 4, fx: [['goldPerLand', 1]], ally: [['gold', 2]], copies: 1, seat: { mods: { blueBonus: 1 } }, stext: 'Каждая ваша 🟦 Земля приносит на 1🪙 больше.' },
    confessor: { name: 'Духовник', role: 'priest', cost: 4, fx: [['goldPerSym', 'faith', 1, 99], ['gold', 1]], copies: 1, seat: { prod: { faith: 1 } }, stext: 'Даёт значок 🕯, пока сидит при дворе.' },
    gossip: { name: 'Сплетница', role: 'spy', cost: 4, fx: [['gold', 1], ['draw', 1]], copies: 1, seat: { mods: { oppRegGold: 1 } }, stext: 'Соперник нанял знамя — вам +1🪙 из банка.' },

    // Фамильные придворные (модуль «Придворные»): по два у каждого Дома. Первый (HOUSES.courtier) в начале партии сидит при дворе,
    // второй (HOUSES.courtier2) лежит в стартовой колоде — его можно сыграть или посадить
    seneschal: { name: 'Сенешаль', role: 'merchant', cost: 0, sig: true, fam: 'deer', fx: [['gold', 2]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    bookman: { name: 'Книжник', role: 'scholar', cost: 0, sig: true, fam: 'owl', fx: [['draw', 1], ['gold', 1]], seat: { mods: { lordIncome: 3 } }, stext: '+3🪙 в начале хода за каждого вашего лорда и великого лорда.' }, // v10.27: было +6🪙
    armsmaster: { name: 'Оружничий', role: 'knight', cost: 0, sig: true, fam: 'wolf', fx: [['gold', 1]], seat: { mods: { walls: 2, startGold: 2 } }, stext: '🧱 Стены +2. +2🪙 в начале хода.' }, // v10.27: ещё +2🪙
    boatswain: { name: 'Кормчий', role: 'knight', cost: 0, sig: true, fam: 'serpent', fx: [['gold', 2]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    forester: { name: 'Лесничий', role: 'knight', cost: 0, sig: true, fam: 'bear', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    steward: { name: 'Гофмейстер', role: 'merchant', cost: 0, sig: true, fam: 'lion', fx: [['draw', 1], ['gold', 1]], seat: { mods: { courtCheap: 1, startGold: 4 } }, stext: 'Карты двора на рынке вам на 1🪙 дешевле. +4🪙 в начале хода.' }, // v10.27: было +6🪙
    confidante: { name: 'Наперсница', role: 'spy', cost: 0, sig: true, fam: 'rose', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 3 } }, stext: '+3🪙 в начале хода.' }, // v10.27: было +1🪙
    chaplain: { name: 'Капеллан', role: 'priest', cost: 0, sig: true, fam: 'sun', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },

    // Фамильные карты Домов (только в стартовой колоде)
    goldhorn: { name: 'Золотой рог', role: 'merchant', cost: 0, sig: true, fx: [['buys', 1]] },
    owlsight: { name: 'Совиный взгляд', role: 'scholar', cost: 0, sig: true, fx: [['draw', 2]], plot: 'dice', pn: [3, 11], pfx: [['gold', 5]] },
    wolfpack: { name: 'Волчья стая', role: 'knight', cost: 0, sig: true, fx: [['siege', 2]], plot: 'timed', pfx: [['siege', 4]] },
    boarding: { name: 'Абордаж', role: 'knight', cost: 0, sig: true, fx: [['goldPerRaid', 1], ['gold', 1]], plot: 'timed', pfx: [['gold', 4]] },
    bearhoard: { name: 'Медвежий запас', role: 'merchant', cost: 0, sig: true, fx: [['goldPerLand', 1], ['gold', 1]], ally: [['gold', 2]], plot: 'timed', pfx: [['goldPerLand', 1], ['gold', 2]] },
    lionroar: { name: 'Львиный рык', role: 'merchant', cost: 0, sig: true, fx: [['draw', 1]], ally: [['gold', 2]] },

    // v10.22 (Блок 5 «Дома»): по две фамильные карты у каждого из 8 Домов — свои механики, не повторяют рынок.
    // Прежние фамильные карты (выше) в колоды Домов больше не входят — остались для партий, сохранённых до 10.22
    deer_house: { name: 'Торговый дом', role: 'merchant', cost: 0, sig: true, fx: [['goldPerEstate', 1]] },
    deer_swap: { name: 'Меняла', role: 'merchant', cost: 0, sig: true, fx: [['swapEstate']] },
    owl_wisdom: { name: 'Мудрость предков', role: 'scholar', cost: 0, sig: true, fx: [['drawPerSym', 'sci', 2]] },
    owl_astro: { name: 'Астролябия', role: 'scholar', cost: 0, sig: true, fx: [['ownRoll']] },
    wolf_hunt: { name: 'Волчья охота', role: 'knight', cost: 0, sig: true, fx: [['siege', 2]] }, // v10.27: одно нападение +2⚔️ (было два по +1⚔️)
    wolf_trophy: { name: 'Трофеи', role: 'knight', cost: 0, sig: true, fx: [['goldPerCapture', 2, 1]] },
    serpent_board: { name: 'Абордаж', role: 'knight', cost: 0, sig: true, fx: [['goldPerRaid', 1], ['gold', 1]] }, // v10.22: из банка, как до 10.22 (решение владельца)
    serpent_raid: { name: 'Пиратский рейд', role: 'knight', cost: 0, sig: true, fx: [['raidNow', 1]] }, // каждый Набег — по 1🪙 с каждого соперника
    bear_honey: { name: 'Медовые соты', role: 'merchant', cost: 0, sig: true, fx: [['landUp', 1]] },
    bear_sleep: { name: 'Спячка', role: 'merchant', cost: 0, sig: true, fx: [['sleep', 2]], preRoll: true },
    lion_pride: { name: 'Прайд', role: 'merchant', cost: 0, sig: true, fx: [['goldPerPlay', 1]] },
    lion_grace: { name: 'Королевская милость', role: 'merchant', cost: 0, sig: true, fx: [['fairCourt', 1]] },
    rose_whisper: { name: 'Шёпот розы', role: 'spy', cost: 0, sig: true, fx: [['spy', 2, 'handCard', 1]] },
    rose_swap: { name: 'Подмена', role: 'spy', cost: 0, sig: true, fx: [['swapHand']] },
    sun_dawn: { name: 'Восход', role: 'priest', cost: 0, sig: true, fx: [['drawPerStage', 1]] },
    sun_truce: { name: 'Святое перемирие', role: 'priest', cost: 0, sig: true, fx: [['truce', 10]] }, // v10.26: 🧱 Стены +10 до своего хода (было — неприкосновенность)
  };

  // ---------- Дома ----------
  // dir — родное направление (планшет даёт 1 его значок); faith — вера Дома (её можно принять, имея на 1🕯 меньше);
  // estates — три стартовых владения Дома (Пашни и Пекарни на старте больше нет); heir — Наследник Дома (личный лорд); gold — добавка к стартовому золоту
  const HOUSES = {
    deer: {
      name: 'Дом Оленя', short: 'Олени', gen: 'Оленей', dat: 'Оленям', sigil: '🦌', path: 'Торговля', dir: 'trade',
      about: 'Купцы и землевладельцы Юга. Герб — золотой олень.',
      ability: 'Купцы: всё на рынке вам на 1🪙 дешевле; в начале хода +1🪙 за каждые 2 ваших владения.',
      mods: { marketDiscount: 1, estateGold: 1 }, gold: 3, // v10.27: ещё доход за владения
      deck: ['collector', 'deer_house', 'deer_swap'], estates: ['vineyard', 'exchange', 'fairsquare'], heir: 'heir_deer', courtier: 'seneschal',
    },
    owl: {
      name: 'Дом Совы', short: 'Совы', gen: 'Сов', dat: 'Совам', sigil: '🦉', path: 'Наука', dir: 'sci',
      about: 'Учёные Востока: архивы, звездочёты, расчёт. Герб — сова.',
      ability: 'Раз в ход можно перебросить кубики.',
      mods: { reroll: 1 }, gold: 1,
      deck: ['collector', 'owl_wisdom', 'owl_astro'], estates: ['herbgarden', 'scriptorium', 'observatory'], heir: 'heir_owl', courtier: 'bookman',
    },
    wolf: {
      name: 'Дом Волка', short: 'Волки', gen: 'Волков', dat: 'Волкам', sigil: '🐺', path: 'Война', dir: 'war',
      about: 'Северные лорды, живут войной. Герб — волк.',
      ability: 'Каждое ваше нападение +2⚔️.',
      mods: { siege: 2 }, gold: 0,
      deck: ['collector', 'wolf_hunt', 'wolf_trophy'], estates: ['huntground', 'armory', 'wolfden'], heir: 'heir_wolf', courtier: 'armsmaster',
    },
    serpent: {
      name: 'Дом Змея', short: 'Змеи', gen: 'Змей', dat: 'Змеям', sigil: '🐍', path: 'Война и море', dir: 'war',
      about: 'Мореходы побережья: торгуют, а при случае грабят. Герб — морской змей.',
      ability: '🟥 Ваши Набеги забирают +1🪙.',
      mods: { redBonus: 1 }, gold: 7, // v10.27: без «Набеги срабатывают и в ваш ход»
      deck: ['collector', 'serpent_board', 'serpent_raid'], estates: ['fishvillage', 'privateer', 'piratecove'], heir: 'heir_serpent', courtier: 'boatswain',
    },
    bear: {
      name: 'Дом Медведя', short: 'Медведи', gen: 'Медведей', dat: 'Медведям', sigil: '🐻', path: 'Земли и старые боги', dir: 'faith',
      about: 'Лесные бароны Севера: пашни, пасеки, священные рощи. Герб — бурый медведь.',
      ability: '🟦 Ваши Земли на вашем броске приносят +1🪙.',
      mods: { landOwn: 1 }, gold: 2, // v10.27: было — на любом броске
      deck: ['collector', 'bear_honey', 'bear_sleep'], estates: ['apiary', 'meadery', 'sacredgrove'], heir: 'heir_bear', courtier: 'forester',
    },
    lion: {
      name: 'Дом Льва', short: 'Львы', gen: 'Львов', dat: 'Львам', sigil: '🦁', path: 'Двор', dir: 'trade',
      about: 'Столичная знать: приёмы, посольства, большой двор. Герб — золотой лев.',
      ability: 'Купленная карта двора сразу идёт в руку — её можно сыграть в тот же ход.',
      mods: { courtToHand: 1 }, gold: 5,
      deck: ['collector', 'lion_pride', 'lion_grace'], estates: ['royalgarden', 'palacekitchen', 'throneroom'], heir: 'heir_lion', courtier: 'steward',
    },
    // v10.22 (Блок 5 «Дома»): Роза — шпионы (нужен модуль «Шпионаж»), Солнце — вера (нужен модуль «Вера»)
    rose: {
      name: 'Дом Розы', short: 'Розы', gen: 'Роз', dat: 'Розам', sigil: '🌹', path: 'Интриги и шпионы', dir: 'int',
      about: 'Интриганы Севера: тайные письма, яды и шёпот за портьерой. Герб — алая роза.',
      ability: 'Тайная канцелярия: в начале хода — шпионаж без карты; удача — украдите 2🪙.',
      mods: { freeSpy: 1 }, gold: 3,
      deck: ['collector', 'rose_whisper', 'rose_swap'], estates: ['poisongarden', 'whisperhouse', 'dovecote'], heir: 'heir_rose', courtier: 'confidante',
    },
    sun: {
      name: 'Дом Солнца', short: 'Солнечные', gen: 'Солнечных', dat: 'Солнечным', sigil: '☀️', path: 'Вера и свет', dir: 'faith',
      about: 'Храмовые князья Востока: колокольни, паломники и рассветные службы. Герб — золотое солнце.',
      ability: 'Озарение: пока у вас есть вера, в начале хода возьмите карту.',
      mods: { faithDraw: 1 }, gold: 4,
      deck: ['collector', 'sun_dawn', 'sun_truce'], estates: ['sunfield', 'dawntemple', 'belltower'], heir: 'heir_sun', courtier: 'chaplain',
    },
  };

  // ---------- Знамёна: вассалы (v), лорды (l), великие лорды (g) ----------
  // dir — направление: знамя даёт 1 его значок; значки направления дают скидку при найме (до TIERS[tier].cap).
  // prod — значки сверх этого; mods — свойства; tax — надбавка: пока знамя у вас, ваши следующие знамёна дороже ({v, l, g});
  // upkeep — содержание в начале хода: по уровню знамени (RULES: вассал 1🪙, лорд 2🪙, великий 4🪙); take — разово при найме; heir — Наследник этого Дома; needs — нужен модуль
  const BAN = {};
  const ban = (tier, dir, id, name, title, cost, mods, text, o = {}) => {
    BAN[id] = { id, tier, dir, name, title, cost, mods: mods || {}, text, prod: o.prod || {}, tax: null, upkeep: tier === 'v' ? RULES.vassalUpkeep : tier === 'l' ? RULES.lordUpkeep : RULES.greatUpkeep, take: o.take || null, heir: o.heir || null, needs: o.needs || null, black: o.black || null };
  };
  // вассалы — помогают зарабатывать на владениях и картах двора: по 5 на направление без модулей (25 ≥ 6 × 4 игрока — хватает всем)
  // ⚖️ Торговля — доход с владений и рынка (Олени, Львы)
  ban('v', 'trade', 'fuller', 'Агнесса Фуллер', 'староста ремесленников', 10, { greenBonus: 1 }, '🟩 Ремёсла приносят +1🪙.');
  ban('v', 'trade', 'grain', 'Сэр Освальд Грейн', 'землевладелец', 12, { blueBonus: 1 }, '🟦 Земли приносят +1🪙.');
  ban('v', 'trade', 'baltazar', 'Бальтазар Монетный', 'королевский поставщик', 15, { marketDiscount: 1 }, 'Всё на рынке вам на 1🪙 дешевле.');
  ban('v', 'trade', 'cornelia', 'Корнелия Пышная', 'хранительница казны', 18, { startGold: 2 }, '+2🪙 в начале хода.');
  ban('v', 'trade', 'frida', 'Фрида Шёлковая', 'торговка тканями', 14, { craftIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваших 🟩 Ремесла.');
  // 📜 Наука — карты и кубики (Совы)
  ban('v', 'sci', 'ida', 'Сестра Ида', 'библиотекарь', 10, { provBonus_E: 1 }, 'Ваши владения Востока приносят +1🪙.');
  ban('v', 'sci', 'magnus', 'Магнус Стерн', 'астроном', 15, { reroll: 1 }, 'Раз в ход можно перебросить кубики.');
  ban('v', 'sci', 'tobias', 'Слепой Тобиас', 'провидец', 15, { peek: 1 }, 'Добросок: бросьте один кубик и, увидев его, решите, бросать ли второй.');
  ban('v', 'sci', 'ilanna', 'Иланна', 'хранительница архива', 20, { hand: 1 }, '+1 карта в руку.');
  ban('v', 'sci', 'orvin', 'Орвин', 'знаток жребия', 13, { lowRollGold: 3 }, 'Выпала 1 на кубике — +3🪙.');
  // ⚔️ Война — набеги, дань и нападения (Волки, Змеи)
  ban('v', 'war', 'gunnar', 'Гуннар Хольт', 'оружейник', 10, { provBonus_N: 1 }, 'Ваши владения Севера приносят +1🪙.');
  ban('v', 'war', 'brand', 'Бранд Каменный', 'кастелян', 10, { walls: 3 }, '🧱 Стены +3.', { needs: 'sieges' });
  ban('v', 'war', 'eirik', 'Эйрик Быстрый', 'предводитель конницы', 12, { redBonus: 1 }, '🟥 Набеги забирают +1🪙.');
  ban('v', 'war', 'halvdan', 'Бьорн Секира', 'вожак набегов', 14, { raidSym: 1, raidPer: 2 }, 'Каждые 2 ваших 🟥 Набега дают +1⚔️.'); // v10.26: было — за каждый Набег
  ban('v', 'war', 'olaf', 'Олаф Щитоносец', 'начальник стражи', 12, { raidShield: 2 }, 'Чужие 🟥 Набеги и 🟪 Твердыни забирают у вас на 2🪙 меньше.');
  ban('v', 'war', 'vigo', 'Вигго Следопыт', 'вожак разъездов', 13, { raidDraw: 1 }, 'Сработал ваш 🟥 Набег — возьмите карту.');
  // 🔗 Интриги — золото из чужих рук
  ban('v', 'int', 'sabina', 'Госпожа Сабина', 'хозяйка соглядатаев', 10, { provBonus_W: 1 }, 'Ваши владения Запада приносят +1🪙.');
  ban('v', 'int', 'belladonna', 'Леди Белладонна', 'отравительница', 13, { buyToll: 1 }, 'Соперник купил что-то на рынке — вам +1🪙.');
  ban('v', 'int', 'quentin', 'Квентин', 'мастер тайных дел', 15, { spy: 2 }, 'Каждый ваш шпионаж +2🔗.', { needs: 'spy' });
  ban('v', 'int', 'isabeau', 'Мадам Изабо', 'хозяйка пиров', 19, { tithe: 1 }, 'Десятина: в начале хода возьмите 1🪙 у самого богатого соперника.');
  ban('v', 'int', 'rosalinda', 'Розалинда', 'тайная посланница', 14, { oppRegGold: 1 }, 'Соперник нанял знамя — вам +1🪙.');
  ban('v', 'int', 'ferran', 'Ферран Златоуст', 'придворный ходатай', 12, { courtCheap: 2 }, 'Карты двора на рынке вам на 2🪙 дешевле.');
  // 🕯 Вера — свечи, Отставка и вера (Медведи)
  ban('v', 'faith', 'emmerich', 'Брат Эммерих', 'паломник', 10, { provBonus_S: 1 }, 'Ваши владения Юга приносят +1🪙.');
  ban('v', 'faith', 'agatha', 'Мать Агата', 'настоятельница', 12, { retireGold: 2 }, 'Отставка приносит +2🪙.');
  ban('v', 'faith', 'tit', 'Тит', 'странствующий проповедник', 13, { riteTwice: 1 }, 'Обряд каждой вашей веры можно провести дважды за ход.', { needs: 'faith' });
  ban('v', 'faith', 'hilda', 'Сестра Хильда', 'лекарка', 14, { retireDraw: 1 }, 'Отставка: возьмите 2 карты вместо 1.');
  ban('v', 'faith', 'mirra', 'Сестра Мирра', 'хозяйка богадельни', 14, { landOthers: 2 }, '🟦 Земли в чужой ход приносят +2🪙.');
  ban('v', 'faith', 'benedikt', 'Отец Бенедикт', 'хранитель дорог', 16, { provIncome: 1 }, 'В начале хода +1🪙 за каждую провинцию, где у вас есть владения.');
  // v10.21 — блок «Знамёна»: по 8 новых в каждом ряду; black — чёрная рамка у знамён про проклятия и козни
  ban('v', 'faith', 'lukas', 'Брат Лукас', 'звонарь', 12, { riteGold: 1 }, 'Каждый обряд вашей веры — ещё +1🪙.', { needs: 'faith' });
  ban('v', 'faith', 'vedana', 'Знахарка Ведана', 'травница', 13, { darkGuard: 2 }, 'Проклятия и козни против вас слабее на 2🔗.', { needs: 'bad', black: 1 });
  ban('v', 'trade', 'klara', 'Клара Меняла', 'ростовщица', 12, { loan: 1 }, 'По желанию, раз в ход: возьмите 3🪙 в долг. Если брали — в начале следующего хода, после содержания, спишут 4🪙.');
  ban('v', 'sci', 'miron', 'Мирон Звездочёт', 'составитель календарей', 12, { peekTop: 1 }, 'В начале хода посмотрите верхнюю карту своей колоды двора — можно положить её под низ.');
  ban('v', 'war', 'helga', 'Хельга Дозорная', 'начальница дозора', 12, { defendGold: 3 }, 'Отбили нападение или шпионаж — +3🪙.', { needs: 'sieges|spy|bad' });
  ban('v', 'int', 'melania', 'Сводня Мелания', 'хозяйка тайного дома', 12, { sinFee: 4 }, 'Соперник взял грех — возьмите у него 4🪙.', { needs: 'faith' });
  ban('v', 'sci', 'berengar', 'Хронист Беренгар', 'летописец обители', 13, { markGold: 2 }, 'Каждая отметка вашего ритуала — +2🪙.', { needs: 'faith' });
  ban('v', 'int', 'vetta', 'Сестра-тень Ветта', 'связная', 13, { schemeKeep: 1 }, 'Ваши козни после розыгрыша идут в ваш сброс, а не в колоду двора.', { needs: 'bad', black: 1 });

  // лорды — меняют правила лично для вас; каждый даёт +1 место при дворе. По 3 на направление без модулей
  // (15 = 4 × 3 соперника + 3: даже если соперники наняли по 4 лорда из ряда, вам хватит трёх к Наследнику)
  ban('l', 'trade', 'martin', 'Мартин Скупой', 'ключник короля', 23, { freeCourtBuy: 1 }, 'Ярмарка: раз в ход карту двора можно купить, не тратя действие.');
  ban('l', 'trade', 'leopold', 'Леопольд Миротворец', 'королевский посол', 22, { regCheap: 2 }, 'Каждое знамя вам на 2🪙 дешевле.');
  ban('l', 'trade', 'hugo', 'Гуго Неутомимый', 'мастер гильдий', 30, { buys: 1 }, '+1 действие каждый ход.');

  ban('l', 'sci', 'anselm', 'Ансельм Мудрый', 'королевский летописец', 27, { hand: 1 }, '+1 карта в руку.');
  ban('l', 'sci', 'alberich', 'Альберих Чародей', 'придворный маг', 26, { advantage: 1 }, 'Бросайте кубики дважды и оставляйте лучший бросок.');
  ban('l', 'sci', 'albin', 'Альбин Провидец', 'королевский астролог', 23, { plotSlots: 1, plotGold: 2 }, '+1 место для замысла. Сработавший замысел даёт ещё +2🪙.', { needs: 'plots' });
  ban('l', 'sci', 'theodor', 'Теодор Учёный', 'наместник Востока', 24, { provBonus_E: 2 }, 'Ваши владения Востока приносят +2🪙.');

  ban('l', 'war', 'gottfried', 'Готфрид Грозный', 'лорд-командующий', 25, { siege: 2, lootPlus: 2 }, 'Каждое ваше нападение +2⚔️, и захватом можно взять владение до 6🪙.', { needs: 'sieges' });
  ban('l', 'war', 'bertrand', 'Бертран Рыжий', 'капитан наёмников', 23, { redBonus: 2 }, '🟥 Набеги забирают +2🪙.');
  ban('l', 'war', 'robert', 'Робер Лесной', 'хранитель лесов', 22, { freeRaidBuy: 1 }, 'Ярмарка: раз в ход 🟥 Набег можно купить, не тратя действие.');
  ban('l', 'war', 'hagen', 'Хаген Железнобокий', 'наместник Севера', 24, { provBonus_N: 2 }, 'Ваши владения Севера приносят +2🪙.');

  ban('l', 'int', 'maurice', 'Морис Тихий', 'глава тайной стражи', 25, { spy: 2, spyWinGold: 2 }, 'Каждый ваш шпионаж +2🔗. Удачный шпионаж — ещё +2🪙.', { needs: 'spy' });
  ban('l', 'int', 'isolde', 'Изольда Властная', 'вдовствующая королева', 24, { buyToll: 2 }, 'Соперник купил что-то на рынке — вам +2🪙.');
  ban('l', 'int', 'guillaume', 'Гильом Двуличный', 'королевский дознаватель', 24, { oppRegGold: 3 }, 'Соперник нанял знамя — вам +3🪙.');
  ban('l', 'int', 'rowena', 'Леди Ровена', 'наместница Запада', 24, { provBonus_W: 2 }, 'Ваши владения Запада приносят +2🪙.');

  ban('l', 'faith', 'irmina', 'Мать Ирмина', 'настоятельница аббатства', 23, { candleGold: 1 }, 'В начале хода +1🪙 за каждую вашу 🕯.');
  ban('l', 'faith', 'bruno', 'Бруно', 'хранитель реликвий', 23, { lordIncome: 1 }, 'В начале хода +1🪙 за каждого вашего лорда и великого лорда.');
  ban('l', 'faith', 'warden', 'Блюститель Обетов', 'страж веры', 22, { oathFree: 1 }, 'Обет вашей веры на вас не действует.', { needs: 'faith' });
  ban('l', 'faith', 'gregory', 'Архиепископ Григорий', 'первосвященник', 24, { twoFaiths: 1 }, 'Можно исповедовать две веры сразу: блага, обеты и обряды обеих.', { needs: 'faith' });
  ban('l', 'faith', 'sebastian', 'Аббат Себастьян', 'настоятель Юга', 24, { provBonus_S: 2 }, 'Ваши владения Юга приносят +2🪙.');
  // v10.21: новые лорды (Морвена — лорд по решению владельца: девятый)
  ban('l', 'trade', 'beatrice', 'Беатрис Шёлковая', 'хозяйка караванов', 24, { greenBonus: 2 }, '🟩 Ремёсла приносят +2🪙.');
  ban('l', 'sci', 'eustace', 'Евстафий', 'хранитель карт', 25, { cycle: 1 }, 'Раз в ход: сбросьте карту из руки и возьмите новую.');
  ban('l', 'int', 'morena', 'Морена Шёпот', 'мастер интриг', 25, { darkSpy: 3, darkWinGold: 2 }, 'Ваши проклятия и козни сильнее на 3🔗. Удались — ещё +2🪙.', { needs: 'bad', black: 1 });
  ban('l', 'faith', 'clement', 'Отец Климент', 'инквизитор', 24, { freePurge: 1 }, 'Раз в ход снимите с себя проклятие — без действия и без золота.', { needs: 'bad', black: 1 });
  ban('l', 'war', 'gautier', 'Готье Кровавый', 'мастер турниров', 25, { siege: 3, siegeLossFee: 3 }, 'Ваше нападение сильнее на 3⚔️. Проиграли нападение — отдайте 3🪙 тому, на кого нападали.', { needs: 'sieges' });
  ban('l', 'int', 'valdemar', 'Князь Вальдемар', 'князь пороков', 25, { sinGold: 1 }, 'В начале хода +1🪙 за каждый ваш грех.', { needs: 'faith' });
  ban('l', 'sci', 'gertrude', 'Аббатиса Гертруда', 'настоятельница обители', 25, { twoRituals: 1 }, 'Можно пройти оба ритуала своей веры и вести два ритуала сразу.', { needs: 'faith' });
  ban('l', 'war', 'dietrich', 'Капитан Дитрих', 'мастер осад', 24, { cleanCapture: 1 }, 'Захваченное вами владение приходит без руин.', { needs: 'sieges' });
  ban('l', 'int', 'morvena', 'Владычица Морвена', 'мать пороков', 25, { sinDouble: 1 }, 'Наказания всех грехов — у соперников и у вас — срабатывают дважды (кроме «Лени»).', { needs: 'faith' });

  // Наследники Домов — личные лорды: лежат у планшета с начала партии и усиливают стратегию Дома
  ban('l', 'trade', 'heir_deer', 'Леди Элинор', 'наследница Дома Оленя', 31, { freeEstateBuy: 1 }, 'Ярмарка: раз в ход владение можно купить, не тратя действие.', { heir: 'deer' });
  ban('l', 'sci', 'heir_owl', 'Аделард', 'наследник Дома Совы', 25, { lordUpkeep1: 1 }, 'Содержание ваших лордов и великих — по 1🪙.', { heir: 'owl' }); // v10.27: было «+1 карта в руку»
  ban('l', 'war', 'heir_wolf', 'Сэр Ульрик', 'наследник Дома Волка', 25, { lootPlus: 99 }, 'Захватом можно взять владение любой цены.', { heir: 'wolf' });
  ban('l', 'war', 'heir_serpent', 'Дуглас', 'наследник Дома Змея', 25, { redIncome: 2 }, 'В начале хода +2🪙 за каждый ваш 🟥 Набег.', { heir: 'serpent' });
  ban('l', 'faith', 'heir_bear', 'Уна', 'наследница Дома Медведя', 25, { landIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваши 🟦 Земли.', { heir: 'bear' });
  ban('l', 'trade', 'heir_lion', 'Леонора', 'наследница Дома Льва', 25, { allyAll: 1 }, 'Свита срабатывает у всех ваших карт двора — даже у первой за ход.', { heir: 'lion' });
  ban('l', 'int', 'heir_rose', 'Леди Вивьен', 'наследница Дома Розы', 25, { spyGrow: 3 }, 'Каждый удачный шпионаж делает ваши следующие шпионажи сильнее на 1🔗 — до конца партии, до +3🔗.', { heir: 'rose' });
  ban('l', 'faith', 'heir_sun', 'Элиан', 'наследник Дома Солнца', 25, { stageDawn: 1 }, 'В начале хода +1🪙 за каждую ступень вашей веры (I–III).', { heir: 'sun' });

  // великие лорды — власть над столом; содержание 4🪙 в начале хода, иначе уходят — замешиваются в свою колоду
  ban('g', 'trade', 'jacob', 'Заимодавец Якоб', 'королевский банкир', 34, { savings: 1 }, 'В начале хода +1🪙 за каждые 5🪙 в казне.', { take: [['gold', 6]] });
  ban('g', 'trade', 'doge', 'Дож Лоренцо', 'правитель вольного города', 36, { estateGold: 1 }, 'Казначейство: в начале хода +1🪙 за каждые 2 ваших владения.', { take: [['gold', 3]] });
  ban('g', 'sci', 'matilda', 'Регентша Матильда', 'наставница короля', 34, { hand: 2 }, '+2 карты в руку.', { take: [['draw', 2]] });
  ban('g', 'sci', 'aldo', 'Магистр Альдо', 'ректор университета', 36, { hand: 1, extraTurn: 1 }, '+1 карта в руку. Выпал дубль на двух кубиках — сделайте ещё один ход.', { take: [['draw', 2]] });
  ban('g', 'war', 'luca', 'Кондотьер Лука', 'вождь вольных отрядов', 37, { siege: 3, siegeWinGold: 3 }, 'Каждое ваше нападение +3⚔️. Победа в нападении +3🪙.', { take: [['gold', 3]], needs: 'sieges' });
  ban('g', 'war', 'conrad', 'Коннетабль Конрад', 'предводитель войска', 34, { shield: 3 }, 'Нападения и шпионы против вас слабее на 3.', { take: [['gold', 3]] });
  ban('g', 'war', 'edward', 'Лорд-протектор Эдуард', 'хранитель границ', 34, { walls: 10, raidShield: 2 }, '🧱 Стены +10. Чужие 🟥 Набеги и 🟪 Твердыни забирают у вас на 2🪙 меньше.', { take: [['gold', 3]] });
  ban('g', 'int', 'otto', 'Маркграф Оттон', 'повелитель пограничья', 37, { buyToll: 1, oppRegGold: 3 }, 'Соперник купил что-то на рынке — вам +1🪙; нанял знамя — +3🪙.', { take: [['gold', 3]] });
  ban('g', 'int', 'wilhelm', 'Соглядатай Вильгельм', 'глава шпионов', 34, { spy: 3, spyWinGold: 3 }, 'Каждый ваш шпионаж +3🔗. Удачный шпионаж — ещё +3🪙.', { take: [['gold', 3]], needs: 'spy' });
  ban('g', 'faith', 'oberon', 'Хранитель мощей Оберон', 'страж реликвий', 34, { blueBonus: 1 }, '🟦 Земли приносят +1🪙.', { take: [['gold', 3]] });
  ban('g', 'faith', 'aurelius', 'Святой Аврелий', 'целитель', 34, { fetch: 1 }, 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.', { take: [['draw', 2]] });
  // v10.21: новые великие лорды
  ban('g', 'faith', 'hieronymus', 'Патриарх Иероним', 'глава церкви', 35, { riteExtra: 1, riteGold: 2 }, 'Обряд каждой вашей веры — ещё раз за ход (с Титом — трижды). Каждый обряд — ещё +2🪙.', { take: [['draw', 2]], needs: 'faith' });
  ban('g', 'int', 'lucrezia', 'Лукреция Отравительница', 'королева ядов', 36, { curseSure: 1, curseIncome: 1 }, 'Ваши проклятия ложатся без броска, откупиться от них нельзя. В начале хода +1🪙 за каждое ваше проклятие у соперников.', { take: [['gold', 3]], needs: 'bad', black: 1 });
  ban('g', 'trade', 'ortensia', 'Ортензия', 'владычица гаваней', 35, { marketSwap: 1 }, 'Раз в ход: положите карту двора из руки (не Подать и не фамильную) в ряд рынка и возьмите взамен любую карту из этого ряда.', { take: [['gold', 3]] });
  ban('g', 'war', 'wolfrada', 'Баронесса Вольфрада', 'гроза дорог', 36, { freeSiege: 4 }, 'В начале хода — бесплатное нападение +4⚔️ на любого соперника; проиграли — отдайте ему 3🪙.', { take: [['gold', 3]], needs: 'sieges' });
  ban('g', 'faith', 'karl', 'Инквизитор Карл', 'судья грешников', 35, { sinTax: 2 }, 'В начале вашего хода каждый соперник платит вам 2🪙 за каждый свой грех.', { take: [['gold', 3]], needs: 'faith' });
  ban('g', 'sci', 'celestin', 'Магистр Целестин', 'хранитель равновесия', 35, { sinSafe: 1 }, 'Грехи не мешают вашим ритуалам: начинать можно, отметки не сгорают, чудеса не молчат.', { take: [['draw', 2]], needs: 'faith' });
  ban('g', 'sci', 'severin', 'Регент Северин', 'правая рука трона', 36, { delist: 2 }, 'Раз в ход снимите с торгов до двух карт рынка — владения или карты двора. На их место выйдут новые.', { take: [['draw', 2]] });
  ban('g', 'trade', 'elvira', 'Банкирша Эльвира', 'хозяйка банка', 35, { deposit: 1 }, 'Раз в ход положите 1🪙 во вклад. В начале каждого хода получайте столько 🪙, сколько во вкладе. Уйдёт Эльвира — вклад пропадёт.', { take: [['gold', 3]] });

  // ---------- Веры ----------
  // 10 вер (v10.31): ⚖️ Колос, Урожай, Обережники; 📜 Звёздный Свет, Алая Чаша; ⚔️ Пламя, Клинок, Белый Орден; 🔗 Тихая Тень, Чёрный Ковен.
  // В партии — 4: по одной случайной каждого направления (Ковен и Обережники — только с модулем «Беды»).
  // Принять: 🕯🕯 + 2 значка направления веры (Дому этого направления и Медведям — на 1🕯 меньше).
  // Благо I действует сразу; ступени II и III — когда у вас 🕯3 и 🕯5 на столе. Обряд — раз в ход у каждой вашей веры (v10.30). Обет — ограничение, пока вы в вере.
  // cards — 2 карты веры: принявший веру первым кладёт их себе в сброс; отрёкся — карты возвращаются к вере.
  // rite.cost: gold — заплатить в банк, trash — сбросить карты из руки в свой сброс (v10.30; раньше — убрать из игры)
  // oath: no_raid / no_craft — нельзя покупать такие владения; gift — oathN🪙 самому бедному в начале хода; oneDie — только один кубик;
  //       no_retire — без Отставки; attack — без захвата и разрушения; no_renounce — отречься нельзя; hire_war — без знамён Войны
  // prod2 / prod3 — значки, которые даёт ступень II / III (Пламя Предков II: +2⚔️)
  const FAITHS = {
    grain: { name: 'Златой Колос', icon: '🌾', dir: 'trade',
      mods: { blueBonus: 1 }, mods2: { blueBonus: 1 }, mods3: { freeLandBuy: 1 },
      text: '🟦 Земли приносят +1🪙.', text2: '🟦 Земли приносят ещё +1🪙.', text3: 'Раз в ход 🟦 Землю можно купить, не тратя действие.',
      rite: { name: 'Первый сноп', cost: { trash: 1 }, fx: [['goldPerLand', 1]] }, oath: 'no_raid', oathText: 'Нельзя покупать 🟥 Набеги.',
      cards: ['reaper', 'miller'] },
    harvest: { name: 'Праздник Урожая', icon: '🌻', dir: 'trade',
      mods: { greenBonus: 1 }, mods2: { craftIncome: 1 }, mods3: { craftAny: 1 },
      text: '🟩 Ремёсла приносят +1🪙.', text2: 'В начале хода +1🪙 за каждые 2 ваших 🟩 Ремесла.', text3: '🟩 Ремёсла приносят доход и в чужой ход.',
      rite: { name: 'Пир', cost: { trash: 1 }, fx: [['goldPerCraft', 1]] }, oath: 'gift', oathN: 2, oathText: 'Щедрость: в начале хода отдайте 2🪙 самому бедному сопернику.',
      cards: ['breadgiver', 'strada'] },
    star: { name: 'Звёздный Свет', icon: '✨', dir: 'sci',
      mods: { allyScholar: 1 }, mods2: { hand: 1 }, mods3: { fetch: 1 },
      text: 'Ваши карты Учёных всегда играются со свитой.', text2: '+1 карта в руку.', text3: 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.',
      rite: { name: 'Диспут', cost: { trash: 1 }, fx: [['draw', 2]] }, oath: 'attack', oathText: 'Нельзя нападать: захват и разрушение.',
      cards: ['copyist', 'magister'] },
    flame: { name: 'Пламя Предков', icon: '🔥', dir: 'war', truce: false,
      mods: { redBonus: 1 }, mods2: {}, prod2: { war: 2 }, mods3: { redBonus: 1 },
      text: '🟥 Набеги забирают +1🪙.', text2: '+2⚔️ — пока вы в этой вере.', text3: '🟥 Набеги забирают ещё +1🪙.',
      rite: { name: 'Боевой клич', cost: { gold: 2 }, fx: [['temp', 'war', 3]] }, oath: 'no_craft', oathText: 'Нельзя покупать 🟩 Ремёсла.',
      cards: ['wake', 'forge'] },
    blade: { name: 'Братство Клинка', icon: '🗡', dir: 'war',
      mods: { vasCheap: 2 }, mods2: { raidShield: 1 }, mods3: { banIncome: 1 },
      text: 'Вассалы вам на 2🪙 дешевле.', text2: 'Чужие 🟥 Набеги и 🟪 Твердыни забирают у вас на 1🪙 меньше.', text3: 'В начале хода +1🪙 за каждые 2 ваших знамени.',
      rite: { name: 'Клятва верности', cost: {}, fx: [['regDiscount', 3]] }, oath: 'no_renounce', oathText: 'Отречься от этой веры нельзя.',
      cards: ['orderbanner', 'ordershield'] },
    shade: { name: 'Тихая Тень', icon: '🌑', dir: 'int',
      mods: { buyToll: 1 }, mods2: { oppRegGold: 2 }, mods3: { tithe: 1 },
      text: 'Соперник купил что-то на рынке — вам +1🪙.', text2: 'Соперник нанял знамя — вам +2🪙.', text3: 'В начале хода возьмите 1🪙 у самого богатого соперника.',
      rite: { name: 'Шёпот', cost: {}, fx: [['levy', 1]] }, oath: 'hire_war', oathText: 'Нельзя нанимать вассалов и лордов Войны ⚔️.',
      cards: ['doublegame', 'intercept'] },
    // v10.31: четыре веры о грехах и бедах — вместо Ока Провидца (📜) и Собора Единого (🔗) и две новые (⚔️ ⚖️).
    // sinOk — грехи не мешают ритуалам и чудесам этой веры; cleanFaith — 🕯, пока на вас нет грехов; needs — без модуля веры нет в партии
    chalice: { name: 'Алая Чаша', icon: '🍷', dir: 'sci', sinOk: true,
      mods: { sinTakeGold: 2 }, mods2: { sinGold: 1 }, mods3: { summonAt: 5 },
      text: 'Взяли грех — +2🪙. Грехи не мешают ритуалам и чудесам Чаши.', text2: 'В начале хода +1🪙 за каждый ваш грех.', text3: 'Призыв — уже при 5 ваших грехах.',
      rite: { name: 'Искушение', cost: {}, fx: [['stealSin']] }, oath: 'no_penance', oathText: 'Нельзя каяться.',
      cards: ['tempter', 'redmass'] },
    order: { name: 'Белый Орден', icon: '🕊', dir: 'war', cleanFaith: 1,
      mods: {}, mods2: { oppSinGold: 2 }, mods3: { sinnerTax: 1 },
      text: 'Пока на вас нет грехов — +1🕯.', text2: 'Соперник взял грех — вам +2🪙.', text3: 'В начале хода каждый соперник с грехом платит вам 1🪙.',
      rite: { name: 'Святой гнев', cost: {}, fx: [['temp', 'war', 1], ['tempPerOppSin', 'war', 1]] }, oath: 'no_sin', oathText: 'Нельзя брать грехи.',
      cards: ['shriver', 'exposure'] },
    coven: { name: 'Чёрный Ковен', icon: '🦇', dir: 'int', needs: 'bad',
      mods: { darkSpy: 2 }, mods2: { darkWinGold: 2 }, mods3: { curseSure: 1 },
      text: 'Ваши проклятия и козни сильнее на 2🔗.', text2: 'Проклятие легло или козня удалась — +2🪙.', text3: 'Ваши проклятия ложатся без броска — откупиться нельзя.',
      rite: { name: 'Порча', cost: { gold: 1 }, fx: [['plantRow']] }, oath: 'no_purge', oathText: 'Нельзя снимать с себя проклятия.',
      cards: ['cauldron', 'voodoo'] },
    ward: { name: 'Обережники', icon: '🧿', dir: 'trade', needs: 'bad',
      mods: { darkGuard: 2 }, mods2: { freePurge: 1 }, mods3: { curseReflect: 1 },
      text: 'Проклятия и козни против вас слабее на 2🔗.', text2: 'Раз в ход снимите с себя проклятие — без действия и без золота.', text3: 'Проклятие, подброшенное вам, возвращается к тому, кто его подбросил.',
      rite: { name: 'Очищение', cost: {}, fx: [['purgeRow', 2]] }, oath: 'no_dark', oathText: 'Нельзя подбрасывать проклятия и играть козни.',
      cards: ['herbwife', 'doorcharm'] },
  };
  // ---------- ритуалы (v10.16): по 2 у каждой веры; 5 условий в любом порядке → постоянное чудо ----------
  // k — вид условия: trash — жертва, have — сбор, deed — подвиг, abst — воздержание, alms — милостыня; t — текст на карте
  // жертва и милостыня — действие игрока на карте ритуала; сбор — «у вас есть» в ваш ход; подвиг — после начала ритуала;
  // воздержание — ваши ходы подряд без этого. needs — модули, без которых ритуала нет в партии. miracle.mods — свойства чуда
  const RITUALS = {
    grain_a: { faith: 'grain', name: 'Великая жатва', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'land', n: 3, t: 'У вас 3 🟦 Земли.' },
      { k: 'deed', what: 'rite', n: 3, t: 'Проведите обряд «Первый сноп» 3 раза.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Святая земля', text: 'Каждая ваша 🟦 Земля даёт ещё 🕯.', mods: { landFaith: 1 } } },
    grain_b: { faith: 'grain', name: 'Хлебный дар', steps: [
      { k: 'trash', what: 'estate', not: 'land', t: 'Уберите из игры одно своё владение — любое, кроме 🟦 Земли.' },
      { k: 'have', what: 'gold', n: 15, t: 'В казне 15🪙.' },
      { k: 'deed', what: 'buyLand', n: 2, t: 'Купите 2 🟦 Земли.' },
      { k: 'abst', what: 'hire', n: 3, t: '3 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'land', t: 'Отдайте самому бедному сопернику одну свою 🟦 Землю.' }],
      miracle: { name: 'Щедрая нива', text: 'Сработала ваша 🟦 Земля — она срабатывает ещё раз.', mods: { landDouble: 1 } } },
    harvest_a: { faith: 'harvest', name: 'Осенняя ярмарка', steps: [
      { k: 'trash', what: 'estate', only: 'land', t: 'Уберите из игры одну свою 🟦 Землю.' },
      { k: 'have', what: 'craft', n: 3, t: 'У вас 3 🟩 Ремесла.' },
      { k: 'deed', what: 'buy', n: 4, t: 'Купите на рынке 4 карты — владения или двора.' },
      { k: 'abst', what: 'hire', n: 3, t: '3 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'craft', t: 'Отдайте самому бедному сопернику одно своё 🟩 Ремесло.' }],
      miracle: { name: 'Вечная ярмарка', text: 'Раз в ход покупка на рынке не тратит действие.', mods: { fairAny: 1 } } },
    harvest_b: { faith: 'harvest', name: 'Пир на весь мир', steps: [
      { k: 'trash', what: 'court', min: 3, t: 'Уберите из игры карту двора ценой от 3🪙 из руки.' },
      { k: 'have', what: 'craft', n: 3, t: 'У вас 3 🟩 Ремесла.' },
      { k: 'deed', what: 'rite', n: 2, t: 'Проведите обряд «Пир» 2 раза.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'each', n: 3, t: 'Отдайте каждому сопернику по 3🪙.' }],
      miracle: { name: 'Рог изобилия', text: 'Сработало ваше 🟩 Ремесло — оно срабатывает ещё раз.', mods: { craftDouble: 1 } } },
    star_a: { faith: 'star', name: 'Великий диспут', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'hand', n: 6, t: 'У вас в руке 6 карт.' },
      { k: 'deed', what: 'playTurn', n: 5, t: 'Сыграйте за один ход 5 карт.' },
      { k: 'abst', what: 'hire', n: 3, t: '3 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'card', t: 'Отдайте самому бедному сопернику карту из руки — ему в сброс.' }],
      miracle: { name: 'Созвездие', text: 'Все ваши карты двора играются с двойной свитой.', mods: { allyBig: 1 } } },
    star_b: { faith: 'star', name: 'Звёздная ночь', steps: [
      { k: 'trash', what: 'court', min: 3, t: 'Уберите из игры карту двора ценой от 3🪙 из руки.' },
      { k: 'have', what: 'sci', n: 5, t: 'У вас 📜5.' },
      { k: 'deed', what: 'rite', n: 2, t: 'Проведите обряд «Диспут» 2 раза.' },
      { k: 'abst', what: 'retire', n: 3, t: '3 своих хода подряд не делайте Отставку.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Звёздная память', text: 'Несыгранные карты остаются в руке, а в конце хода вы берёте столько новых, сколько обычно.', mods: { keepHand: 1 } } },
    flame_a: { faith: 'flame', name: 'Испытание огнём', needs: 'sieges', steps: [
      { k: 'trash', what: 'estate', only: 'craft', t: 'Уберите из игры одно своё 🟩 Ремесло.' },
      { k: 'have', what: 'war', n: 6, t: 'У вас ⚔️6.' },
      { k: 'deed', what: 'siegeWin', n: 1, t: 'Выиграйте нападение.' },
      { k: 'abst', what: 'rite', n: 2, t: '2 своих хода подряд не проводите обряд.' },
      { k: 'alms', what: 'poor', n: 4, t: 'Отдайте 4🪙 самому бедному сопернику.' }],
      miracle: { name: 'Неугасимое пламя', text: 'Когда вы нападаете, шпионите или защищаетесь, бросайте два кубика и берите лучший.', mods: { fightBest: 1 } } },
    flame_b: { faith: 'flame', name: 'Великий набег', steps: [
      { k: 'trash', what: 'vassal', t: 'Отпустите одного своего вассала — его замешают в колоду вассалов.' },
      { k: 'have', what: 'raid', n: 3, t: 'У вас 3 🟥 Набега.' },
      { k: 'deed', what: 'rite', n: 3, t: 'Проведите обряд «Боевой клич» 3 раза.' },
      { k: 'abst', what: 'buyEstate', n: 3, t: '3 своих хода подряд не покупайте владений.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Двойная добыча', text: 'Сработал ваш 🟥 Набег — он срабатывает ещё раз.', mods: { raidDouble: 1 } } },
    blade_a: { faith: 'blade', name: 'Посвящение', needs: 'lords', steps: [
      { k: 'trash', what: 'estate', t: 'Уберите из игры одно своё владение.' },
      { k: 'have', what: 'war', n: 5, t: 'У вас ⚔️5.' },
      { k: 'deed', what: 'hireLord', n: 1, t: 'Наймите лорда.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Верность до гроба', text: 'Содержание каждого вашего лорда и великого лорда — 1🪙.', mods: { upkeepOne: 1 } } },
    blade_b: { faith: 'blade', name: 'Святое знамя', steps: [
      { k: 'trash', what: 'vassal', t: 'Отпустите одного своего вассала — его замешают в колоду вассалов.' },
      { k: 'have', what: 'banners', n: 7, t: 'У вас 7 знамён.' },
      { k: 'deed', what: 'hire', n: 3, t: 'Наймите 3 знамени.' },
      { k: 'abst', what: 'retire', n: 3, t: '3 своих хода подряд не делайте Отставку.' },
      { k: 'alms', what: 'poor', n: 10, t: 'Отдайте 10🪙 самому бедному сопернику.' }],
      miracle: { name: 'Небесный стяг', text: 'Для победы вам нужно на одно знамя меньше — того уровня, которого не хватает.', mods: { goalMinus: 1 } } },
    shade_a: { faith: 'shade', name: 'Ночной совет', needs: 'spy', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'int', n: 3, t: 'У вас 🔗3.' },
      { k: 'deed', what: 'spyWin', n: 1, t: 'Удачно пошпионьте.' },
      { k: 'abst', what: 'hire', n: 3, t: '3 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Чужими руками', text: 'В начале хода возьмите в руку любую карту из сброса любого соперника. В конце хода она вернётся в его сброс.', mods: { borrow: 1 } } },
    shade_b: { faith: 'shade', name: 'Обет молчания', steps: [
      { k: 'trash', what: 'estate', t: 'Уберите из игры одно своё владение.' },
      { k: 'have', what: 'banDir', dir: 'int', n: 3, t: 'У вас 3 знамени 🔗.' },
      { k: 'deed', what: 'rite', n: 4, t: 'Проведите обряд «Шёпот» 4 раза.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'poor', n: 6, t: 'Отдайте 6🪙 самому бедному сопернику.' }],
      miracle: { name: 'Нашёптанная судьба', text: 'Раз в ход решите за одного соперника, сколько кубиков он бросит в свой следующий ход: один или два.', mods: { dictateDice: 1 } } },
    // v10.31: ритуалы новых вер — у веры можно пройти один из двух (оба — с Аббатисой Гертрудой)
    chalice_a: { faith: 'chalice', name: 'Семь печатей', steps: [
      { k: 'trash', what: 'court', min: 3, t: 'Уберите из игры карту двора ценой от 3🪙 из руки.' },
      { k: 'have', what: 'sins', n: 3, t: 'На вас 3 греха.' },
      { k: 'deed', what: 'sin', n: 2, t: 'Возьмите 2 греха.' },
      { k: 'abst', what: 'hire', n: 3, t: '3 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Владыка пороков', text: 'Наказания ваших грехов вас не трогают.', mods: { sinFree: 1 } } },
    chalice_b: { faith: 'chalice', name: 'Пир без конца', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'gold', n: 15, t: 'В казне 15🪙.' },
      { k: 'deed', what: 'playTurn', n: 4, t: 'Сыграйте за один ход 4 карты.' },
      { k: 'abst', what: 'rite', n: 2, t: '2 своих хода подряд не проводите обряд.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Сладкий яд', text: 'Соперник взял грех — вам +3🪙.', mods: { oppSinGold: 3 } } },
    order_a: { faith: 'order', name: 'Крестовый поход', steps: [
      { k: 'trash', what: 'discard', n: 3, t: 'Уберите из игры 3 карты из своего сброса.' },
      { k: 'have', what: 'banDir', dir: 'war', n: 2, t: 'У вас 2 знамени ⚔️.' },
      { k: 'deed', what: 'rite', n: 3, t: 'Проведите обряд «Святой гнев» 3 раза.' },
      { k: 'abst', what: 'market', n: 2, t: '2 своих хода подряд ничего не покупайте на рынке.' },
      { k: 'alms', what: 'each', n: 3, t: 'Отдайте каждому сопернику по 3🪙.' }],
      miracle: { name: 'Святое воинство', text: '+2⚔️ до конца игры.', mods: {}, prod: { war: 2 } } },
    order_b: { faith: 'order', name: 'Великое очищение', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'faith', n: 5, t: 'У вас 🕯5.' },
      { k: 'deed', what: 'hire', n: 2, t: 'Наймите 2 знамени.' },
      { k: 'abst', what: 'attack', n: 2, t: '2 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Чистые руки', text: 'Знамёна вам на 1🪙 дешевле.', mods: { regCheap: 1 } } },
    coven_a: { faith: 'coven', name: 'Шабаш', needs: 'bad', steps: [
      { k: 'trash', what: 'estate', t: 'Уберите из игры одно своё владение.' },
      { k: 'have', what: 'cursesOut', n: 2, t: 'У соперников 2 ваших проклятия.' },
      { k: 'deed', what: 'plant', n: 2, t: 'Подбросьте 2 проклятия.' },
      { k: 'abst', what: 'rite', n: 2, t: '2 своих хода подряд не проводите обряд.' },
      { k: 'alms', what: 'poor', n: 4, t: 'Отдайте 4🪙 самому бедному сопернику.' }],
      miracle: { name: 'Чёрная луна', text: 'В начале хода +1🪙 за каждое ваше проклятие у соперников.', mods: { curseIncome: 1 } } },
    coven_b: { faith: 'coven', name: 'Кровавая луна', needs: 'bad', steps: [
      { k: 'trash', what: 'discard', n: 3, t: 'Уберите из игры 3 карты из своего сброса.' },
      { k: 'have', what: 'int', n: 5, t: 'У вас 🔗5.' },
      { k: 'deed', what: 'spyWin', n: 2, t: 'Удачно пошпионьте 2 раза — проклятия и козни в счёт.' },
      { k: 'abst', what: 'hire', n: 2, t: '2 своих хода подряд не нанимайте знамён.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Вечные козни', text: 'Ваши козни после розыгрыша идут в ваш сброс.', mods: { schemeKeep: 1 } } },
    ward_a: { faith: 'ward', name: 'Чистый дом', needs: 'bad', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'craft', n: 3, t: 'У вас 3 🟩 Ремесла.' },
      { k: 'deed', what: 'rite', n: 2, t: 'Проведите обряд «Очищение» 2 раза.' },
      { k: 'abst', what: 'cursed', n: 3, t: '3 своих хода подряд на вас нет проклятий.' },
      { k: 'alms', what: 'poor', n: 3, t: 'Отдайте 3🪙 самому бедному сопернику.' }],
      miracle: { name: 'Святой порог', text: 'Проклятия и козни против вас не проходят.', mods: { darkImmune: 1 } } },
    ward_b: { faith: 'ward', name: 'Круг соли', needs: 'bad', steps: [
      { k: 'trash', what: 'court', min: 3, t: 'Уберите из игры карту двора ценой от 3🪙 из руки.' },
      { k: 'have', what: 'land', n: 3, t: 'У вас 3 🟦 Земли.' },
      { k: 'deed', what: 'defend', n: 2, t: 'Отбейтесь 2 раза — от нападения, шпиона, проклятия или козни.' },
      { k: 'abst', what: 'attack', n: 2, t: '2 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'each', n: 2, t: 'Отдайте каждому сопернику по 2🪙.' }],
      miracle: { name: 'Отражение', text: 'Отбились от нападения, шпиона, проклятия или козни — +3🪙.', mods: { defendGold: 3 } } },
  };
  const STEP_NAME = { trash: 'Жертва', have: 'Сбор', deed: 'Подвиг', abst: 'Воздержание', alms: 'Милостыня' };
  // обряд — текстом: «Сбросьте карту из руки → +1🪙 за каждую вашу Землю»
  function riteCostText(c) {
    if (!c) return '';
    if (c.gold) return `Заплатите ${c.gold}🪙`;
    if (c.trash) return `Сбросьте ${c.trash === 1 ? 'карту' : c.trash + ' карты'} из руки`; // v10.30: в свой сброс, а не из игры
    if (c.give) return `Отдайте ${c.give}🪙 самому бедному сопернику`;
    return 'Бесплатно';
  }


  // ---------- Тексты эффектов ----------
  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  const cards = (n) => `${n} ${plural(n, 'карту', 'карты', 'карт')}`;
  const banners = (n) => `${n} ${plural(n, 'знамя', 'знамени', 'знамён')}`;

  function fxLine(op) {
    const [k, a, b, c] = op;
    switch (k) {
      case 'gold': return `+${a}🪙`;
      case 'draw': return `возьмите ${cards(a)}`;
      case 'temp': return `+${b}${SYM[a]} до конца хода`;
      case 'stageGold': return `+${a}🪙 за каждую ступень вашей веры (I–III)`;
      case 'perPlayed': return `+${b}🪙 за каждую «${(COURT[a] || {}).name || a}», сыгранную в этот ход`;
      case 'goldPerCraft': return `+${a}🪙 за каждое ваше 🟩 Ремесло`;
      case 'goldPerRaid': return `+${a}🪙 за каждый ваш 🟥 Набег`;
      case 'goldPerSym': return `+${b}🪙 за каждый ваш значок ${SYM[a]}`;
      case 'goldPerLand': return `+${a}🪙 за каждую вашу 🟦 Землю`;
      case 'goldPerProv': return `+${a}🪙 за каждую провинцию, где у вас есть владение`;
      case 'goldIfFaith': return `ещё +${a}🪙, если у вас есть вера`;
      case 'buys': return `+${a} действие в этот ход`;
      case 'discount': return `следующая покупка на рынке в этот ход дешевле на ${a}🪙`;
      case 'fairCourt': return `Ярмарка: в этот ход купите карту двора, не тратя действие (купленная — в сброс)`;
      case 'regDiscount': return `следующее знамя в этот ход дешевле на ${a}🪙`;
      case 'reroll': return `до броска: в этот ход можно перебросить кубики`;
      case 'forage': return `возьмите ${b}🪙 у самого богатого из соперников, у кого ${SYM[a]} меньше, чем у вас`;
      case 'siege': return `Захват (+${a}⚔️): победа — возьмите любое его владение до ${RULES.siegeLoot}🪙 (оно в руинах)`;
      case 'raze': return `Разрушение (+${a}⚔️): победа — его владение на ваш выбор${b >= 99 ? '' : ` до ${b}🪙`} ${c === 'wall' ? 'и одна стена разрушаются' : 'разрушается'}${c === 'nowalls' ? '; стены цели не в счёт' : ''}`;
      case 'spy':
        if (b === 'steal') return `Шпионаж (+${a}🔗): удача — украдите ${c}🪙`;
        if (b === 'sabotage') return `Шпионаж (+${a}🔗): удача — сорвите его замысел или прогоните придворного`;
        if (b === 'estate') return `Шпионаж (+${a}🔗): удача — его владение на ваш выбор до ${c}🪙 — ваше`;
        if (b === 'grab') return `Шпионаж (+${a}🔗): удача — заберите карту из его сброса себе в сброс`;
        if (b === 'burn') return `Шпионаж (+${a}🔗): удача — сожгите ${c} ${plural(c, 'карту', 'карты', 'карт')} из его сброса`;
        if (b === 'poach') return `Шпионаж (+${a}🔗): удача — его вассал на ваш выбор — ваш; ${RULES.poachHalf ? 'половину цены с карты — в банк' : 'заплатите ему цену с карты'}`;
        if (b === 'lock') return `Шпионаж (+${a}🔗): удача — в свой следующий ход он не нанимает знамён`;
        if (b === 'tax') return `Шпионаж (+${a}🔗): удача — он отдаёт в банк ${c}🪙 за каждое своё знамя`;
        if (b === 'distract') return `Шпионаж (+${a}🔗): удача — его лорд на ваш выбор не действует до конца его следующего хода`;
        if (b === 'riot') return `Шпионаж (+${a}🔗): удача — в его следующий ход содержание его великих лордов на ${c}🪙 дороже`;
        if (b === 'arson') return `Шпионаж (+${a}🔗): удача — соперник теряет ${c}🪙`;
        if (b === 'denounce') return `Шпионаж (+${a}🔗): удача — соперник сбрасывает ${c} ${plural(c, 'случайную карту', 'случайные карты', 'случайных карт')} из руки`;
        if (b === 'slander') return `Шпионаж (+${a}🔗): удача — в свой следующий ход он не покупает карты двора`;
        if (b === 'feast') return `Шпионаж (+${a}🔗): удача — он сбрасывает случайную карту из руки и теряет ${c}🪙`;
        return 'Шпионаж';
      case 'trash': return `уберите из игры до ${a} ${plural(a, 'карты', 'карт', 'карт')} из руки`;
      case 'trashGold': return `уберите из игры до ${a} ${plural(a, 'карты', 'карт', 'карт')} из руки, +${b}🪙 за каждую`;
      case 'board': return `возьмите ${a}🪙 у самого богатого соперника, если ваша ⚔️ не меньше его (иначе 1🪙)`;
      case 'ambush': return `засада: +${a}🪙`;
      case 'fire': return `ваши ${a === 'craft' ? '🟩 Ремёсла' : a === 'land' ? '🟦 Земли' : a} приносят доход прямо сейчас`;
      case 'echo': return 'повторите эффект последней карты двора, сыгранной вами в этот ход';
      case 'snatch': return 'возьмите карту из сброса соперника себе в руку';
      case 'goldPerBanner': return `+${a}🪙 за каждое ваше знамя`;
      case 'shield': return 'до вашего следующего хода чужие 🟥 Набеги и 🟪 Твердыни у вас ничего не забирают';
      case 'fetchOne': return 'возьмите карту из своего сброса в руку — не сыгранную в этот ход';
      case 'levy': return `возьмите ${a}🪙 у самого богатого соперника`;
      // v10.22: фамильные карты Домов
      case 'goldPerEstate': return `+${a}🪙 за каждое ваше владение`;
      case 'swapEstate': return 'обменяйте своё владение на владение из ряда рынка; новое дороже — доплатите разницу';
      case 'drawPerSym': return `возьмите по карте за каждые ${b} ваших ${SYM[a]}`;
      case 'ownRoll': return 'бросьте кубики ещё раз — этот бросок только для вас: срабатывают ваши владения, у соперников — ничего';
      case 'goldPerCapture': return `+${a}🪙 за каждое владение, захваченное вами за партию (пока ни одного — +${b}🪙)`;
      case 'raidNow': return a ? `каждый ваш 🟥 Набег прямо сейчас забирает у каждого соперника ${a}🪙` : 'ваши 🟥 Набеги срабатывают прямо сейчас — у каждого соперника';
      case 'landUp': return `одна ваша 🟦 Земля до конца партии приносит на ${a}🪙 больше`;
      case 'sleep': return `до броска: в этот ход не бросайте кубики — вместо этого +${a}🪙 за каждую вашу 🟦 Землю`;
      case 'goldPerPlay': return `+${a}🪙 за каждую карту, сыгранную вами в этот ход (и эту тоже)`;
      case 'swapHand': return 'ваша карта из руки — на случайную из руки соперника';
      case 'drawPerStage': return `возьмите ${cards(a)}; есть вера — ещё по карте за каждую её ступень`;
      case 'truce': return `🧱 Стены +${a || 10} до вашего следующего хода`;
      case 'unseat': return 'опала: отправьте одного придворного соперника в его сброс';
      // v10.31: новые веры
      case 'goldIfSin': return `на вас есть грех — ещё +${a}🪙`;
      case 'goldPerSinAll': return `+${a}🪙 за каждый грех за столом — у всех игроков`;
      case 'drawIfClean': return `на вас нет грехов — возьмите ${cards(a)}`;
      case 'exposeSin': return `соперник с грехом выбирает: отдать вам ${a}🪙 или замешать один свой грех в колоду двора`;
      case 'purgeFree': return 'снимите с себя одно проклятие — бесплатно';
      case 'darkShield': return 'до вашего следующего хода проклятия и козни против вас не проходят';
      case 'stealSin': return 'заберите себе один грех соперника — он выбирает какой; «Сейчас» не срабатывает';
      case 'tempPerOppSin': return `ещё +${b}${SYM[a]} за каждый грех у соперников`;
      case 'plantRow': return 'подбросьте сопернику проклятие из ряда владений — без действия, бросок как обычно';
      case 'purgeRow': return `уберите из игры проклятие из ряда владений — +${a}🪙`;
      default: return k;
    }
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function fxText(fx) { return fx.map((op, i) => i === 0 ? cap(fxLine(op)) : fxLine(op)).join('; '); }

  // v10.22: что владение даёт сверх золота — словами (Аптекарский огород, Скрипторий, Колокольня, Сад и др.)
  function perkText(d) {
    const x = [];
    if (d.perStage) x.push(`+${d.perStage}🪙 за каждую ступень вашей веры`);
    if (d.spy) x.push(`шпионаж без карты (+${d.spy[0]}🔗): удача — украдите ${d.spy[2]}🪙`);
    if (d.draw) x.push(`возьмите ${cards(d.draw)}`);
    if (d.temp) for (const k in d.temp) x.push(`+${d.temp[k]}${SYM[k]} до конца хода`);
    if (d.fairCourt) x.push('в этот ход карта двора без траты действия');
    if (d.courtDisc) x.push(`следующая карта двора в этот ход на ${d.courtDisc}🪙 дешевле`);
    if (d.faithTwice) x.push('есть вера — срабатывает ещё раз');
    return x;
  }
  function estateText(d) {
    let s;
    if (d.t === 'wall') return `🧱 Стены +${d.walls}. Захватить нельзя`;
    if (d.t === 'raid') s = `Заберите ${d.inc}🪙 у того, чей ход`;
    else if (d.t === 'hold') s = `Заберите ${d.inc}🪙 у самого богатого соперника`;
    else if (d.per === 'land') s = `+${d.perN}🪙 за каждую вашу 🟦 Землю`;
    else if (d.per === 'raid') s = `+${d.perN}🪙 за каждый ваш 🟥 Набег`;
    else if (d.perProv) s = `+${d.perN}🪙 за каждое ваше владение ${PROV[d.perProv].gen}`;
    else if (d.per === 'provS') s = `+${d.perN}🪙 за каждое ваше владение Юга`;
    else if (d.per === 'prov') s = `+${d.perN}🪙 за каждую провинцию, где у вас есть владение`;
    else if (d.per === 'hand') s = `+${d.perN}🪙 за каждую карту в вашей руке`;
    else if (d.per && d.perDiv) s = `+${d.perN}🪙 за каждые ${d.perDiv} ваших ${SYM[d.per]}`;
    else if (d.per) s = `+${d.perN}🪙 за каждый ваш значок ${SYM[d.per]}`;
    else s = d.inc || !perkText(d).length ? `+${d.inc}🪙` : '';
    { const x = perkText(d); if (x.length) s = [s, ...x].filter(Boolean).join('; '); s = s.charAt(0).toUpperCase() + s.slice(1); }
    if (d.pair) s += `; пара ${PROV[d.p].gen} — ещё +${d.pair}🪙`;
    if (d.walls) s += `; 🧱 стены +${d.walls}`;
    if (d.ptext) s += `. Постоянно: ${d.ptext}`;
    return s;
  }
  // v10.22: несмежные числа — через «и» («1 и 4»), смежные — диапазоном («2–3»)
  const numText = (n) => !n.length ? '—' : n.length === 1 ? `${n[0]}` : n.every((v, i) => !i || v === n[i - 1] + 1) ? `${n[0]}–${n[n.length - 1]}` : n.join(' и ');

  function reqText(req) {
    const parts = [];
    for (const s of SYMS) if (req && req[s]) parts.push(SYM[s].repeat(req[s]));
    if (req && req.unions) parts.push(`${req.unions} союза`);
    return parts.join(' ');
  }

  // ---------- модули: части правил, которые можно выключить ----------
  const MODULES = {
    lords: { hidden: true, name: 'Лорды', short: 'Лорды', icon: '👑', desc: 'Ряд из 3 лордов и Наследник Дома: сильные свойства, +1 место при дворе. Для победы — ещё 4 лорда.' },
    great: { hidden: true, name: 'Великие лорды', short: 'Великие', icon: '🧭', desc: 'Ряд из 3 великих лордов: власть над столом, но содержание каждый ход. Для победы — ещё 2.' },
    faith: { name: 'Вера', short: 'Вера', icon: '🕯', desc: '10 вер, в партии — 4: по одной каждого направления (веры бед — только с «Бедами»). Принимают бесплатно, когда хватает значков. У каждой — три ступени блага, обряд, обет и две карты веры для того, кто примет её первым.' },
    plots: { member: 'court', hidden: true, name: 'Замыслы', short: 'Двор', icon: '🪑', ownIcon: '⏳', desc: 'Карты с ⏳ и 🎲 можно отложить ради усиленного эффекта; у 🎲 — два числа.' },
    seats: { member: 'court', hidden: true, name: 'Придворные', short: 'Двор', icon: '🪑', ownIcon: '🪑', desc: 'Карту можно не сыграть, а посадить ко двору ради постоянного свойства. Мест: 2 + 1 за каждого лорда.' },
    unions: { hidden: true, name: 'Союзы провинций', short: 'Союзы', icon: '🏔', desc: 'Каждые 3 владения провинции — союз: 2 значка и золото сразу.' },
    balance: { hidden: true, name: 'Зависть и поддержка', short: 'Баланс', icon: '🫱', desc: 'Лидер по знамёнам платит, отстающие получают золото.' },
    // v10.25 (решение владельца): «Вражда» разделена на четыре модуля — Осады, Шпионаж, Беды, Твердыни
    sieges: { name: 'Осады', short: 'Осады', icon: '⚔️', desc: 'Нападения на владения: захват и разрушение. Защита — 🧱 Стены.' },
    spy: { name: 'Шпионаж', short: 'Шпионаж', icon: '🗝', desc: 'Кража, вымогательство, переманивание вассалов, запрет найма. Бросок «🔗 против стражи», откуп.' },
    bad: { name: 'Беды', short: 'Беды', icon: '⬛', desc: 'Проклятия на рынке владений и козни: подбросить сопернику — бросок «🔗 против стражи». Тёмные знамёна.' },
    holds: { name: 'Твердыни', short: 'Твердыни', icon: '🟪', desc: 'Ряд 🟪 твердынь: на вашем броске каждая забирает золото у самого богатого соперника.' },
    // объединённые модули: включаются целиком, внутри — правила двух прежних
    court: { group: ['plots', 'seats'], name: 'Двор', short: 'Двор', icon: '🪑', desc: 'Карту двора можно не сыграть: отложить замыслом (⏳ и 🎲) ради сильного эффекта или посадить ко двору ради постоянного свойства.' },
  };
  const MODULE_KEYS = Object.keys(MODULES).filter(k => !MODULES[k].group); // внутренние ключи правил
  // модули на выбор: лорды теперь в основе, «Баланс» убран (его заменил догоняющий наём)
  const MODULE_PICK = ['faith', 'sieges', 'spy', 'bad', 'holds', 'court']; // модули на выбор (Союзы убраны; великие лорды — это длина партии)
  // длина партии: короткая — только вассалы, средняя — + лорды, длинная — + великие лорды
  const LENGTHS = {
    short: { name: 'Короткая', mods: [], desc: 'Только вассалы, каждый — 1🪙 содержания в ход. Цель — 6 вассалов, около 10 кругов.' },
    medium: { name: 'Средняя', mods: ['lords'], desc: 'Вассалы и лорды. Цель — 6 вассалов и 4 лорда, около 15 кругов. Содержание в ход: вассал 1🪙, лорд 2🪙.' },
    long: { name: 'Длинная', mods: ['lords', 'great'], desc: 'Ещё и великие лорды: цель — 6 вассалов, 4 лорда и 2 великих, около 28 кругов. Великий — 4🪙 содержания в ход.' },
  };
  const modMembers = (k) => (MODULES[k] && MODULES[k].group) || [k];
  const PRESETS = {
    intro: { name: 'Знакомство', desc: 'Первая партия: владения, карты двора и вассалы, цель — 6 вассалов. Вдвоём берите Оленей и Львов — это равная пара.', modules: [] },
    basic: { name: 'Базовая', desc: 'Владения, карты двора, вассалы и лорды. Цель — 6 вассалов и 4 лорда.', modules: ['lords'] },
    full: { name: 'Полная', desc: 'Все правила. Цель — 6 вассалов, 4 лорда и 2 великих лорда.', modules: MODULE_KEYS.filter(k => k !== 'balance' && k !== 'unions') },
  };
  // что без модуля теряет смысл: такие Дома недоступны, такие карты убираются из колод
  const NEEDS = {
    house: { wolf: 'sieges', rose: 'spy', moon: 'plots', eagle: 'unions', sun: 'faith' },
    court: { siegeband: 'sieges', wolfpack: 'sieges', sappers: 'sieges', pickpocket: 'spy', saboteur: 'spy', blackmailer: 'spy', briber: 'spy',
      ballista: 'sieges', ram: 'sieges', catapult: 'sieges', siegetower: 'sieges', trebuchet: 'sieges', interceptor: 'spy', torchman: 'spy', courtesan: 'spy', agitator: 'spy', recruiter: 'spy',
      pr_grain: 'faith', pr_bounty: 'faith', pr_star: 'faith', pr_seer: 'faith', pr_flame: 'faith', pr_blade: 'faith', pr_shade: 'faith', pr_circle: 'faith', pr_cathedral: 'faith', pr_ash: 'faith', pr_harvest: 'faith', pr_mercy: 'faith',
      keeper: 'seats', fairwarden: 'seats', taxfarmer: 'seats', tutor: 'seats', physician: 'seats', dreamer: 'seats', captain: 'seats', huntsman: 'seats', bannerman: 'seats', favorite: 'seats', gossip: 'seats',
      seneschal: 'seats', chaplain: 'seats', tollman: 'seats', bookman: 'seats', clockmaker: 'seats', armsmaster: 'seats', centurion: 'seats', ladyinwaiting: 'seats', confidante: 'seats', boatswain: 'seats', fence: 'seats', seeress: 'seats', sorceress: 'seats', meadmaker: 'seats', forester: 'seats', steward: 'seats', chamberlain: 'seats', envoyfam: 'seats', inspector: 'seats', harvestpriestess: 'seats', bellringer: 'seats' },
    ban: {},
    // 🟪 Твердыни — свой модуль (v10.25); 🧱 Каменная стена — при Осадах, Шпионаже или Бедах; проклятия — Беды
    estate: { wall: 'sieges|spy|bad', cliffkeep: 'sieges', secretoffice: 'spy', plaguehouse: 'bad', banditpost: 'bad', falsetax: 'bad', blight: 'bad', ashes: 'bad&sieges', evileye: 'bad', cursedrelic: 'bad&faith', schemer: 'bad', mint: 'holds', citadel: 'holds', customs: 'holds', granary: 'holds', merchants: 'holds', fortress: 'holds', chancery: 'holds', thieves: 'holds', robberkeep: 'holds', embassy: 'holds' },
  };
  for (const id in BAN) if (BAN[id].needs) NEEDS.ban[id] = BAN[id].needs;
  NEEDS.ritual = {}; for (const id in RITUALS) if (RITUALS[id].needs) NEEDS.ritual[id] = 'faith&' + RITUALS[id].needs; // ритуал без своего модуля в партию не выходит
  NEEDS.faith = {}; for (const f in FAITHS) if (FAITHS[f].needs) NEEDS.faith[f] = FAITHS[f].needs; // v10.31: веры бед — только с модулем «Беды»
  for (const id in COURT) if (COURT[id].faith) NEEDS.court[id] = FAITHS[COURT[id].faith] && FAITHS[COURT[id].faith].needs ? 'faith&' + FAITHS[COURT[id].faith].needs : 'faith';
  Object.assign(NEEDS.court, { sin_pride: 'faith', sin_greed: 'faith', sin_wrath: 'faith', sin_envy: 'faith', sin_gluttony: 'faith', sin_sloth: 'faith', sin_lust: 'faith', penance: 'faith', arson: 'bad', denounce: 'bad', slander: 'bad', poisonfeast: 'bad', courtesan: 'spy', agitator: 'spy', torchman: 'spy', trebuchet: 'sieges', dreamer: 'seats', astrologer: 'seats', chronicler: 'seats',
    chamberlain: 'seats', revels: 'seats', augur: 'seats', gatekeeper: 'seats', huntsman: 'seats', cupbearer: 'seats', confessor: 'seats', gossip: 'seats' });
  // убранные карты — убрать и из списка зависимостей
  { const SRC = { court: COURT, estate: ESTATES, ban: BAN, house: HOUSES }; for (const k in SRC) for (const id in NEEDS[k] || {}) if (!SRC[k][id]) delete NEEDS[k][id]; }
  // имя знамени для журнала и подсказок: «Томас Хейл, смотритель дорог»
  const regName = (def) => (def.title ? `${def.name}, ${def.title}` : def.name);
  const tierOf = (id) => (BAN[id] ? BAN[id].tier : null);
  const heirOf = (h) => HOUSES[h] && HOUSES[h].heir;

  return { MODULES, MODULE_KEYS, MODULE_PICK, LENGTHS, modMembers, PRESETS, NEEDS, regName, tierOf, heirOf, SYMS, SYM, SYM_NAME, DIRS, TIERS, RULES, PROV, ETYPE, ESTATES, ROLES, COURT, HOUSES, BAN, FAITHS, RITUALS, STEP_NAME, riteCostText, fxText, fxLine, estateText, perkText, numText, reqText, plural, cards, banners };
})();
if (typeof module !== 'undefined') module.exports = DATA;
