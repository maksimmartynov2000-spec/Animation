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
  // 11.2: «барон» → «барон», «герцог» → «герцог» (ключи l и g прежние); w — странники (модуль «Странники»)
  const TIERS = { v: { name: 'Вассал', many: 'вассалов' }, l: { name: 'Барон', many: 'баронов' }, g: { name: 'Герцог', many: 'герцогов' }, w: { name: 'Странник', many: 'странников' } };

  const RULES = {
    // ---- 11.0, очередь 1 (решения владельца, src/V11.md) ----
    roleAlly: true,       // свита по ролям: одна на роль (RULES11.ROLE_ALLY), усиленная — дважды; своих свит у карт нет
    gainTo: 'deck',       // купленные и полученные карты двора — замешиваются в колоду
    retireTo: 'discard',  // Отставка: раз в ход, без действия — сбросить одну, взять две
    retireDraw: 2,
    badOnce: true,        // карты беды одноразовые: сработала, ушла в Отставку или не легла — уходит из игры
    siegeRuin: true,      // осада: владение соперника в руинах (без захвата и разрушения), нападающему — siegeGold🪙 из кошелька соперника
    siegeGold: 2,
    off11: ['seats', 'holds'], // модули «Придворные» и «Твердыни» убраны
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
    vRow: 4, lRow: 3, gRow: 3,          // открытые ряды вассалов, баронов, герцогов
    wRow: 3, wandMax: 2,                // 11.2: ряд странников из 3; у игрока не больше 2 странников
    needV: 6, needL: 4, needG: 2,       // цель: 6 вассалов + 4 барона + 2 герцога (без модуля его часть выпадает)
    discCap: { v: 0, l: 0, g: 0 },      // 11.2: скидки за значки направления нет — цены знамён пересчитаны
    supportGap: 2,
    supportGold: 1,
    maxRounds: 70,
    rowRefresh: true,     // ряд (владения, двор, твердыни, знамёна), из которого за круг ничего не взяли, обновляется: крайняя карта замешивается в колоду (с 10.24; было — под низ)
    extraAction: 10, extraActionNeeds: 'great', // с «Герцогами»: раз в ход второе действие за 10🪙
    holdRow: 3,           // твердыни: открытый ряд из 3; купили — открывается следующая из колоды твердынь (копий каждой — по числу игроков); у игрока каждый вид — один
    landNeighbor: false,  // 🟦 Земли — в ход любого игрока
    raidNeighbor: false,  // 🟥 Набеги — в ход любого другого игрока
    courtSeats: 2,        // модуль «Придворные»: 2 места + 1 за каждого барона
    poachHalf: true,      // Вербовщик: переманенный вассал стоит половину напечатанной цены, золото — в банк
    spyCastle: 0.5,       // от шпиона замок защищает вполовину: в счёт идут 🧱4 из родовых 🧱8 (купленные стены — целиком)
    baseWalls: 8, baseGuard: 0,         // родовой замок: защита от осад и от шпионов (v7: 6 — стены больше не продаются всегда, они в колоде владений)
    interestStep: 10,     // проценты (Монетный двор, Ключник): +1🪙 за каждые 10🪙 в казне
    savingsStep: 5,       // сбережения (Заимодавец Якоб): +1🪙 за каждые 5🪙, без потолка
    siegeLoot: 4,         // захватом можно взять владение ценой до 4🪙
    seatGold: 0,          // добавка тем, кто ходит не первым (в короткой партии давала второму слишком много)
    vassalUpkeep: 1, lordUpkeep: 2, greatUpkeep: 4, // содержание в начале хода (v10.24, решение владельца): каждый вассал 1🪙, барон 2🪙, герцог 4🪙
    catchupGap: 1, catchupHireOnly: true, catchupFrom: 6, catchupTier: 'v', catchupOff: 'balance', // догоняющий наём: если в начале круга у лидера 6+ знамён, кто отстаёт — в этом круге может нанять ещё одного вассала; с «Балансом» вместо него Зависть и Поддержка
    unionGold: 3, unionFirst: 2, unionSyms: 2,  // союз: +3🪙 сразу, первый в провинции за столом ещё +2🪙; 2 значка провинции
    faithNeed: 2, faithDir: 2, faithPure: 3, faithInGame: 4, faithStage2: 3, faithStage3: 5, renounceCost: 3, // вера: 🕯🕯 + 2 значка своего направления («чистая» — 🕯🕯🕯); в партии 4 веры; отречение −3🪙
    basicStock: {},       // отдельного запаса «всегда в продаже» больше нет: Пашня, Пекарня и Каменная стена — обычные карты колоды владений
    // значки: у каждого своё правило (⚔️ — нападение, 🔗 — шпионаж и стража)
    tradeStep: 0,  /* 11.0: бонусы значков убраны; было 2 */         // ⚖️ Торг: каждые 2⚖️ — всё на рынке вам на 1🪙 дешевле
    sciStep: 0,  /* 11.0: бонусы значков убраны; было 4 */           // 📜 Знания: каждые 4📜 — +1 карта в руку
    faithStep: 0,  /* 11.0: бонусы значков убраны; было 2 */         // 🕯 Подаяния: каждые 2🕯 — +1🪙 в начале хода
    shiftCost: 2,         // Гадатель при дворе: сдвиг суммы броска на 1 стоит 2🪙
    bedaOnReveal: true,   // 11.3: проклятия и козни не покупаются — открылись на рынке, бьют один раз того, чей ход, и уходят из игры
    // 11.3: условия грехов — Гордыня: у соперника знамён больше на 3; Алчность: за ход получили 10🪙; Чревоугодие: за ход сыграли 6 карт; Похоть: в сбросе соперника 6 карт
    sinPrideGap: 3, sinGreedGold: 10, sinGlutCards: 6, sinLustPile: 6, prideStep: 2, gluttonyHand: 2, envyFee: 2,
    wrathLoot: 8, lustTake: 4, lustLow: 2, sinSummon: 7, // Гнев: сразу — владение до 8🪙; Похоть: до 4 карт из сброса соперника, итог броска до 2 — карта ему в колоду; все 7 грехов — призыв до 7 знамён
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
    bad: { name: 'Проклятие', mark: '⬛', desc: 'Беда: открылась на рынке — один раз бьёт того, чей ход, и уходит из игры' },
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

    // проклятия (11.3): беды в колоде владений. Не покупаются: открылась в ряду — один раз бьёт того, чья покупка её открыла (иначе — того, чей ход),
    // и уходит из игры; на её место — следующая карта. Открылась при раскладке — уходит без вреда.
    // bad — ключ эффекта в движке, badText — что делает (для журнала и подсказок)
    falsetax: { name: 'Самозваный мытарь', n: [], t: 'bad', bad: 'tax', inc: 0, cost: 2, copies: 1, badText: 'Отдайте в банк 1🪙 за каждое ваше 🟩 Ремесло.' },
    blight: { name: 'Неурожай', n: [], t: 'bad', bad: 'blight', inc: 0, cost: 2, copies: 1, badText: 'Ваша самая дорогая 🟦 Земля — в руинах.' },
    plaguehouse: { name: 'Чумная слобода', n: [], t: 'bad', bad: 'quarantine', inc: 0, cost: 2, copies: 1, badText: 'В следующий ход вы не покупаете владения.' },
    banditpost: { name: 'Разбойничий стан', n: [], t: 'bad', bad: 'bandits', inc: 0, cost: 2, copies: 1, badText: 'Каждый соперник забирает у вас по 2🪙 (сколько есть).' },
    ashes: { name: 'Пепелище', n: [], t: 'bad', bad: 'walls', walls: -2, inc: 0, cost: 2, copies: 1, badText: 'Два ваших самых дешёвых владения — в руинах.' },
    evileye: { name: 'Сглаз', n: [], t: 'bad', bad: 'evileye', inc: 0, cost: 2, copies: 1, badText: 'В следующий ход бросаете только один кубик.' },
    cursedrelic: { name: 'Проклятая реликвия', n: [], t: 'bad', bad: 'relic', inc: 0, cost: 2, copies: 1, badText: 'В следующий ход ваша вера не действует: ни ступени, ни обряд, ни карты веры.' },
    schemer: { name: 'Заговор', n: [], t: 'bad', bad: 'schemer', inc: 0, cost: 2, copies: 1, badText: 'В следующий ход вы не нанимаете знамёна.' },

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
    herald: { name: 'Вестник', role: null, cost: 1, fx: [['draw', 2], ['gold', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'dbl' }, pfx: [['draw', 2]] }, // 11.1: было 2 или 12 — 3 карты

    // свита Сборщика — Подати: сыграли до него хоть одну «Подать» — +2🪙 за каждую
    collector: { name: 'Сборщик податей', role: 'merchant', cost: 2, fx: [['gold', 1]], plot: 'timed', pfx: [['gold', 5]] },
    spicer: { name: 'Торговец пряностями', role: 'merchant', cost: 2, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'even' }, pfx: [['gold', 6]] }, // 11.1: было 4 или 7
    guildmaster: { name: 'Старшина гильдии', role: 'merchant', cost: 7, fx: [['buys', 1], ['discount', 2]] },

    scribe: { name: 'Писарь', role: 'scholar', cost: 1, fx: [['draw', 1], ['gold', 1]], plot: 'timed', pfx: [['draw', 3]] },
    archivist: { name: 'Хранитель свитков', role: 'scholar', cost: 3, fx: [['draw', 1], ['gold', 2]], plot: 'timed', pfx: [['draw', 3]] },
    inventor: { name: 'Зодчий', role: 'scholar', cost: 4, fx: [['regDiscount', 4]], plot: 'timed', pfx: [['regDiscount', 6]] },

    sappers: { name: 'Подкопщики', role: 'knight', cost: 2, fx: [['siege', 2]], plot: 'on', pon: { ev: 'anyRoll', dice: 'odd' }, pfx: [['ambush', 3]] }, // 11.1: было 3 или 10 — 4🪙
    siegeband: { name: 'Осадный отряд', role: 'knight', cost: 4, fx: [['siege', 3]], plot: 'timed', pfx: [['siege', 5]] },

    blackmailer: { name: 'Вымогатель', role: 'spy', cost: 5, fx: [['spy', 3, 'estate', 4]], plot: 'timed', pfx: [['spy', 5, 'estate', 6]] },

    // ---------- Осадные орудия: Разрушение — владение соперника уходит из игры навсегда ----------
    ram: { name: 'Таран', role: 'knight', cost: 3, fx: [['raze', 2, 3, 'wall']], plot: 'on', pon: { ev: 'anyRoll', dice: 'adj' }, pfx: [['raze', 3, 3]] }, // 11.1: было 4 или 10
    trebuchet: { name: 'Требушет', role: 'knight', cost: 6, fx: [['raze', 4, 99]], plot: 'timed', pfx: [['raze', 6, 99]], copies: 1 },

    // ---------- новые шпионы ----------
    recruiter: { name: 'Вербовщик', role: 'spy', cost: 5, fx: [['spy', 5, 'poach', 1]], copies: 2, plot: 'timed', pfx: [['spy', 5, 'steal', 4]] },
    // 11.1, очередь 2: карты-замыслы (модуль «Замыслы»). Сыграть — слабо; отложить — сработает на бросок или покупку
    tollkeeper: { name: 'Мытник', role: 'merchant', cost: 3, plotCard: true, fx: [['gold', 2]], plot: 'on', pon: { ev: 'oppBuy', what: 'estate' }, pfx: [['ambush', 3]] },
    reseller: { name: 'Перекупщик', role: 'merchant', cost: 4, plotCard: true, fx: [['gold', 2]], plot: 'on', pon: { ev: 'oppBuy', what: 'court' }, pfx: [['gold', 4], ['draw', 1]] },
    lender: { name: 'Ростовщик', role: 'merchant', cost: 2, plotCard: true, fx: [['gold', 2]], plot: 'on', pon: { ev: 'buy', what: 'estate' }, pfx: [['gold', 3], ['draw', 1]] },
    firebugs: { name: 'Поджигатели', role: 'spy', cost: 5, plotCard: true, fx: [['gold', 1], ['draw', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'estate' }, pfx: [['ruinBought']] },
    eavesdrop: { name: 'Наушник', role: 'spy', cost: 3, plotCard: true, fx: [['draw', 1], ['gold', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'court' }, pfx: [['ambush', 2], ['draw', 1]] },
    dicer: { name: 'Игрок в кости', role: 'spy', cost: 2, plotCard: true, fx: [['gold', 2]], plot: 'on', pon: { ev: 'anyRoll', dice: 'adj' }, pfx: [['ambush', 2]] },
    tallyman: { name: 'Счетовод', role: 'scholar', cost: 3, plotCard: true, fx: [['draw', 1], ['gold', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'even' }, pfx: [['draw', 2], ['gold', 1]] },
    almoner: { name: 'Сборщик милостыни', role: 'priest', cost: 3, plotCard: true, fx: [['gold', 2]], plot: 'on', pon: { ev: 'anyRoll', dice: 'odd' }, pfx: [['gold', 3], ['draw', 1]] },
    ambushers: { name: 'Засадный отряд', role: 'knight', cost: 3, plotCard: true, fx: [['temp', 'war', 2], ['gold', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'dbl' }, pfx: [['ambush', 4]] },
    courtesan: { name: 'Куртизанка', role: 'spy', cost: 3, fx: [['spy', 4, 'lock', 1]], copies: 2 },
    agitator: { name: 'Смутьян', role: 'spy', cost: 3, fx: [['spy', 4, 'tax', 1]], copies: 2 },

    // ---------- козни (11.3, модуль «Беды»): лежат в колоде двора по одной, не покупаются.
    // Открылись в ряду двора — один раз бьют того, чей ход (badText), и уходят из игры; без броска шпионажа
    arson: { name: 'Поджог', role: null, cost: 1, scheme: 'arson', copies: 1, fx: [], badText: 'Ваше самое дорогое владение — в руинах.' },
    denounce: { name: 'Донос', role: null, cost: 2, scheme: 'denounce', copies: 1, fx: [], badText: 'Свойства вашего самого дорогого знамени не действуют до конца вашего следующего хода.' },
    slander: { name: 'Клевета', role: null, cost: 1, scheme: 'slander', copies: 1, fx: [], badText: 'В следующий ход у вас на одно действие меньше.' },
    poisonfeast: { name: 'Отравленный пир', role: null, cost: 2, scheme: 'feast', copies: 1, fx: [], badText: 'В следующий ход в руке на 2 карты меньше: в начале хода сбросьте 2 карты.' },

    // ---------- грехи (11.3, модуль «Вера»): по одному, лежат открыто рядом с рынком (S.sinPool).
    // Выполнено у кого-то условие (cond) — грех замешивается в колоду двора; из ряда двора его берёт только тот, у кого условие выполнено: 0🪙, без действия.
    // Взяли — «Сейчас» (now) один раз, потом грех замешивается в колоду взявшего. Сыграли из руки — fx (play). Наказание (pen) — пока грех ваш:
    // в колоде, руке, сбросе или сыгран. Отставка грех не убирает; убрать — только «уберите из игры», и он возвращается в открытые грехи
    sin_pride: { name: 'Гордыня', role: null, cost: 0, sin: 'pride', copies: 1, fx: [['gold', 2]], cond: 'у соперника знамён больше вашего хотя бы на 3', now: 'наймите любое знамя из рядов бесплатно и без действия', pen: 'в начале хода — 1🪙 за каждые 2 ваших знамени' },
    sin_greed: { name: 'Алчность', role: null, cost: 0, sin: 'greed', copies: 1, fx: [['gold', 2]], cond: 'за этот ход вы получили 10🪙 и больше', now: 'удвойте своё золото', pen: 'в начале хода — в банк 1🪙 за каждые 5🪙 казны' },
    sin_wrath: { name: 'Гнев', role: null, cost: 0, sin: 'wrath', copies: 1, fx: [['temp', 'war', 2]], cond: 'с вашего прошлого хода соперник или беда разрушили ваше владение или забрали золото', now: 'заберите целое владение соперника ценой до 8🪙', pen: 'чужие 🟥 Набеги срабатывают на вас ещё раз' },
    sin_envy: { name: 'Зависть', role: null, cost: 0, sin: 'envy', copies: 1, fx: [['envyGold', 1]], cond: 'с вашего прошлого хода соперник нанял барона или герцога', now: 'заберите у лидера любое знамя, даже герцога', pen: 'соперник нанял знамя — 2🪙 в банк; догоняющего найма нет' },
    sin_gluttony: { name: 'Чревоугодие', role: null, cost: 0, sin: 'gluttony', copies: 1, fx: [['draw', 1]], cond: 'за этот ход вы сыграли 6 карт и больше', now: 'возьмите в руку всю свою колоду', pen: 'в руке на 2 карты меньше' },
    sin_sloth: { name: 'Лень', role: null, cost: 0, sin: 'sloth', copies: 1, fx: [['reroll', 1]], cond: 'ваш прошлый ход прошёл без покупок и найма', now: 'после этого хода — ещё один полный ход, и в нём +1 действие', pen: 'бросайте только один кубик' },
    sin_lust: { name: 'Похоть', role: null, cost: 0, sin: 'lust', copies: 1, fx: [['draw', 1]], cond: 'в сбросе соперника 6 карт и больше', now: 'возьмите в руку до 4 карт из сброса соперника', pen: 'итог броска 1–\u20602 — соперник вслепую берёт вашу карту себе в колоду: из руки или сброса, решаете вы' },

    // ---------- Жрецы (направление «Вера»): Реликварий на рынке; карты вер — ниже ----------
    reliquary: { name: 'Реликварий', role: 'priest', cost: 4, fx: [['goldPerSym', 'faith', 1, 99]], plot: 'timed', pfx: [['goldPerSym', 'faith', 2, 99]] },
    // ---------- карты вер: по 2 у каждой веры, на рынок не идут — их кладёт себе в сброс тот, кто первым принял веру ----------
    reaper: { name: 'Жница', role: 'priest', cost: 0, faith: 'grain', copies: 1, fx: [['goldPerLand', 1]] },
    miller: { name: 'Мельник', role: 'priest', cost: 0, faith: 'grain', copies: 1, fx: [['gold', 1], ['draw', 1]] },
    breadgiver: { name: 'Хлебодар', role: 'priest', cost: 0, faith: 'harvest', copies: 1, fx: [['goldPerCraft', 1]] },
    fortune: { name: 'Гадалка', role: 'priest', cost: 0, faith: 'seer', copies: 1, fx: [['draw', 2]] },
    dream: { name: 'Вещий сон', role: 'priest', cost: 0, faith: 'seer', copies: 1, fx: [['reroll', 1], ['gold', 2]] },
    strada: { name: 'Страда', role: 'priest', cost: 0, faith: 'harvest', copies: 1, fx: [['fire', 'craft']] },
    copyist: { name: 'Переписчик', role: 'priest', cost: 0, faith: 'star', copies: 1, fx: [['draw', 1], ['gold', 2]] },
    magister: { name: 'Магистр', role: 'priest', cost: 0, faith: 'star', copies: 1, fx: [['regDiscount', 4], ['draw', 1]] },
    wake: { name: 'Огненная тризна', role: 'priest', cost: 0, faith: 'flame', copies: 1, fx: [['goldPerRaid', 1]] },
    forge: { name: 'Горн предков', role: 'priest', cost: 0, faith: 'flame', copies: 1, fx: [['goldPerSym', 'war', 1, 99]] },
    orderbanner: { name: 'Знамя ордена', role: 'priest', cost: 0, faith: 'blade', copies: 1, fx: [['goldPerBanner', 1]] },
    ordershield: { name: 'Щит ордена', role: 'priest', cost: 0, faith: 'blade', copies: 1, fx: [['shield'], ['draw', 1]] },
    doublegame: { name: 'Двойная игра', role: 'priest', cost: 0, faith: 'shade', copies: 1, fx: [['echo']] },
    intercept: { name: 'Перехват', role: 'priest', cost: 0, faith: 'shade', copies: 1, fx: [['snatch']] },
    relics: { name: 'Святые мощи', role: 'priest', cost: 0, faith: 'cathedral', copies: 1, fx: [['fetchOne'], ['gold', 1]] },
    procession: { name: 'Крестный ход', role: 'priest', cost: 0, faith: 'cathedral', copies: 1, fx: [['fire', 'land']] },

    // ---------- модуль «Придворные»: карту с блоком «При дворе» можно не сыграть, а посадить на место при дворе ----------
    // seat — постоянное свойство, пока карта сидит при дворе: { mods, prod }; stext — то же словами
    fairwarden: { name: 'Ярмарочный староста', role: 'merchant', cost: 3, fx: [['gold', 2], ['draw', 1]], seat: { mods: { marketDiscount: 1 } }, stext: 'Рынок вам на 1🪙 дешевле.' },
    dreamer: { name: 'Толкователь снов', role: 'scholar', cost: 4, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { dreamPeek: 2 } }, stext: 'Вещий сон: в начале хода посмотрите 2 верхние карты своей колоды — каждую оставьте сверху или положите под низ.' },
    astrologer: { name: 'Звездочёт', role: 'scholar', cost: 5, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { extraTurn: 1 } }, stext: 'Выпал дубль на двух кубиках — сделайте ещё один ход.' },
    chronicler: { name: 'Летописец', role: 'scholar', cost: 4, fx: [['draw', 1], ['regDiscount', 2]], plot: 'timed', pfx: [['draw', 3]], seat: { mods: { fetch: 1 } }, stext: 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.' },

    // v9: ещё 8 придворных (по одной копии) — у каждого своё постоянное свойство
    chamberlain: { name: 'Камергер', role: 'merchant', cost: 4, fx: [['gold', 2], ['draw', 1]], copies: 1, seat: { mods: { seatSlots: 1 } }, stext: 'Ещё одно место при дворе: Камергер садится, никого не сгоняя.' },
    revels: { name: 'Церемониймейстер', role: 'merchant', cost: 5, fx: [['gold', 1], ['draw', 1]], copies: 1, seat: { mods: { seatIncome: 1 } }, stext: 'В начале хода +1🪙 за каждого другого вашего придворного.' },
    augur: { name: 'Гадатель', role: 'scholar', cost: 5, fx: [['reroll', 1], ['gold', 1]], copies: 1, seat: { mods: { shift: 1 } }, stext: 'Раз в ход после броска: заплатите 2🪙 — и выпавшая сумма станет на 1 больше или меньше.' },
    gatekeeper: { name: 'Привратник', role: 'knight', cost: 4, fx: [['gold', 2]], copies: 1, seat: { mods: { buyToll: 1 } }, stext: 'Соперник что-то купил на рынке — вам +1🪙 из банка.' },
    huntsman: { name: 'Ловчий', role: 'knight', cost: 4, fx: [['goldPerRaid', 1], ['gold', 1]], copies: 1, seat: { mods: { redBonus: 1 } }, stext: 'Каждый ваш 🟥 Набег забирает на 1🪙 больше.' },
    cupbearer: { name: 'Кравчий', role: 'merchant', cost: 4, fx: [['goldPerLand', 1]], copies: 1, seat: { mods: { blueBonus: 1 } }, stext: 'Каждая ваша 🟦 Земля приносит на 1🪙 больше.' },
    confessor: { name: 'Духовник', role: 'priest', cost: 4, fx: [['goldPerSym', 'faith', 1, 99], ['gold', 1]], copies: 1, seat: { prod: { faith: 1 } }, stext: 'Даёт значок 🕯, пока сидит при дворе.' },
    gossip: { name: 'Сплетница', role: 'spy', cost: 4, fx: [['gold', 1], ['draw', 1]], copies: 1, seat: { mods: { oppRegGold: 1 } }, stext: 'Соперник нанял знамя — вам +1🪙 из банка.' },

    // Фамильные придворные (модуль «Придворные»): по два у каждого Дома. Первый (HOUSES.courtier) в начале партии сидит при дворе,
    // второй (HOUSES.courtier2) лежит в стартовой колоде — его можно сыграть или посадить
    seneschal: { name: 'Сенешаль', role: 'merchant', cost: 0, sig: true, fam: 'deer', fx: [['gold', 2]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    bookman: { name: 'Книжник', role: 'scholar', cost: 0, sig: true, fam: 'owl', fx: [['draw', 1], ['gold', 1]], seat: { mods: { lordIncome: 3 } }, stext: '+3🪙 в начале хода за каждого вашего барона и герцога.' }, // v10.27: было +6🪙
    armsmaster: { name: 'Оружничий', role: 'knight', cost: 0, sig: true, fam: 'wolf', fx: [['gold', 1]], seat: { mods: { walls: 2, startGold: 2 } }, stext: '🧱 Стены +2. +2🪙 в начале хода.' }, // v10.27: ещё +2🪙
    boatswain: { name: 'Кормчий', role: 'knight', cost: 0, sig: true, fam: 'serpent', fx: [['gold', 2]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    forester: { name: 'Лесничий', role: 'knight', cost: 0, sig: true, fam: 'bear', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },
    steward: { name: 'Гофмейстер', role: 'merchant', cost: 0, sig: true, fam: 'lion', fx: [['draw', 1], ['gold', 1]], seat: { mods: { courtCheap: 1, startGold: 4 } }, stext: 'Карты двора на рынке вам на 1🪙 дешевле. +4🪙 в начале хода.' }, // v10.27: было +6🪙
    confidante: { name: 'Наперсница', role: 'spy', cost: 0, sig: true, fam: 'rose', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 3 } }, stext: '+3🪙 в начале хода.' }, // v10.27: было +1🪙
    chaplain: { name: 'Капеллан', role: 'priest', cost: 0, sig: true, fam: 'sun', fx: [['gold', 1], ['draw', 1]], seat: { mods: { startGold: 1 } }, stext: '+1🪙 в начале хода.' },

    // Фамильные карты Домов (только в стартовой колоде)
    goldhorn: { name: 'Золотой рог', role: 'merchant', cost: 0, sig: true, fx: [['buys', 1]] },
    owlsight: { name: 'Совиный взгляд', role: 'scholar', cost: 0, sig: true, fx: [['draw', 2]], plot: 'on', pon: { ev: 'anyRoll', dice: 'dbl' }, pfx: [['gold', 4]] }, // 11.1: было 3 или 11 — 5🪙
    wolfpack: { name: 'Волчья стая', role: 'knight', cost: 0, sig: true, fx: [['siege', 2]], plot: 'timed', pfx: [['siege', 4]] },
    boarding: { name: 'Абордаж', role: 'knight', cost: 0, sig: true, fx: [['goldPerRaid', 1], ['gold', 1]], plot: 'timed', pfx: [['gold', 4]] },
    bearhoard: { name: 'Медвежий запас', role: 'merchant', cost: 0, sig: true, fx: [['goldPerLand', 1], ['gold', 1]], plot: 'timed', pfx: [['goldPerLand', 1], ['gold', 2]] },
    lionroar: { name: 'Львиный рык', role: 'merchant', cost: 0, sig: true, fx: [['draw', 1]] },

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
  // estates — три стартовых владения Дома (Пашни и Пекарни на старте больше нет); heir — Наследник Дома (личный барон); gold — добавка к стартовому золоту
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

  // ---------- Знамёна: вассалы (v), бароны (l), герцоги (g) и странники (w) ----------
  // 11.2, очередь 3 (решения владельца, src/V11.md): по направлению 6 вассалов, 5 баронов, 3 герцога (30 / 25 / 15);
  // скидок от значков нет — цены пересчитаны; у герцогов нет награды при найме. Тема направления: Торговля — золото,
  // Наука — карты и кубики, Война — осады и набеги, Интриги — шпионаж и замыслы (золото — у соперника), Вера — обряды, Отставка, защита.
  // Поля: mods — постоянные свойства; on + fx — срабатывает на событии (rules11: свой бросок, любой бросок, покупка…);
  // take — разово при найме; upkeep — содержание в начале хода (вассал 1🪙, барон 2🪙, герцог 4🪙, странник — свой);
  // heir — Наследник Дома; needs — нужен модуль; black — знамя Бед; off — не выходит в колоды (true — убрано, 'q7' — ждёт очереди 7).
  // Ключи ярусов l / g оставлены прежними — по ним живут сохранения и код; в текстах — «барон» и «герцог».
  const BAN = {};
  const UPK = { v: RULES.vassalUpkeep, l: RULES.lordUpkeep, g: RULES.greatUpkeep };
  const ban = (tier, dir, id, name, title, cost, mods, text, o = {}) => {
    BAN[id] = { id, tier, dir, name, title, cost, mods: mods || {}, text, prod: o.prod || {}, tax: null, upkeep: o.upkeep != null ? o.upkeep : UPK[tier], take: o.take || null, heir: o.heir || null, needs: o.needs || null, black: o.black || null, on: o.on || null, fx: o.fx || null, off: o.off || null };
  };

  // ⚖️ Торговля — золото
  ban('v', 'trade', 'fuller', 'Агнесса Фуллер', 'староста ремесленников', 8, { greenBonus: 1 }, '🟩 Ремёсла приносят +1🪙.');
  ban('v', 'trade', 'grain', 'Сэр Освальд Грейн', 'землевладелец', 9, { blueBonus: 1 }, '🟦 Земли приносят +1🪙.');
  ban('v', 'trade', 'baltazar', 'Бальтазар Монетный', 'королевский поставщик', 12, { marketDiscount: 1 }, 'Всё на рынке вам на 1🪙 дешевле.');
  ban('v', 'trade', 'cornelia', 'Корнелия Пышная', 'хранительница казны', 15, { startGold: 2 }, '+2🪙 в начале хода.');
  ban('v', 'trade', 'klara', 'Клара Меняла', 'ростовщица', 10, { loan: 1 }, 'По желанию, раз в ход: возьмите 3🪙 в долг. Если брали — в начале следующего хода, после содержания, спишут 4🪙.');
  ban('v', 'trade', 'tibo', 'Тибо Кости', 'хозяин игорного дома', 9, {}, 'Ваш бросок с дублем — +4🪙.', { on: { ev: 'roll', dice: 'dbl' }, fx: [['gold', 4]] });
  ban('l', 'trade', 'martin', 'Мартин Скупой', 'ключник короля', 20, { freeCourtBuy: 1 }, 'Ярмарка: раз в ход карту двора можно купить, не тратя действие.');
  ban('l', 'trade', 'leopold', 'Леопольд Миротворец', 'королевский посол', 19, { regCheap: 2 }, 'Каждое знамя вам на 2🪙 дешевле.');
  ban('l', 'trade', 'hugo', 'Гуго Неутомимый', 'мастер гильдий', 26, { buys: 1 }, '+1 действие каждый ход.');
  ban('l', 'trade', 'beatrice', 'Беатрис Шёлковая', 'хозяйка караванов', 20, { greenBonus: 2 }, '🟩 Ремёсла приносят +2🪙.');
  ban('l', 'trade', 'hartwig', 'Гартвиг Ганзеец', 'старшина купеческой гильдии', 21, {}, 'Вы купили владение — +3🪙.', { on: { ev: 'buy', what: 'estate' }, fx: [['gold', 3]] });
  ban('g', 'trade', 'jacob', 'Заимодавец Якоб', 'королевский банкир', 25, { savings: 1 }, 'В начале хода +1🪙 за каждые 5🪙 в казне.');
  ban('g', 'trade', 'doge', 'Дож Лоренцо', 'правитель вольного города', 28, { estateGold: 1 }, 'Казначейство: в начале хода +1🪙 за каждые 2 ваших владения.');
  ban('g', 'trade', 'elvira', 'Банкирша Эльвира', 'хозяйка банка', 27, { deposit: 1 }, 'Раз в ход положите 1🪙 во вклад. В начале каждого хода получайте столько 🪙, сколько во вкладе. Уйдёт Эльвира — вклад пропадёт.');

  // 📜 Наука — карты и кубики (условия двух кубиков: 2 вассала, 3 барона, 2 герцога)
  ban('v', 'sci', 'magnus', 'Магнус Стерн', 'астроном', 12, { reroll: 1 }, 'Раз в ход можно перебросить кубики.');
  ban('v', 'sci', 'tobias', 'Слепой Тобиас', 'провидец', 11, { peek: 1 }, 'Добросок: бросьте один кубик и, увидев его, решите, бросать ли второй.');
  ban('v', 'sci', 'ilanna', 'Иланна', 'хранительница архива', 16, { hand: 1 }, '+1 карта в руку.');
  ban('v', 'sci', 'miron', 'Мирон Звездочёт', 'составитель календарей', 9, { peekTop: 1 }, 'В начале хода посмотрите верхнюю карту своей колоды двора — можно положить её под низ.');
  ban('v', 'sci', 'orvin', 'Орвин', 'знаток жребия', 10, {}, 'Ваш бросок: на кубиках соседние числа — возьмите карту.', { on: { ev: 'roll', dice: 'adj' }, fx: [['draw', 1]] }); // 11.2: было «выпала 1 — +3🪙»
  ban('v', 'sci', 'gideon', 'Гедеон Счётчик', 'писарь обсерватории', 10, {}, 'Любой игрок выбросил дубль — возьмите карту.', { on: { ev: 'anyRoll', dice: 'dbl' }, fx: [['draw', 1]] });
  ban('l', 'sci', 'anselm', 'Ансельм Мудрый', 'королевский летописец', 23, { hand: 1 }, '+1 карта в руку.');
  ban('l', 'sci', 'alberich', 'Альберих Чародей', 'придворный маг', 22, { advantage: 1 }, 'Бросайте кубики дважды и оставляйте лучший бросок.');
  ban('l', 'sci', 'ptolemy', 'Птолемей', 'королевский звездочёт', 21, {}, 'Ваш бросок: оба кубика нечётные — возьмите 2 карты.', { on: { ev: 'roll', dice: 'odd' }, fx: [['draw', 2]] });
  ban('l', 'sci', 'sibylla', 'Сибилла', 'хранительница таблиц', 20, {}, 'Любой игрок выбросил дубль — возьмите карту и +2🪙.', { on: { ev: 'anyRoll', dice: 'dbl' }, fx: [['draw', 1], ['gold', 2]] });
  ban('l', 'sci', 'kasimir', 'Казимир', 'магистр арифметики', 24, {}, 'Ваш бросок: оба кубика чётные — +1 действие в этот ход.', { on: { ev: 'roll', dice: 'even' }, fx: [['buys', 1]] });
  ban('g', 'sci', 'aldo', 'Магистр Альдо', 'ректор университета', 29, { hand: 1, extraTurn: 1 }, '+1 карта в руку. Ваш бросок с дублем — сделайте ещё один ход.');
  ban('g', 'sci', 'corvin', 'Магистр Корвин', 'хранитель обсерватории', 27, { hand: 1 }, '+1 карта в руку. Любой игрок выбросил соседние числа — возьмите ещё карту.', { on: { ev: 'anyRoll', dice: 'adj' }, fx: [['draw', 1]] });
  ban('g', 'sci', 'severin', 'Регент Северин', 'правая рука трона', 28, { delist: 2 }, 'Раз в ход снимите с торгов до двух карт рынка — владения или карты двора. На их место выйдут новые.');

  // ⚔️ Война — осады и набеги
  ban('v', 'war', 'brand', 'Бранд Каменный', 'кастелян', 8, { walls: 3 }, '🧱 Стены +3.', { needs: 'sieges' });
  ban('v', 'war', 'eirik', 'Эйрик Быстрый', 'предводитель конницы', 9, { redBonus: 1 }, '🟥 Набеги забирают +1🪙.');
  ban('v', 'war', 'halvdan', 'Бьорн Секира', 'вожак набегов', 11, { raidSym: 1, raidPer: 2 }, 'Каждые 2 ваших 🟥 Набега дают +1⚔️.');
  ban('v', 'war', 'olaf', 'Олаф Щитоносец', 'начальник стражи', 9, { raidShield: 2 }, 'Чужие 🟥 Набеги забирают у вас на 2🪙 меньше.');
  ban('v', 'war', 'vigo', 'Вигго Следопыт', 'вожак разъездов', 10, { raidDraw: 1 }, 'Сработал ваш 🟥 Набег — возьмите карту.');
  ban('v', 'war', 'helga', 'Хельга Дозорная', 'начальница дозора', 9, { defendGold: 3 }, 'Отбили нападение или шпионаж — +3🪙.', { needs: 'sieges|spy|bad' });
  ban('l', 'war', 'gottfried', 'Готфрид Грозный', 'командующий', 21, { siege: 2, siegeLoot: 1 }, 'Каждое ваше нападение +2⚔️, удачная осада — ещё +1🪙 с соперника.', { needs: 'sieges' });
  ban('l', 'war', 'robert', 'Робер Лесной', 'хранитель лесов', 18, { freeRaidBuy: 1 }, 'Ярмарка: раз в ход 🟥 Набег можно купить, не тратя действие.');
  ban('l', 'war', 'gautier', 'Готье Кровавый', 'мастер турниров', 21, { siege: 3, siegeLossFee: 3 }, 'Ваше нападение сильнее на 3⚔️. Проиграли нападение — отдайте 3🪙 тому, на кого нападали.', { needs: 'sieges' });
  ban('l', 'war', 'dietrich', 'Капитан Дитрих', 'мастер осад', 20, { repairStart: 1 }, 'В начале вашего хода одно ваше владение в руинах отстраивается.', { needs: 'sieges' });
  ban('l', 'war', 'sigurd', 'Сигурд Трубач', 'герольд войны', 22, {}, 'Ваш бросок с дублем — бесплатное нападение +2⚔️ на любого соперника.', { on: { ev: 'roll', dice: 'dbl' }, fx: [['siege', 2]], needs: 'sieges' });
  ban('g', 'war', 'luca', 'Кондотьер Лука', 'вождь вольных отрядов', 28, { siege: 3, siegeWinGold: 3 }, 'Каждое ваше нападение +3⚔️. Победа в нападении +3🪙.', { needs: 'sieges' });
  ban('g', 'war', 'edward', 'Лорд-протектор Эдуард', 'хранитель границ', 26, { walls: 10, raidShield: 2 }, '🧱 Стены +10. Чужие 🟥 Набеги забирают у вас на 2🪙 меньше.');
  ban('g', 'war', 'wolfrada', 'Баронесса Вольфрада', 'гроза дорог', 28, { freeSiege: 4 }, 'В начале хода — бесплатное нападение +4⚔️ на любого соперника; проиграли — отдайте ему 3🪙.', { needs: 'sieges' });

  // 🔗 Интриги — шпионаж и замыслы; золото — у соперника, а не из банка (нет столько — сколько есть)
  ban('v', 'int', 'belladonna', 'Леди Белладонна', 'отравительница', 8, { buyToll: 1 }, 'Соперник купил что-то на рынке — возьмите у него 1🪙.');
  ban('v', 'int', 'quentin', 'Квентин', 'мастер тайных дел', 10, { spy: 2 }, 'Каждый ваш шпионаж +2🔗.', { needs: 'spy' });
  ban('v', 'int', 'isabeau', 'Мадам Изабо', 'хозяйка пиров', 14, { tithe: 1 }, 'Десятина: в начале хода возьмите 1🪙 у самого богатого соперника.');
  ban('v', 'int', 'rosalinda', 'Розалинда', 'тайная посланница', 9, { oppRegGold: 1 }, 'Соперник нанял знамя — возьмите у него 1🪙.');
  ban('v', 'int', 'ferran', 'Ферран Златоуст', 'придворный ходатай', 9, { courtCheap: 2 }, 'Карты двора на рынке вам на 2🪙 дешевле.');
  ban('v', 'int', 'lys', 'Шулер Лис', 'мастер краплёных костей', 8, {}, 'Соперник выбросил дубль — возьмите у него 2🪙.', { on: { ev: 'oppRoll', dice: 'dbl' }, fx: [['ambush', 2]] });
  ban('l', 'int', 'maurice', 'Морис Тихий', 'глава тайной стражи', 21, { spy: 2, spyWinGold: 2 }, 'Каждый ваш шпионаж +2🔗. Удачный шпионаж — ещё 2🪙 с цели.', { needs: 'spy' });
  ban('l', 'int', 'isolde', 'Изольда Властная', 'вдовствующая королева', 20, { buyToll: 2 }, 'Соперник купил что-то на рынке — возьмите у него 2🪙.');
  ban('l', 'int', 'guillaume', 'Гильом Двуличный', 'королевский дознаватель', 19, { oppRegGold: 3 }, 'Соперник нанял знамя — возьмите у него 3🪙.');
  ban('l', 'int', 'albin', 'Альбин Провидец', 'королевский астролог', 19, { plotSlots: 1, plotGold: 2 }, '+1 место для замысла. Сработавший замысел даёт ещё +2🪙.', { needs: 'plots' }); // 11.2: из Науки в Интриги
  ban('l', 'int', 'renard', 'Ренар', 'глава тайной почты', 20, {}, 'Соперник купил владение — возьмите карту.', { on: { ev: 'oppBuy', what: 'estate' }, fx: [['draw', 1]] });
  ban('g', 'int', 'otto', 'Маркграф Оттон', 'повелитель пограничья', 27, { buyToll: 1, oppRegGold: 3 }, 'Соперник купил что-то на рынке — возьмите у него 1🪙; нанял знамя — 3🪙.');
  ban('g', 'int', 'wilhelm', 'Соглядатай Вильгельм', 'глава шпионов', 27, { spy: 3, spyWinGold: 3 }, 'Каждый ваш шпионаж +3🔗. Удачный шпионаж — ещё 3🪙 с цели.', { needs: 'spy' });
  ban('g', 'int', 'ambroise', 'Кардинал Амбруаз', 'серый кардинал', 28, { plotSlots: 1, plotTwice: 1 }, '+1 место для замысла. Ваши замыслы и подготовки срабатывают дважды.', { needs: 'plots' });

  // 🕯 Вера — обряды, Отставка, защита
  ban('v', 'faith', 'agatha', 'Мать Агата', 'настоятельница', 9, { retireGold: 2 }, 'Отставка приносит +2🪙.');
  ban('v', 'faith', 'hilda', 'Сестра Хильда', 'лекарка', 10, { retireDraw: 1 }, 'Отставка: возьмите 3 карты вместо 2.');
  ban('v', 'faith', 'mirra', 'Сестра Мирра', 'хозяйка богадельни', 10, { landOthers: 2 }, '🟦 Земли в чужой ход приносят +2🪙.');
  ban('v', 'faith', 'benedikt', 'Отец Бенедикт', 'хранитель дорог', 12, { provIncome: 1 }, 'В начале хода +1🪙 за каждую провинцию, где у вас есть владения.');
  ban('v', 'faith', 'elsa', 'Сестра Эльза', 'гадалка на чётках', 8, {}, 'Ваш бросок: оба кубика нечётные — +3🪙.', { on: { ev: 'roll', dice: 'odd' }, fx: [['gold', 3]] });
  ban('v', 'faith', 'beata', 'Сестра Беата', 'хранительница приюта', 8, {}, 'При найме: уберите из игры до 2 карт из своего сброса.', { take: [['trashDiscard', 2]] });
  ban('l', 'faith', 'irmina', 'Мать Ирмина', 'настоятельница аббатства', 20, { candleGold: 1 }, 'В начале хода +1🪙 за каждую вашу 🕯.');
  ban('l', 'faith', 'bruno', 'Бруно', 'хранитель реликвий', 19, { lordIncome: 1 }, 'В начале хода +1🪙 за каждого вашего барона и герцога.');
  ban('l', 'faith', 'clotilde', 'Мать Клотильда', 'хранительница мощей', 20, {}, 'Вы провели обряд — возьмите карту.', { on: { ev: 'rite' }, fx: [['draw', 1]], needs: 'faith' });
  ban('l', 'faith', 'anno', 'Епископ Анно', 'защитник обители', 21, { defense: 2, ruinedGold: 3 }, 'Нападения на вас слабее на 2⚔️. Удачная осада против вас — вам +3🪙.', { needs: 'sieges' });
  ban('l', 'faith', 'oswin', 'Аббат Освин', 'строитель храмов', 20, {}, 'Вы купили 🟦 Землю — +3🪙.', { on: { ev: 'buy', what: 'estate', etype: 'land' }, fx: [['gold', 3]] });
  ban('g', 'faith', 'aurelius', 'Святой Аврелий', 'целитель', 27, { fetch: 1 }, 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.');
  ban('g', 'faith', 'oberon', 'Хранитель мощей Оберон', 'страж реликвий', 26, { blueBonus: 2 }, '🟦 Земли приносят +2🪙.');
  ban('g', 'faith', 'euphrosyne', 'Святая Евфросиния', 'игуменья', 27, { retireMore: 1, retireGold: 2 }, 'Отставку можно делать дважды за ход. Каждая Отставка — ещё +2🪙.');

  // ---- отложено до своих очередей: в колоды выходят только со своим модулем (цены — по той же формуле, у герцогов без награды) ----
  // очереди 4–5 (грехи, веры, ритуалы) — с модулем «Вера»
  ban('v', 'faith', 'tit', 'Тит', 'странствующий проповедник', 11, { riteTwice: 1 }, 'Обряд каждой вашей веры можно провести дважды за ход.', { needs: 'faith' });
  ban('v', 'faith', 'lukas', 'Брат Лукас', 'звонарь', 10, { riteGold: 1 }, 'Каждый обряд вашей веры — ещё +1🪙.', { needs: 'faith' });
  ban('v', 'int', 'melania', 'Сводня Мелания', 'хозяйка тайного дома', 10, { sinFee: 4 }, 'Соперник взял грех — возьмите у него 4🪙.', { needs: 'faith' });
  ban('v', 'sci', 'berengar', 'Хронист Беренгар', 'летописец обители', 11, { markGold: 2 }, 'Каждая отметка вашего ритуала — +2🪙.', { needs: 'faith' });
  ban('l', 'faith', 'warden', 'Блюститель Обетов', 'страж веры', 18, { oathFree: 1 }, 'Обет вашей веры на вас не действует.', { needs: 'faith' });
  ban('l', 'faith', 'gregory', 'Архиепископ Григорий', 'первосвященник', 20, { twoFaiths: 1 }, 'Можно исповедовать две веры сразу: блага, обеты и обряды обеих.', { needs: 'faith' });
  ban('l', 'int', 'valdemar', 'Князь Вальдемар', 'князь пороков', 21, { sinGold: 1 }, 'В начале хода +1🪙 за каждый ваш грех.', { needs: 'faith' });
  ban('l', 'sci', 'gertrude', 'Аббатиса Гертруда', 'настоятельница обители', 21, { twoRituals: 1 }, 'Можно пройти оба ритуала своей веры и вести два ритуала сразу.', { needs: 'faith' });
  ban('l', 'int', 'morvena', 'Владычица Морвена', 'мать пороков', 21, { sinDouble: 1 }, 'Наказания всех грехов — у соперников и у вас — срабатывают дважды (кроме «Лени»).', { needs: 'faith' });
  ban('g', 'faith', 'hieronymus', 'Патриарх Иероним', 'глава церкви', 27, { riteExtra: 1, riteGold: 2 }, 'Обряд каждой вашей веры — ещё раз за ход (с Титом — трижды). Каждый обряд — ещё +2🪙.', { needs: 'faith' });
  ban('g', 'faith', 'karl', 'Инквизитор Карл', 'судья грешников', 27, { sinTax: 2 }, 'В начале вашего хода каждый соперник платит вам 2🪙 за каждый свой грех.', { needs: 'faith' });
  ban('g', 'sci', 'celestin', 'Магистр Целестин', 'хранитель равновесия', 27, { sinSafe: 1 }, 'Грехи не мешают вашим ритуалам: начинать можно, отметки не сгорают, чудеса не молчат.', { needs: 'faith' });
  // очередь 4 (беды) — «чёрные» знамёна, с модулем «Беды»
  ban('v', 'faith', 'vedana', 'Знахарка Ведана', 'травница', 11, { bedaWard: 1 }, 'Раз в ход: беда, открытая вашей покупкой, вас не трогает — сразу уходит из игры.', { needs: 'bad', black: 1 });
  ban('v', 'int', 'vetta', 'Сестра-тень Ветта', 'связная', 9, { bedaPeek: 1 }, 'Вы видите верхние карты колод владений и двора.', { needs: 'bad', black: 1 });
  ban('l', 'int', 'morena', 'Морена Шёпот', 'мастер интриг', 20, { bedaGold: 2, bedaDraw: 1 }, 'Покупка соперника открыла беду — возьмите карту и +2🪙.', { needs: 'bad', black: 1 });
  ban('l', 'faith', 'clement', 'Отец Климент', 'инквизитор', 20, { sinPurge: 1 }, 'Раз в ход, без действия: уберите из игры грех из руки — он вернётся в открытые грехи.', { needs: 'faith', black: 1 });
  ban('g', 'int', 'lucrezia', 'Лукреция Отравительница', 'королева ядов', 27, { bedaRedirect: 2 }, 'Беда, открытая вашей покупкой, бьёт не вас, а соперника на ваш выбор. Вам +2🪙.', { needs: 'bad', black: 1 });
  // очередь 7 (провинции) — наместники; пока в колоды не выходят
  ban('v', 'sci', 'ida', 'Сестра Ида', 'библиотекарь', 8, { provBonus_E: 1 }, 'Ваши владения Востока приносят +1🪙.', { off: 'q7' });
  ban('v', 'war', 'gunnar', 'Гуннар Хольт', 'оружейник', 8, { provBonus_N: 1 }, 'Ваши владения Севера приносят +1🪙.', { off: 'q7' });
  ban('v', 'int', 'sabina', 'Госпожа Сабина', 'хозяйка соглядатаев', 8, { provBonus_W: 1 }, 'Ваши владения Запада приносят +1🪙.', { off: 'q7' });
  ban('v', 'faith', 'emmerich', 'Брат Эммерих', 'паломник', 8, { provBonus_S: 1 }, 'Ваши владения Юга приносят +1🪙.', { off: 'q7' });
  ban('l', 'sci', 'theodor', 'Теодор Учёный', 'наместник Востока', 20, { provBonus_E: 2 }, 'Ваши владения Востока приносят +2🪙.', { off: 'q7' });
  ban('l', 'war', 'hagen', 'Хаген Железнобокий', 'наместник Севера', 20, { provBonus_N: 2 }, 'Ваши владения Севера приносят +2🪙.', { off: 'q7' });
  ban('l', 'int', 'rowena', 'Леди Ровена', 'наместница Запада', 20, { provBonus_W: 2 }, 'Ваши владения Запада приносят +2🪙.', { off: 'q7' });
  ban('l', 'faith', 'sebastian', 'Аббат Себастьян', 'настоятель Юга', 20, { provBonus_S: 2 }, 'Ваши владения Юга приносят +2🪙.', { off: 'q7' });
  // убраны в 11.2 (решение владельца): в колоды не выходят; в старых сохранениях доигрываются как были
  ban('v', 'trade', 'frida', 'Фрида Шёлковая', 'торговка тканями', 12, { craftIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваших 🟩 Ремесла.', { off: true });
  ban('l', 'war', 'bertrand', 'Бертран Рыжий', 'капитан наёмников', 19, { redBonus: 2 }, '🟥 Набеги забирают +2🪙.', { off: true });
  ban('l', 'sci', 'eustace', 'Евстафий', 'хранитель карт', 21, { cycle: 1 }, 'Раз в ход: сбросьте карту из руки и возьмите новую.', { off: true });
  ban('g', 'sci', 'matilda', 'Регентша Матильда', 'наставница короля', 26, { hand: 2 }, '+2 карты в руку.', { off: true });
  ban('g', 'trade', 'ortensia', 'Ортензия', 'владычица гаваней', 27, { marketSwap: 1 }, 'Раз в ход: положите карту двора из руки (не Подать и не фамильную) в ряд рынка и возьмите взамен любую карту из этого ряда.', { off: true });
  ban('g', 'war', 'conrad', 'Коннетабль Конрад', 'предводитель войска', 26, { shield: 3 }, 'Нападения и шпионы против вас слабее на 3.', { off: true });

  // Наследники Домов (очередь 6) — по одному на Дом, у планшета с начала партии
  ban('l', 'trade', 'heir_deer', 'Леди Элинор', 'наследница Дома Оленя', 27, { freeEstateBuy: 1 }, 'Ярмарка: раз в ход владение можно купить, не тратя действие.', { heir: 'deer' });
  ban('l', 'sci', 'heir_owl', 'Аделард', 'наследник Дома Совы', 21, { lordUpkeep1: 1 }, 'Содержание ваших баронов и герцогов — по 1🪙.', { heir: 'owl' });
  ban('l', 'war', 'heir_wolf', 'Сэр Ульрик', 'наследник Дома Волка', 21, { siegeLoot: 2 }, 'Удачная осада — ещё +2🪙 с соперника.', { heir: 'wolf' });
  ban('l', 'war', 'heir_serpent', 'Дуглас', 'наследник Дома Змея', 21, { redIncome: 2 }, 'В начале хода +2🪙 за каждый ваш 🟥 Набег.', { heir: 'serpent' });
  ban('l', 'faith', 'heir_bear', 'Уна', 'наследница Дома Медведя', 21, { landIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваши 🟦 Земли.', { heir: 'bear' });
  ban('l', 'trade', 'heir_lion', 'Леонора', 'наследница Дома Льва', 21, { allyAll: 1 }, 'Свита срабатывает у всех ваших карт двора — даже у первой за ход.', { heir: 'lion' });
  ban('l', 'int', 'heir_rose', 'Леди Вивьен', 'наследница Дома Розы', 21, { spyGrow: 3 }, 'Каждый удачный шпионаж делает ваши следующие шпионажи сильнее на 1🔗 — до конца партии, до +3🔗.', { heir: 'rose' });
  ban('l', 'faith', 'heir_sun', 'Элиан', 'наследник Дома Солнца', 21, { stageDawn: 1 }, 'В начале хода +1🪙 за каждую ступень вашей веры (I–III).', { heir: 'sun' });

  // ---- Странники (модуль «Странники», 11.2): свой ряд из 3; нанять — действие; у игрока не больше 2; для победы не считаются;
  // содержание по силе 1 / 2 / 4🪙 (решение владельца); не хватило на содержание — странник уходит обратно в свою колоду
  const wand = (id, name, title, cost, upkeep, mods, text, o = {}) => ban('w', 'wand', id, name, title, cost, mods, text, { ...o, upkeep, needs: o.needs ? o.needs.split('|').map(x => 'wand&' + x).join('|') : 'wand' });
  wand('w_minstrel', 'Менестрель', 'певец при дворах', 10, 1, {}, 'Соперник нанял знамя — возьмите карту и +1🪙.', { on: { ev: 'oppHire' }, fx: [['draw', 1], ['gold', 1]] });
  wand('w_jester', 'Шут', 'смеётся над королями', 10, 1, {}, 'Соперник выбросил дубль — возьмите у него 3🪙.', { on: { ev: 'oppRoll', dice: 'dbl' }, fx: [['ambush', 3]] });
  wand('w_monk', 'Беглый монах', 'оставил обитель', 10, 1, { cycle: 1, cycleTrash: 1 }, 'Раз в ход: уберите из игры карту из руки и возьмите новую.');
  wand('w_scribe', 'Бродячий книжник', 'носит всё с собой', 10, 1, { cycle: 1 }, 'Раз в ход: сбросьте карту из руки и возьмите новую.');
  wand('w_fortune', 'Гадалка', 'читает судьбу по костям', 12, 1, { rerollOne: 1 }, 'Раз в ход: перебросьте один кубик.');
  wand('w_oracle', 'Слепая прорицательница', 'видит выпавшее заранее', 12, 1, {}, 'Любой игрок бросил: оба кубика чётные или оба нечётные — вам +2🪙.', { on: { ev: 'anyRoll', dice: ['even', 'odd'] }, fx: [['gold', 2]] });
  wand('w_alchemist', 'Алхимик', 'ищет философский камень', 11, 2, {}, 'Ваш бросок с дублем — +6🪙.', { on: { ev: 'roll', dice: 'dbl' }, fx: [['gold', 6]] });
  wand('w_mercenary', 'Наёмный капитан', 'служит тому, кто платит', 11, 2, { redBonus: 2 }, '🟥 Набеги забирают +2🪙.');
  wand('w_smuggler', 'Контрабандист', 'знает тайные тропы', 14, 2, { marketDiscount: 2 }, 'Всё на рынке вам на 2🪙 дешевле.');
  wand('w_seafarer', 'Заморская купчиха', 'привозит диковины', 13, 2, { marketSwap: 1 }, 'Раз в ход: положите карту двора из руки в ряд рынка и возьмите взамен любую карту из этого ряда.');
  wand('w_hunter', 'Охотник за головами', 'идёт по следу', 11, 2, { spy: 2, spyWinGold: 3 }, 'Каждый ваш шпионаж +2🔗. Удачный шпионаж — ещё 3🪙 с цели.', { needs: 'spy' });
  wand('w_pilgrim', 'Пилигрим', 'идёт к святыням', 12, 2, { idleGold: 4, idleDraw: 1 }, 'Закончили ход, ничего не купив и не наняв, — +4🪙 и карта.');
  wand('w_knight', 'Странствующий рыцарь', 'ищет славы', 12, 4, { siege: 4, siegeWinGold: 3 }, 'Каждое ваше нападение +4⚔️. Удачная осада — ещё +3🪙.', { needs: 'sieges' });
  wand('w_cartographer', 'Картограф', 'чертит земли королевства', 14, 4, { hand: 2 }, '+2 карты в руку.');

  // ---------- Веры ----------
  // 8 вер, по две на направление ⚖️ 📜 ⚔️ 🔗. В партии — 4: по одной случайной каждого направления.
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
    seer: { name: 'Око Провидца', icon: '👁', dir: 'sci',
      mods: { rerollOne: 1 }, mods2: { doubleDraw: 2 }, mods3: { extraTurn: 1 },
      text: 'Раз в ход можно перебросить один из кубиков.', text2: 'Выпал дубль на двух кубиках — возьмите 2 карты.', text3: 'Выпал дубль на двух кубиках — сделайте ещё один ход.',
      rite: { name: 'Видение', cost: { gold: 1 }, fx: [['reroll', 1], ['draw', 1]] }, oath: 'no_retire', oathText: 'Нельзя делать Отставку.',
      cards: ['fortune', 'dream'] },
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
      text: 'Вассалы вам на 2🪙 дешевле.', text2: 'Чужие 🟥 Набеги забирают у вас на 1🪙 меньше.', text3: 'В начале хода +1🪙 за каждые 2 ваших знамени.',
      rite: { name: 'Клятва верности', cost: {}, fx: [['regDiscount', 3]] }, oath: 'no_renounce', oathText: 'Отречься от этой веры нельзя.',
      cards: ['orderbanner', 'ordershield'] },
    shade: { name: 'Тихая Тень', icon: '🌑', dir: 'int',
      mods: { buyToll: 1 }, mods2: { oppRegGold: 2 }, mods3: { tithe: 1 },
      text: 'Соперник купил что-то на рынке — вам +1🪙.', text2: 'Соперник нанял знамя — вам +2🪙.', text3: 'В начале хода возьмите 1🪙 у самого богатого соперника.',
      rite: { name: 'Шёпот', cost: {}, fx: [['levy', 1]] }, oath: 'hire_war', oathText: 'Нельзя нанимать вассалов и баронов Войны ⚔️.',
      cards: ['doublegame', 'intercept'] },
    cathedral: { name: 'Собор Единого', icon: '⛪', dir: 'int',
      mods: { startGold: 2 }, mods2: { courtCheap: 1 }, mods3: { infidelTithe: 1 },
      text: '+2🪙 в начале хода.', text2: 'Карты двора на рынке вам на 1🪙 дешевле.', text3: 'В начале хода самый богатый соперник другой веры или без веры платит вам 1🪙.',
      rite: { name: 'Месса', cost: {}, fx: [['stageGold', 1]] }, oath: 'oneDie', oathText: 'Бросайте только один кубик.',
      cards: ['relics', 'procession'] },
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
    seer_a: { faith: 'seer', name: 'Бдение', steps: [
      { k: 'trash', what: 'estate', t: 'Уберите из игры одно своё владение.' },
      { k: 'have', what: 'faith', n: 4, t: 'У вас 🕯4.' },
      { k: 'deed', what: 'double', n: 1, t: 'Выбросьте дубль на двух кубиках.' },
      { k: 'abst', what: 'twoDice', n: 3, t: '3 своих хода подряд бросайте один кубик.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Перст судьбы', text: 'Раз в ход после броска поверните один кубик на любую грань. Дубль от поворота не считается.', mods: { setDie: 1 } } },
    seer_b: { faith: 'seer', name: 'Вещие сны', steps: [
      { k: 'trash', what: 'discard', n: 3, t: 'Уберите из игры 3 карты из своего сброса.' },
      { k: 'have', what: 'banDir', dir: 'sci', n: 3, t: 'У вас 3 знамени 📜.' },
      { k: 'deed', what: 'rollGold', n: 6, t: 'Получите 6🪙 дохода за один свой бросок.' },
      { k: 'abst', what: 'buyEstate', n: 3, t: '3 своих хода подряд не покупайте владений.' },
      { k: 'alms', what: 'poor', n: 4, t: 'Отдайте 4🪙 самому бедному сопернику.' }],
      miracle: { name: 'Ясновидение', text: 'Верхние карты колод владений, двора и знамён открыты для вас: их можно купить или нанять, как карты из ряда.', mods: { deckTop: 1 } } },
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
      { k: 'deed', what: 'hireLord', n: 1, t: 'Наймите барона.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Верность до гроба', text: 'Содержание каждого вашего барона и герцога — 1🪙.', mods: { upkeepOne: 1 } } },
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
    cathedral_a: { faith: 'cathedral', name: 'Освящение собора', steps: [
      { k: 'trash', what: 'court', min: 3, t: 'Уберите из игры карту двора ценой от 3🪙 из руки.' },
      { k: 'have', what: 'gold', n: 20, t: 'В казне 20🪙.' },
      { k: 'deed', what: 'buyCourt', n: 1, t: 'Купите карту двора.' },
      { k: 'abst', what: 'attack', n: 3, t: '3 своих хода подряд не нападайте и не шпионьте.' },
      { k: 'alms', what: 'each', n: 3, t: 'Отдайте каждому сопернику по 3🪙.' }],
      miracle: { name: 'Благодать', text: 'Раз в ход — второе действие за 3🪙.', mods: { cheapAction: 1 } } },
    cathedral_b: { faith: 'cathedral', name: 'Великий пост', steps: [
      { k: 'trash', what: 'hand', n: 2, t: 'Уберите из игры 2 карты из руки.' },
      { k: 'have', what: 'faith', n: 5, t: 'У вас 🕯5.' },
      { k: 'deed', what: 'rite', n: 3, t: 'Проведите обряд «Месса» 3 раза.' },
      { k: 'abst', what: 'market', n: 3, t: '3 своих хода подряд ничего не покупайте на рынке.' },
      { k: 'alms', what: 'poor', n: 5, t: 'Отдайте 5🪙 самому бедному сопернику.' }],
      miracle: { name: 'Благовест', text: 'В начале хода ваши 🟦 Земли приносят доход.', mods: { landDawn: 1 } } },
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
      case 'envyGold': return `+${a}🪙 за каждое знамя, на которое вы отстаёте от лидера`;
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
      case 'siege': if (RULES.siegeRuin) return `Осада (+${a}⚔️): победа — его владение на ваш выбор в руинах, +${RULES.siegeGold}🪙 с соперника`;
        return `Захват (+${a}⚔️): победа — возьмите любое его владение до ${RULES.siegeLoot}🪙 (оно в руинах)`;
      case 'raze': if (RULES.siegeRuin) return `Осада (+${a}⚔️): победа — его владение на ваш выбор${c === 'wall' ? ' и Каменная стена' : ''} в руинах, +${RULES.siegeGold}🪙 с соперника${c === 'nowalls' ? '; стены цели не в счёт' : ''}`;
        return `Разрушение (+${a}⚔️): победа — его владение на ваш выбор${b >= 99 ? '' : ` до ${b}🪙`} ${c === 'wall' ? 'и одна стена разрушаются' : 'разрушается'}${c === 'nowalls' ? '; стены цели не в счёт' : ''}`;
      case 'spy':
        if (b === 'steal') return `Шпионаж (+${a}🔗): удача — украдите ${c}🪙`;
        if (b === 'sabotage') return `Шпионаж (+${a}🔗): удача — сорвите его замысел или прогоните придворного`;
        if (b === 'estate') return `Шпионаж (+${a}🔗): удача — его владение на ваш выбор до ${c}🪙 — ваше`;
        if (b === 'grab') return `Шпионаж (+${a}🔗): удача — заберите карту из его сброса себе в сброс`;
        if (b === 'burn') return `Шпионаж (+${a}🔗): удача — сожгите ${c} ${plural(c, 'карту', 'карты', 'карт')} из его сброса`;
        if (b === 'poach') return `Шпионаж (+${a}🔗): удача — его вассал на ваш выбор — ваш; ${RULES.poachHalf ? 'половину цены с карты — в банк' : 'заплатите ему цену с карты'}`;
        if (b === 'lock') return `Шпионаж (+${a}🔗): удача — в свой следующий ход он не нанимает знамён`;
        if (b === 'tax') return `Шпионаж (+${a}🔗): удача — он отдаёт в банк ${c}🪙 за каждое своё знамя`;
        if (b === 'distract') return `Шпионаж (+${a}🔗): удача — его барон на ваш выбор не действует до конца его следующего хода`;
        if (b === 'riot') return `Шпионаж (+${a}🔗): удача — в его следующий ход содержание его герцогов на ${c}🪙 дороже`;
        if (b === 'arson') return `Шпионаж (+${a}🔗): удача — соперник теряет ${c}🪙`;
        if (b === 'denounce') return `Шпионаж (+${a}🔗): удача — соперник сбрасывает ${c} ${plural(c, 'случайную карту', 'случайные карты', 'случайных карт')} из руки`;
        if (b === 'slander') return `Шпионаж (+${a}🔗): удача — в свой следующий ход он не покупает карты двора`;
        if (b === 'feast') return `Шпионаж (+${a}🔗): удача — он сбрасывает случайную карту из руки и теряет ${c}🪙`;
        return 'Шпионаж';
      case 'trash': return `уберите из игры до ${a} ${plural(a, 'карты', 'карт', 'карт')} из руки`;
      case 'trashDiscard': return `уберите из игры до ${a} ${plural(a, 'карты', 'карт', 'карт')} из своего сброса`;
      case 'trashGold': return `уберите из игры до ${a} ${plural(a, 'карты', 'карт', 'карт')} из руки, +${b}🪙 за каждую`;
      case 'board': return `возьмите ${a}🪙 у самого богатого соперника, если ваша ⚔️ не меньше его (иначе 1🪙)`;
      case 'ambush': return `+${a}🪙 у того, кто его запустил (свой бросок или покупка — из банка)`;
      case 'ruinBought': return 'купленное соперником владение — сразу в руинах';
      case 'fire': return `ваши ${a === 'craft' ? '🟩 Ремёсла' : a === 'land' ? '🟦 Земли' : a} приносят доход прямо сейчас`;
      case 'echo': return 'повторите эффект последней карты двора, сыгранной вами в этот ход';
      case 'siegeGold': return `каждая ваша удачная осада в этот ход — ещё +${a}🪙 с соперника`;
      case 'spyGold': return `каждый ваш удачный шпионаж в этот ход — ещё +${a}🪙 с соперника`;
      case 'again': return 'первый эффект карты — ещё раз';
      case 'snatch': return 'возьмите карту из сброса соперника себе в руку';
      case 'goldPerBanner': return `+${a}🪙 за каждое ваше знамя`;
      case 'shield': return 'до вашего следующего хода чужие 🟥 Набеги у вас ничего не забирают';
      case 'fetchOne': return 'возьмите карту из своего сброса в руку — не сыгранную в этот ход';
      case 'levy': return `возьмите ${a}🪙 у самого богатого соперника`;
      // v10.22: фамильные карты Домов
      case 'goldPerEstate': return `+${a}🪙 за каждое ваше владение`;
      case 'swapEstate': return 'обменяйте своё владение на владение из ряда рынка; новое дороже — доплатите разницу';
      case 'drawPerSym': return `возьмите по карте за каждые ${b} ваших ${SYM[a]}`;
      case 'ownRoll': return 'бросьте кубики ещё раз — этот бросок только для вас: срабатывают ваши владения, у соперников — ничего';
      case 'goldPerCapture': return RULES.siegeRuin ? `+${a}🪙 за каждую вашу удачную осаду за партию (пока ни одной — +${b}🪙)` : `+${a}🪙 за каждое владение, захваченное вами за партию (пока ни одного — +${b}🪙)`;
      case 'raidNow': return a ? `каждый ваш 🟥 Набег прямо сейчас забирает у каждого соперника ${a}🪙` : 'ваши 🟥 Набеги срабатывают прямо сейчас — у каждого соперника';
      case 'landUp': return `одна ваша 🟦 Земля до конца партии приносит на ${a}🪙 больше`;
      case 'sleep': return `до броска: в этот ход не бросайте кубики — вместо этого +${a}🪙 за каждую вашу 🟦 Землю`;
      case 'goldPerPlay': return `+${a}🪙 за каждую карту, сыгранную вами в этот ход (и эту тоже)`;
      case 'swapHand': return 'ваша карта из руки — на случайную из руки соперника';
      case 'drawPerStage': return `возьмите ${cards(a)}; есть вера — ещё по карте за каждую её ступень`;
      case 'truce': return `🧱 Стены +${a || 10} до вашего следующего хода`;
      case 'unseat': return 'опала: отправьте одного придворного соперника в его сброс';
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
    lords: { hidden: true, name: 'Бароны', short: 'Бароны', icon: '👑', desc: 'Ряд из 3 баронов и Наследник Дома: сильные свойства. Для победы — ещё 4 барона.' },
    great: { hidden: true, name: 'Герцоги', short: 'Герцоги', icon: '🧭', desc: 'Ряд из 3 герцогов: власть над столом, но содержание каждый ход. Для победы — ещё 2.' },
    faith: { name: 'Вера', short: 'Вера', icon: '🕯', desc: '8 вер, в партии — 4: по одной каждого направления. Принимают бесплатно, когда хватает значков. У каждой — три ступени блага, обряд, обет и две карты веры для того, кто примет её первым.' },
    plots: { member: 'court', hidden: true, name: 'Замыслы', short: 'Двор', icon: '🪑', ownIcon: '⏳', desc: 'Карты с ⏳ и замыслом можно отложить рубашкой вверх ради усиленного эффекта.' },
    seats: { member: 'court', hidden: true, name: 'Придворные', short: 'Двор', icon: '🪑', ownIcon: '🪑', desc: 'Карту можно не сыграть, а посадить ко двору ради постоянного свойства. Мест: 2 + 1 за каждого барона.' },
    unions: { hidden: true, name: 'Союзы провинций', short: 'Союзы', icon: '🏔', desc: 'Каждые 3 владения провинции — союз: 2 значка и золото сразу.' },
    balance: { hidden: true, name: 'Зависть и поддержка', short: 'Баланс', icon: '🫱', desc: 'Лидер по знамёнам платит, отстающие получают золото.' },
    // v10.25 (решение владельца): «Вражда» разделена на четыре модуля — Осады, Шпионаж, Беды, Твердыни
    sieges: { name: 'Осады', short: 'Осады', icon: '⚔️', desc: 'Нападения на владения: победа — владение соперника в руинах и 2🪙 с него. Защита — 🧱 Стены.' },
    spy: { name: 'Шпионаж', short: 'Шпионаж', icon: '🗝', desc: 'Кража, вымогательство, переманивание вассалов, запрет найма. Бросок «🔗 против стражи», откуп.' },
    bad: { name: 'Беды', short: 'Беды', icon: '⬛', desc: '8 проклятий в колоде владений и 4 козни в колоде двора: открылись на рынке — один раз бьют того, чей ход, и уходят из игры. Чёрные знамёна.' },
    holds: { name: 'Твердыни', short: 'Твердыни', icon: '🟪', desc: 'Ряд 🟪 твердынь: на вашем броске каждая забирает золото у самого богатого соперника.' },
    // объединённые модули: включаются целиком, внутри — правила двух прежних
    // 11.0: «Придворные» убраны — в модуле остались замыслы
    // 11.2, очередь 3: странники — свой ряд из 3, наём за действие, не больше 2 у игрока, для победы не считаются
    wand: { name: 'Странники', short: 'Странники', icon: '🥾', desc: 'Ряд из 3 странников: наём — действие, у вас не больше 2. Каждому — своё содержание 1–4🪙; не заплатили — уходит. Для победы не считаются.' },
    court: { group: ['plots'], name: 'Замыслы', short: 'Замыслы', icon: '⏳', desc: 'Карту двора с ⏳ или замыслом можно не сыграть, а отложить рубашкой вверх ради сильного эффекта: ⏳ подготовка — в начале вашего следующего хода, замысел — на бросок (дубль, оба чётные, оба нечётные, соседние числа) или покупку соперника.' },
  };
  const MODULE_KEYS = Object.keys(MODULES).filter(k => !MODULES[k].group); // внутренние ключи правил
  // модули на выбор: бароны теперь в основе, «Баланс» убран (его заменил догоняющий наём)
  const MODULE_PICK = ['faith', 'sieges', 'spy', 'bad', 'court', 'wand']; // 11.0: Твердыни убраны; 11.2: + Странники // модули на выбор (Союзы убраны; герцоги — это длина партии)
  // длина партии: короткая — только вассалы, средняя — + бароны, длинная — + герцоги
  const LENGTHS = {
    short: { name: 'Короткая', mods: [], desc: 'Только вассалы, каждый — 1🪙 содержания в ход. Цель — 6 вассалов, около 10 кругов.' },
    medium: { name: 'Средняя', mods: ['lords'], desc: 'Вассалы и бароны. Цель — 6 вассалов и 4 барона, около 15 кругов. Содержание в ход: вассал 1🪙, барон 2🪙.' },
    long: { name: 'Длинная', mods: ['lords', 'great'], desc: 'Ещё и герцоги: цель — 6 вассалов, 4 барона и 2 герцога, около 28 кругов. Герцог — 4🪙 содержания в ход.' },
  };
  const modMembers = (k) => (MODULES[k] && MODULES[k].group) || [k];
  const PRESETS = {
    intro: { name: 'Знакомство', desc: 'Первая партия: владения, карты двора и вассалы, цель — 6 вассалов. Вдвоём берите Оленей и Львов — это равная пара.', modules: [] },
    basic: { name: 'Базовая', desc: 'Владения, карты двора, вассалы и бароны. Цель — 6 вассалов и 4 барона.', modules: ['lords'] },
    full: { name: 'Полная', desc: 'Все правила. Цель — 6 вассалов, 4 барона и 2 герцога.', modules: MODULE_KEYS.filter(k => k !== 'balance' && k !== 'unions' && !RULES.off11.includes(k)) },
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
  for (const id in COURT) if (COURT[id].faith) NEEDS.court[id] = 'faith';
  Object.assign(NEEDS.court, { tollkeeper: 'plots', reseller: 'plots', lender: 'plots', firebugs: 'plots', eavesdrop: 'plots', dicer: 'plots', tallyman: 'plots', almoner: 'plots', ambushers: 'plots', sin_pride: 'faith', sin_greed: 'faith', sin_wrath: 'faith', sin_envy: 'faith', sin_gluttony: 'faith', sin_sloth: 'faith', sin_lust: 'faith', arson: 'bad', denounce: 'bad', slander: 'bad', poisonfeast: 'bad', courtesan: 'spy', agitator: 'spy', torchman: 'spy', trebuchet: 'sieges', dreamer: 'seats', astrologer: 'seats', chronicler: 'seats',
    chamberlain: 'seats', revels: 'seats', augur: 'seats', gatekeeper: 'seats', huntsman: 'seats', cupbearer: 'seats', confessor: 'seats', gossip: 'seats' });
  // 11.0: «Придворных» нет — их карты остаются обычными картами двора (основной эффект при розыгрыше)
  if (RULES.off11.includes('seats')) for (const id in NEEDS.court) if (NEEDS.court[id] === 'seats') delete NEEDS.court[id];
  // убранные карты — убрать и из списка зависимостей
  { const SRC = { court: COURT, estate: ESTATES, ban: BAN, house: HOUSES }; for (const k in SRC) for (const id in NEEDS[k] || {}) if (!SRC[k][id]) delete NEEDS[k][id]; }
  // имя знамени для журнала и подсказок: «Томас Хейл, смотритель дорог»
  const regName = (def) => (def.title ? `${def.name}, ${def.title}` : def.name);
  const tierOf = (id) => (BAN[id] ? BAN[id].tier : null);
  const heirOf = (h) => HOUSES[h] && HOUSES[h].heir;

  return { MODULES, MODULE_KEYS, MODULE_PICK, LENGTHS, modMembers, PRESETS, NEEDS, regName, tierOf, heirOf, SYMS, SYM, SYM_NAME, DIRS, TIERS, RULES, PROV, ETYPE, ESTATES, ROLES, COURT, HOUSES, BAN, FAITHS, RITUALS, STEP_NAME, riteCostText, fxText, fxLine, estateText, perkText, numText, reqText, plural, cards, banners };
})();
if (typeof module !== 'undefined') module.exports = DATA;
