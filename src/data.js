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
  // 11.2: «лорд» → «лорд», «великий лорд» → «великий лорд» (ключи l и g прежние); w — странники (модуль «Странники»)
  const TIERS = { v: { name: 'Вассал', many: 'вассалов' }, l: { name: 'Лорд', many: 'лордов' }, g: { name: 'Великий лорд', many: 'великих лордов' }, w: { name: 'Странник', many: 'странников' } };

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
    vRow: 4, lRow: 3, gRow: 3,          // открытые ряды вассалов, лордов, великих лордов
    wRow: 3, wandMax: 4,                // 11.2: ряд странников из 3; 11.16: у игрока не больше 4 странников (было 2)
    needV: 8, needL: 4, needG: 4,       // 11.16: цель — 8 вассалов + 4 лорда + 4 великих лорда (было 6/4/2; без модуля его часть выпадает)
    discCap: { v: 0, l: 0, g: 0 },      // 11.2: скидки за значки направления нет — цены знамён пересчитаны
    supportGap: 2,
    supportGold: 1,
    maxRounds: 70,
    badCopies: 3,         // 11.26: копий каждой беды (проклятия, козни) — ровно 3 в каждой партии и в печатном наборе (решение владельца; до этого — выбор 1/2/3)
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
    provPer: 1, provCap: 3, // 11.6 (очередь 7, решение владельца 1А): бонус провинции — владение сработало: +1🪙 за каждое другое ваше владение той же провинции, не больше +3 (модуль «Союзы» убран)
    faithInGame: 4, faithStage2: 3, faithStage3: 5, renounceCost: 3, // 11.4: в партии 4 случайные веры из 10; ступени II и III — при 🕯3 и 🕯5; отречение −3🪙
    ritualCards: 5, ritualEstates: 5, ritualAlms: 20, // 11.4: ритуал — 5 карт ролей веры и 5 владений уходят из игры, самому бедному сопернику 20🪙 (цена лорда)
    basicStock: {},       // отдельного запаса «всегда в продаже» больше нет: Пашня, Пекарня и Каменная стена — обычные карты колоды владений
    // значки: у каждого своё правило (⚔️ — нападение, 🔗 — шпионаж и стража)
    tradeStep: 0,  /* 11.0: бонусы значков убраны; было 2 */         // ⚖️ Торг: каждые 2⚖️ — всё на рынке вам на 1🪙 дешевле
    sciStep: 0,  /* 11.0: бонусы значков убраны; было 4 */           // 📜 Знания: каждые 4📜 — +1 карта в руку
    faithStep: 0,  /* 11.0: бонусы значков убраны; было 2 */         // 🕯 Подаяния: каждые 2🕯 — +1🪙 в начале хода
    shiftCost: 2,         // Гадатель при дворе: сдвиг суммы броска на 1 стоит 2🪙
    bedaOnReveal: true,   // 11.3: проклятия и козни не покупаются — открылись на рынке, бьют один раз того, чей ход, и уходят из игры
    bedaDice: true,       // 11.24 (решение владельца): кого бьёт беда — кубик: все бросают, меньший получает, ничья среди меньших — переброс. Без покупателя раньше била того, чей ход (первого игрока в начале круга), с покупкой — покупателя
    // 11.3: условия грехов — Гордыня: у соперника знамён больше на 3; Алчность: за ход получили 15🪙; Чревоугодие: за ход сыграли 8 карт; Похоть: в сбросе соперника 6 карт
    sinPrideGap: 3, sinGreedGold: 15, sinGlutCards: 8, sinLustPile: 12, prideStep: 2, gluttonyHand: 2, envyFee: 2, // 11.32: Похоть — 12 карт (было 6): Змеи с «Грехами» 60→55%, Львы 41,5→50% (BALANCE 11.31)
    wrathLoot: 8, lustTake: 4, lustLow: 2, sinSummon: 7, // Гнев: сразу — владение до 8🪙; Похоть: до 4 карт из сброса соперника, итог броска до 2 — карта ему в колоду; все 7 грехов — призыв до 7 знамён
    spyBuyoff: 3,         // откуп от шпионажа до броска: 3🪙 за каждую 🔗 разницы сил (не меньше 3🪙)
    finishRound: true,    // кто-то собрал цель — круг доигрывается; побеждает тот, у кого цель выполнена в конце круга
  };

  const PROV = {
    N: { name: 'Север', gen: 'Севера', icon: '🏔', sym: 'war' },
    S: { name: 'Юг', gen: 'Юга', icon: '🌾', sym: 'trade' },
    E: { name: 'Восток', gen: 'Востока', icon: '🔮', sym: 'sci' },
    W: { name: 'Запад', gen: 'Запада', icon: '🌲', sym: 'int' },
  };

  const ETYPE = {
    land: { name: 'Земля', mark: '🟦', desc: 'Приносит доход в ход любого игрока' },
    craft: { name: 'Ремесло', mark: '🟩', desc: 'Приносит доход в ваш ход' },
    raid: { name: 'Набег', mark: '🟥', desc: 'Срабатывает в ход другого игрока: забирает золото у того, чей ход' },
    hold: { name: 'Твердыня', mark: '🟪', desc: 'Срабатывает в ваш ход: забирает золото у самого богатого соперника' },
    wall: { name: 'Укрепление', mark: '🧱', desc: 'Не срабатывает от кубика; защищает от осад и шпионажа' },
    bad: { name: 'Проклятие', mark: '⬛', desc: 'Беда: открылась на рынке — все бросают кубик, один раз бьёт того, у кого меньше, и уходит из игры' },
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
    // 11.6 (очередь 7, решение 2А): Востоку и Западу — по 2 владения, чтобы в каждой провинции было по 5 видов
    herbvillage: { name: 'Слобода знахарей', n: [2], t: 'land', inc: 1, cost: 1, p: 'E', copies: 3 },
    alchemy: { name: 'Алхимическая лаборатория', n: [7], t: 'craft', inc: 3, cost: 4, p: 'E', sym: 'sci', copies: 3 },
    lumbermill: { name: 'Лесопилка', n: [5], t: 'craft', inc: 2, cost: 2, p: 'W', copies: 3 },
    shipwood: { name: 'Корабельный лес', n: [8], t: 'land', inc: 2, cost: 3, p: 'W', copies: 3 },
    thieves: { name: 'Гильдия воров', n: [5], t: 'hold', inc: 2, cost: 7, p: 'W', copies: 4, mods: { redBonus: 1 }, ptext: 'ваши 🟥 Набеги забирают на 1🪙 больше' },
    embassy: { name: 'Посольство', n: [1, 2], t: 'hold', inc: 1, cost: 6, p: 'W', copies: 4, mods: { courtCheap: 1 }, ptext: 'карты двора вам на 1🪙 дешевле' },

    // проклятия (11.3): беды в колоде владений. Не покупаются: открылась в ряду — все бросают кубик, один раз бьёт того, у кого меньше (11.24; было: покупателя, иначе того, чей ход),
    // и уходит из игры; на её место — следующая карта. Открылась при раскладке — уходит без вреда.
    // bad — ключ эффекта в движке, badText — что делает (для журнала и подсказок)
    falsetax: { name: 'Самозваный мытарь', n: [], t: 'bad', bad: 'tax', inc: 0, cost: 2, copies: 1, badText: 'Отдайте в банк 1🪙 за каждое ваше 🟩 Ремесло.' },
    blight: { name: 'Неурожай', n: [], t: 'bad', bad: 'blight', inc: 0, cost: 2, copies: 1, badText: 'Ваша самая дорогая 🟦 Земля — в руинах.' },
    plaguehouse: { name: 'Чумная слобода', n: [], t: 'bad', bad: 'quarantine', inc: 0, cost: 2, copies: 1, badText: 'В следующий ход вы не покупаете владения.' },
    banditpost: { name: 'Разбойничий стан', n: [], t: 'bad', bad: 'bandits', inc: 0, cost: 2, copies: 1, badText: 'Каждый соперник по порядку хода забирает у вас 2🪙 (сколько есть).' },
    ashes: { name: 'Пепелище', n: [], t: 'bad', bad: 'walls', inc: 0, cost: 2, copies: 1, badText: 'Два ваших самых дешёвых владения (кроме Каменной стены) — в руинах.' }, // аудит: убрано мёртвое walls: -2 — беда у игрока не остаётся (11.3), стен не меняла, а в тексте давала «стены +-2»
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
    herbgarden: { name: 'Аптекарский огород', n: [1], t: 'land', inc: 2, cost: 1, p: 'E', house: 'owl' }, // 11.5: +2🪙 без карты (было +1🪙 и карта)
    scriptorium: { name: 'Скрипторий', n: [3], t: 'land', per: 'sci', perN: 1, cost: 2, p: 'E', house: 'owl' }, // v10.27: Земля (было Ремесло); 11.5: на 3, без карты (было 2–3 и карта)
    observatory: { name: 'Звездочётная башня', n: [9, 10], t: 'land', inc: 2, draw: 1, cost: 3, p: 'E', sym: 'sci', walls: 2, house: 'owl' }, // v10.27: Земля, 1 карта (было Ремесло, 2 карты); 11.5: на 9–10 (было 4–5)
    huntground: { name: 'Охотничьи угодья', n: [6, 8], t: 'land', inc: 3, cost: 1, p: 'N', house: 'wolf' }, // 11.5: +3🪙 (было +2)
    armory: { name: 'Оружейная', n: [8, 9, 10, 11], t: 'craft', per: 'war', perN: 1, temp: { war: 1 }, cost: 2, p: 'N', house: 'wolf' },
    wolfden: { name: 'Волчье логово', n: [4, 7], t: 'raid', inc: 4, cost: 3, p: 'N', house: 'wolf' }, // v10.27: без ⚔️; 11.5: забирает 4🪙 (было 3), Оружейная на 8–11 (было 9–11)
    fishvillage: { name: 'Рыбацкая деревня', n: [6], t: 'land', inc: 2, cost: 1, p: 'W', house: 'serpent' },
    privateer: { name: 'Верфь', n: [8, 9], t: 'craft', per: 'raid', perN: 1, cost: 2, p: 'W', house: 'serpent' },
    piratecove: { name: 'Пиратская бухта', n: [5, 7], t: 'raid', inc: 2, cost: 3, p: 'S', house: 'serpent' }, // v10.27: без ⚔️
    apiary: { name: 'Пасека', n: [1], t: 'land', inc: 1, cost: 1, p: 'W', house: 'bear' }, // v10.27: на 1 (было на 1 и 4)
    meadery: { name: 'Ягодная поляна', n: [2], t: 'land', inc: 1, cost: 2, p: 'W', house: 'bear' }, // v10.27: на 2 (было на 2 и 5)
    sacredgrove: { name: 'Священная роща', n: [3], t: 'land', inc: 0, cost: 3, p: 'W', sym: 'faith', walls: 2, house: 'bear' }, // 11.10: без +2🕯 до конца хода; 11.14: 🧱 2, как владения за 3🪙 у других Домов (очередь 14)
    royalgarden: { name: 'Королевский сад', n: [1], t: 'craft', inc: 1, fairCourt: 1, cost: 1, p: 'S', house: 'lion' },
    palacekitchen: { name: 'Дворцовая кухня', n: [3], // 11.6: на 3 (было 2–3)
      t: 'craft', per: 'hand', perN: 1, cost: 2, p: 'S', house: 'lion' },
    throneroom: { name: 'Тронный зал', n: [5, 6], t: 'land', inc: 2, courtDisc: 2, cost: 3, p: 'S', sym: 'trade', walls: 2, house: 'lion' }, // v10.27: Земля (было Ремесло)
    poisongarden: { name: 'Сад ядов', n: ['дубль'], dbl: true, t: 'land', inc: 5, cost: 1, p: 'N', house: 'rose' },
    whisperhouse: { name: 'Дом шёпота', n: [6, 7], t: 'craft', inc: 0, spy: [1, 'steal', 2], cost: 2, p: 'N', house: 'rose' },
    dovecote: { name: 'Голубятня', n: [8, 9], t: 'land', inc: 2, cost: 3, p: 'N', walls: 2, house: 'rose' }, // 11.17: без значка 🔗 и без +2🔗 при доходе (Роза 76%, очередь 16); v10.27: Земля (было Ремесло)
    sunfield: { name: 'Солнечная нива', n: [1], t: 'land', inc: 2, cost: 1, p: 'E', house: 'sun' }, // 11.11: доход 2 (было 1 и «с верой — дважды»)
    dawntemple: { name: 'Храм зари', n: [3], t: 'land', per: 'faith', perN: 1, temp: { faith: 1 }, cost: 2, p: 'E', house: 'sun' }, // v10.27: Земля (было Ремесло); 11.5: на 3 (было 2–3)
    belltower: { name: 'Колокольня', n: [9, 10], t: 'land', inc: 3, cost: 3, p: 'E', sym: 'faith', walls: 2, house: 'sun' }, // v10.27: Земля (было Ремесло); 11.5: на 9–10 (было 5–6); 11.11: доход 3 (было 2 и +1 за ступень веры)
    // 11.5 (очередь 6): Дом Быка — ремёсла, Дом Ворона — беды
    bull_tannery: { name: 'Дубильня', n: [3], t: 'craft', inc: 1, // 11.6: на 3, +1🪙 (было 2–3, +2🪙)
      cost: 1, p: 'N', house: 'bull' },
    bull_forge: { name: 'Горн мастеров', n: [4, 5], t: 'craft', per: 'craft', perN: 1, cost: 2, p: 'N', house: 'bull' },
    bull_guild: { name: 'Цеховой двор', n: [6, 8], t: 'land', inc: 2, cost: 3, p: 'N', sym: 'trade', walls: 2, house: 'bull' },
    raven_nest: { name: 'Воронье гнездо', n: [1, 2], t: 'land', inc: 2, cost: 1, p: 'W', house: 'raven' },
    raven_gallows: { name: 'Висельный холм', n: [3, 4, 5], t: 'raid', inc: 3, cost: 2, p: 'W', house: 'raven' },
    raven_tower: { name: 'Чёрная башня', n: [6, 8], t: 'land', inc: 3, temp: { int: 2 }, cost: 3, p: 'W', walls: 2, house: 'raven' }, // 11.10: без значка 🔗 (очередь 11, src/BALANCE.md)
  };

  const ROLES = {
    merchant: { name: 'Купец', icon: '⚖️' }, // 11.25: весы, как на картах и в остальных текстах (раньше в списке «Свита» у Купца стояла монета)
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

    // 11.4.1 (просьба владельца): +2🪙 за каждую «Подать», сыгранную в этот ход до Сборщика (было +1🪙)
    collector: { name: 'Сборщик податей', role: 'merchant', cost: 2, fx: [['perPlayed', 'tax', 2]], plot: 'timed', pfx: [['gold', 5]] },
    spicer: { name: 'Торговец пряностями', role: 'merchant', cost: 2, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'even' }, pfx: [['gold', 6]] }, // 11.1: было 4 или 7
    guildmaster: { name: 'Старшина гильдии', role: 'merchant', cost: 7, fx: [['estateBuys', 1], ['discount', 2]] }, // 11.15: +1 действие — только на покупку владения (было — любое)

    scribe: { name: 'Писарь', role: 'scholar', cost: 1, fx: [['draw', 1], ['gold', 1]], plot: 'timed', pfx: [['draw', 3]] },
    archivist: { name: 'Хранитель свитков', role: 'scholar', cost: 3, fx: [['draw', 1], ['gold', 2]], plot: 'timed', pfx: [['draw', 3]] },
    inventor: { name: 'Зодчий', role: 'scholar', cost: 4, fx: [['regDiscount', 4]], plot: 'timed', pfx: [['regDiscount', 6]] },

    sappers: { name: 'Подкопщики', role: 'knight', cost: 2, fx: [['siege', 2]], plot: 'on', pon: { ev: 'anyRoll', dice: 'odd' }, pfx: [['ambush', 3]] }, // 11.1: было 3 или 10 — 4🪙
    siegeband: { name: 'Осадный отряд', role: 'knight', cost: 4, fx: [['siege', 3]], plot: 'timed', pfx: [['siege', 5]] },

    blackmailer: { name: 'Вымогатель', role: 'spy', cost: 5, fx: [['spy', 3, 'estate', 4], ['draw', 1]], plot: 'timed', pfx: [['spy', 5, 'estate', 6]] }, // 11.9: +1 карта у 4 шпионов «Шпионажа» (Лев с ними выигрывал 37%)

    // ---------- Осадные орудия: Разрушение — владение соперника уходит из игры навсегда ----------
    ram: { name: 'Таран', role: 'knight', cost: 3, fx: [['raze', 2, 3, 'wall']], plot: 'on', pon: { ev: 'anyRoll', dice: 'adj' }, pfx: [['raze', 3, 3]] }, // 11.1: было 4 или 10
    trebuchet: { name: 'Требушет', role: 'knight', cost: 6, fx: [['raze', 4, 99]], plot: 'timed', pfx: [['raze', 6, 99]], copies: 1 },

    // ---------- новые шпионы ----------
    recruiter: { name: 'Вербовщик', role: 'spy', cost: 5, fx: [['spy', 5, 'poach', 1], ['draw', 1]], copies: 2, plot: 'timed', pfx: [['spy', 5, 'steal', 4]] },
    // 11.1, очередь 2: карты-замыслы (модуль «Замыслы»). Сыграть — слабо; отложить — сработает на бросок или покупку
    // 11.9: у кого при розыгрыше не было карты — теперь +1 карта (иначе они рвали цепочку розыгрыша, и Лев с «Замыслами» выигрывал 34%)
    tollkeeper: { name: 'Мытник', role: 'merchant', cost: 3, plotCard: true, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'estate' }, pfx: [['ambush', 3]] },
    reseller: { name: 'Перекупщик', role: 'merchant', cost: 4, plotCard: true, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'court' }, pfx: [['gold', 4], ['draw', 1]] },
    lender: { name: 'Ростовщик', role: 'merchant', cost: 2, plotCard: true, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'buy', what: 'estate' }, pfx: [['gold', 3], ['draw', 1]] },
    firebugs: { name: 'Поджигатели', role: 'spy', cost: 5, plotCard: true, fx: [['gold', 1], ['draw', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'estate' }, pfx: [['ruinBought']] },
    eavesdrop: { name: 'Осведомитель', role: 'spy', cost: 3, plotCard: true, fx: [['draw', 1], ['gold', 1]], plot: 'on', pon: { ev: 'oppBuy', what: 'court' }, pfx: [['ambush', 2], ['draw', 1]] },
    dicer: { name: 'Игрок в кости', role: 'spy', cost: 2, plotCard: true, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'adj' }, pfx: [['ambush', 2]] },
    tallyman: { name: 'Счетовод', role: 'scholar', cost: 3, plotCard: true, fx: [['draw', 1], ['gold', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'even' }, pfx: [['draw', 2], ['gold', 1]] },
    almoner: { name: 'Сборщик милостыни', role: 'priest', cost: 3, plotCard: true, fx: [['gold', 2], ['draw', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'odd' }, pfx: [['gold', 3], ['draw', 1]] },
    ambushers: { name: 'Засадный отряд', role: 'knight', cost: 3, plotCard: true, fx: [['temp', 'war', 2], ['gold', 1], ['draw', 1]], plot: 'on', pon: { ev: 'anyRoll', dice: 'dbl' }, pfx: [['ambush', 4]] },
    courtesan: { name: 'Куртизанка', role: 'spy', cost: 3, fx: [['spy', 4, 'lock', 1], ['draw', 1]], copies: 2 },
    agitator: { name: 'Смутьян', role: 'spy', cost: 3, fx: [['spy', 4, 'tax', 1], ['draw', 1]], copies: 2 },

    // ---------- козни (11.3, модуль «Беды»): лежат в колоде двора по одной, не покупаются.
    // Открылись в ряду двора — все бросают кубик, бьют того, у кого меньше (badText), и уходят из игры; без броска шпионажа
    arson: { name: 'Поджог', role: null, cost: 1, scheme: 'arson', copies: 1, fx: [], badText: 'Ваше самое дорогое владение — в руинах.' },
    denounce: { name: 'Донос', role: null, cost: 2, scheme: 'denounce', copies: 1, fx: [], badText: 'Свойства вашего самого дорогого знамени не действуют до конца вашего следующего хода.' },
    slander: { name: 'Клевета', role: null, cost: 1, scheme: 'slander', copies: 1, fx: [], badText: 'В следующий ход у вас на одно действие меньше.' },
    poisonfeast: { name: 'Отравленный пир', role: null, cost: 2, scheme: 'feast', copies: 1, fx: [], badText: 'В следующий ход в руке на 2 карты меньше: в начале хода сбросьте 2 карты.' },

    // ---------- грехи (11.3, модуль «Вера»): по одному, лежат открыто рядом с рынком (S.sinPool).
    // Выполнено у кого-то условие (cond) — грех замешивается в колоду двора; из ряда двора его берёт только тот, у кого условие выполнено: 0🪙, без действия.
    // Взяли — «Сейчас» (now) один раз, потом грех замешивается в колоду взявшего. Сыграли из руки — fx (play). Наказание (pen) — пока грех ваш:
    // в колоде, руке, сбросе или сыгран. Отставка грех не убирает; убрать — только «уберите из игры», и он возвращается в открытые грехи
    sin_pride: { name: 'Гордыня', role: null, cost: 0, sin: 'pride', copies: 1, fx: [['gold', 2]], cond: 'у соперника знамён хотя бы на 3 больше, чем у вас', now: 'наймите любое знамя из рядов бесплатно и без действия', pen: 'в начале хода — в банк 1🪙 за каждые 2 ваших знамени' },
    sin_greed: { name: 'Алчность', role: null, cost: 0, sin: 'greed', copies: 1, fx: [['gold', 2]], cond: 'за этот ход вы получили 15🪙 и больше', now: 'удвойте своё золото', pen: 'в начале хода — в банк 1🪙 за каждые 5🪙 вашего золота' },
    sin_wrath: { name: 'Гнев', role: null, cost: 0, sin: 'wrath', copies: 1, fx: [['temp', 'war', 2]], cond: 'с вашего прошлого хода соперник или беда отправили ваше владение в руины или забрали у вас золото', now: 'заберите целое владение соперника ценой до 8🪙', pen: 'чужие 🟥 Набеги срабатывают на вас ещё раз' },
    sin_envy: { name: 'Зависть', role: null, cost: 0, sin: 'envy', copies: 1, fx: [['envyGold', 1]], cond: 'с вашего прошлого хода соперник нанял лорда или великого лорда', now: 'заберите у лидера любое знамя, даже великого лорда', pen: 'соперник нанял знамя — 2🪙 в банк; догоняющего найма нет' },
    sin_gluttony: { name: 'Чревоугодие', role: null, cost: 0, sin: 'gluttony', copies: 1, fx: [['draw', 1]], cond: 'за этот ход вы сыграли 8 карт и больше', now: 'возьмите в руку всю свою колоду', pen: 'в руке на 2 карты меньше' },
    sin_sloth: { name: 'Лень', role: null, cost: 0, sin: 'sloth', copies: 1, fx: [['reroll', 1]], cond: 'ваш прошлый ход прошёл без покупок и найма', now: 'после этого хода — ещё один полный ход, и в нём +1 действие', pen: 'бросайте только один кубик' },
    sin_lust: { name: 'Похоть', role: null, cost: 0, sin: 'lust', copies: 1, fx: [['draw', 1]], cond: 'в сбросе соперника 12 карт и больше', now: 'возьмите в руку до 4 карт из сброса соперника', pen: 'итог вашего броска 1–\u20602 — следующий за вами игрок вслепую берёт вашу карту себе в колоду: из руки или сброса, решаете вы' },

    // ---------- Жрецы (направление «Вера»): Реликварий на рынке; карты вер — ниже ----------
    reliquary: { name: 'Реликварий', role: 'priest', cost: 4, fx: [['goldPerSym', 'faith', 1, 99]], plot: 'timed', pfx: [['goldPerSym', 'faith', 2, 99]] },
    // ---------- карты вер (11.4): по 2 у каждой веры, на рынок не идут — их замешивает в колоду тот, кто первым принял веру.
    // Роль — одна из ролей ритуала веры: карты веры идут в счёт ритуала
    orderbanner: { name: 'Знамя Завета', role: 'knight', cost: 0, faith: 'blade', copies: 1, fx: [['goldPerSym', 'war', 1]] },
    ordershield: { name: 'Щит Завета', role: 'knight', cost: 0, faith: 'blade', copies: 1, fx: [['siege', 3]] },
    reaper: { name: 'Жница', role: 'priest', cost: 0, faith: 'grain', copies: 1, fx: [['goldPerLand', 1]] },
    miller: { name: 'Мельник', role: 'merchant', cost: 0, faith: 'grain', copies: 1, fx: [['gold', 1], ['draw', 1]] },
    forge: { name: 'Оружейник', role: 'knight', cost: 0, faith: 'flame', copies: 1, fx: [['temp', 'war', 2], ['gold', 2]] },
    wake: { name: 'Тигель', role: 'merchant', cost: 0, faith: 'flame', copies: 1, fx: [['fire', 'craft']] },
    tempter: { name: 'Искуситель', role: 'spy', cost: 0, faith: 'chalice', copies: 1, fx: [['draw', 1], ['goldPerSin', 1]] },
    redmass: { name: 'Алая месса', role: 'merchant', cost: 0, faith: 'chalice', copies: 1, fx: [['gold', 2], ['goldPerSin', 1]] },
    cauldron: { name: 'Котёл зелий', role: 'priest', cost: 0, faith: 'coven', copies: 1, fx: [['temp', 'int', 2], ['draw', 1]] },
    voodoo: { name: 'Кукла-вольт', role: 'spy', cost: 0, faith: 'coven', copies: 1, fx: [['levy', 2]] },
    copyist: { name: 'Переписчик', role: 'scholar', cost: 0, faith: 'star', copies: 1, fx: [['draw', 1], ['gold', 2]] },
    magister: { name: 'Магистр', role: 'scholar', cost: 0, faith: 'star', copies: 1, fx: [['regDiscount', 4], ['draw', 1]] },
    breadgiver: { name: 'Хлеботорговец', role: 'merchant', cost: 0, faith: 'harvest', copies: 1, fx: [['gold', 3]] },
    purse: { name: 'Тугой кошель', role: 'merchant', cost: 0, faith: 'harvest', copies: 1, fx: [['gold', 2], ['draw', 1]] },
    doublegame: { name: 'Двойная игра', role: 'spy', cost: 0, faith: 'shade', copies: 1, fx: [['echo']] },
    exposure: { name: 'Наводчик', role: 'spy', cost: 0, faith: 'shade', copies: 1, fx: [['spy', 3, 'steal', 3]] },
    relics: { name: 'Святые мощи', role: 'priest', cost: 0, faith: 'cathedral', copies: 1, fx: [['fetchOne'], ['gold', 1]] },
    procession: { name: 'Крестный ход', role: 'priest', cost: 0, faith: 'cathedral', copies: 1, fx: [['goldPerSym', 'faith', 1]] },
    shriver: { name: 'Канцлер', role: 'scholar', cost: 0, faith: 'order', copies: 1, fx: [['draw', 2]] },
    fortune: { name: 'Придворная гадалка', role: 'priest', cost: 0, faith: 'order', copies: 1, fx: [['draw', 1], ['gold', 2]] },

    // ---------- модуль «Придворные»: карту с блоком «При дворе» можно не сыграть, а посадить на место при дворе ----------
    // seat — постоянное свойство, пока карта сидит при дворе: { mods, prod }; stext — то же словами
    fairwarden: { name: 'Ярмарочный староста', role: 'merchant', cost: 3, fx: [['gold', 2], ['draw', 1]], seat: { mods: { marketDiscount: 1 } }, stext: 'Рынок вам на 1🪙 дешевле.' },
    dreamer: { name: 'Толкователь снов', role: 'scholar', cost: 4, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { dreamPeek: 2 } }, stext: 'Вещий сон: в начале хода посмотрите 2 верхние карты своей колоды — каждую оставьте сверху или положите под низ.' },
    astrologer: { name: 'Звездочёт', role: 'scholar', cost: 5, fx: [['reroll', 1], ['gold', 2]], seat: { mods: { extraTurn: 1 } }, stext: 'Ваш бросок: дубль на двух кубиках — сделайте ещё один ход.' },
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
    bookman: { name: 'Книжник', role: 'scholar', cost: 0, sig: true, fam: 'owl', fx: [['draw', 1], ['gold', 1]], seat: { mods: { lordIncome: 3 } }, stext: '+3🪙 в начале хода за каждого вашего лорда и великого лорда.' }, // v10.27: было +6🪙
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
    // 11.5: «Мудрость предков» и «Астролябия» ушли из колоды Совы (остались для старых сохранений)
    owl_quill: { name: 'Перо летописца', role: 'scholar', cost: 0, sig: true, fx: [['gold', 2]] },
    owl_atlas: { name: 'Звёздный атлас', role: 'scholar', cost: 0, sig: true, fx: [['gold', 1], ['reroll', 1]] },
    wolf_hunt: { name: 'Волчья охота', role: 'knight', cost: 0, sig: true, fx: [['siege', 2]] }, // v10.27: одно нападение +2⚔️ (было два по +1⚔️)
    wolf_trophy: { name: 'Трофеи', role: 'knight', cost: 0, sig: true, fx: [['goldPerCapture', 2, 1]] },
    serpent_board: { name: 'Абордаж', role: 'knight', cost: 0, sig: true, fx: [['goldPerRaid', 1], ['gold', 1]] }, // v10.22: из банка, как до 10.22 (решение владельца)
    serpent_raid: { name: 'Пиратский рейд', role: 'knight', cost: 0, sig: true, fx: [['raidNow', 1]] }, // каждый Набег — по 1🪙 с каждого соперника
    bear_honey: { name: 'Медовые соты', role: 'merchant', cost: 0, sig: true, fx: [['landUp', 1]] },
    bear_sleep: { name: 'Спячка', role: 'merchant', cost: 0, sig: true, fx: [['sleep', 2]], preRoll: true },
    lion_pride: { name: 'Прайд', role: 'merchant', cost: 0, sig: true, fx: [['goldPerRole', 1]] }, // 11.9: за каждую роль среди сыгранных (было — за каждую сыгранную карту: в Базовой Лев выигрывал 85%)
    lion_grace: { name: 'Королевская милость', role: 'merchant', cost: 0, sig: true, fx: [['draw', 1], ['gold', 1]] }, // 11.17: карта и +1🪙 (было «Ярмарка»: Лев покупал 15 карт двора за партию и выигрывал 71% — очередь 16)
    rose_whisper: { name: 'Шёпот розы', role: 'spy', cost: 0, sig: true, fx: [['spy', 2, 'handCard', 1]] },
    rose_swap: { name: 'Подмена', role: 'spy', cost: 0, sig: true, fx: [['swapHand']] },
    sun_dawn: { name: 'Восход', role: 'priest', cost: 0, sig: true, fx: [['draw', 1], ['gold', 1]] }, // 11.11: карта и +1🪙 (было +1🪙 за ступень веры) // 11.5: карта и +1🪙 за ступень (было карта и ещё по карте за ступень)
    sun_truce: { name: 'Святое перемирие', role: 'priest', cost: 0, sig: true, fx: [['truce', 1]] }, // 11.17: +1 (с новыми «Паломниками» Солнце — Волк было 73%, очередь 16); v10.26: 🧱 Стены +10 до своего хода (было — неприкосновенность); 11.14: +2 (Солнце — Волк было 87%, очередь 14)
    // 11.5: Дом Быка и Дом Ворона
    bull_hammer: { name: 'Молот и наковальня', role: 'knight', cost: 0, sig: true, fx: [['goldPerCraft', 1], ['temp', 'war', 1]] },
    bull_yoke: { name: 'Воловья упряжка', role: 'merchant', cost: 0, sig: true, fx: [['draw', 1], ['discount', 2]] },
    raven_omen: { name: 'Дурное знамение', role: 'spy', cost: 0, sig: true, fx: [['levy', 2], ['draw', 1]] }, // 11.17: 2🪙 (было 1🪙) — Ворон 30%, очередь 16
    raven_flock: { name: 'Стая воронов', role: 'spy', cost: 0, sig: true, fx: [['spy', 2, 'steal', 3]] }, // 11.10: крадёт 3🪙 (было 2)
  };

  // ---------- Дома ----------
  // dir — родное направление (планшет даёт 1 его значок); faith — вера Дома (её можно принять, имея на 1🕯 меньше);
  // estates — три стартовых владения Дома (Пашни и Пекарни на старте больше нет); heir — Наследник Дома (личный лорд); gold — добавка к стартовому золоту
  // act (11.5, очередь 6) — активная способность Дома: раз в ход, без траты действия, за cost🪙; fx — эффект, needs — нужный модуль, when — 'pre'/'post' броска
  const HOUSES = {
    deer: {
      name: 'Дом Оленя', short: 'Олени', gen: 'Оленей', dat: 'Оленям', sigil: '🦌', path: 'Торговля', dir: 'trade',
      about: 'Купцы и землевладельцы Юга. Герб — золотой олень.',
      ability: 'Купцы: всё на рынке вам на 1🪙 дешевле; в начале хода +1🪙 за каждые 2 ваших владения.',
      abilityMod: { great: 'Каждый великий лорд вам на 12🪙 дороже.' }, // 11.33: Полная + Длинная вдвоём — строка видна, когда в игре великие лорды
      mods: { marketDiscount: 1, estateGold: 1, greatCheap: -12 }, gold: 3, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); v10.27: ещё доход за владения
      act: { name: 'Караван', cost: 2, fx: [['goldPerEstate', 1]] }, // 11.11: 2🪙 (было 3) — очередь 12: способности Домов дешёвые, 1–2🪙
      deck: ['collector', 'deer_house', 'deer_swap'], estates: ['vineyard', 'exchange', 'fairsquare'], heir: 'heir_deer', courtier: 'seneschal',
    },
    owl: {
      name: 'Дом Совы', short: 'Совы', gen: 'Сов', dat: 'Совам', sigil: '🦉', path: 'Наука', dir: 'sci',
      about: 'Учёные Востока: архивы, звездочёты, расчёт. Герб — сова.',
      ability: 'Раз в ход можно перебросить кубики. Шпионы против вас слабее на 2.',
      abilityMod: { plots: 'Ваш сработавший замысел или подготовка — ещё +6🪙.', great: 'Каждый великий лорд вам на 2🪙 дешевле.' }, // 11.31: Сова в наборах с «Замыслами» 32–41% (в среднем 37%) → 43–52% (48%); «+1 место для замысла» не помогло (37%)
      mods: { reroll: 1, guard: 2, plotGold: 6, greatCheap: 2 }, gold: 1, // 11.33: plotGold 6 (было 4); свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.17: защита от шпионов — Роза — Сова было 92%, очередь 16
      act: { name: 'Учёный совет', cost: 2, fx: [['regDiscount', 4]] }, // 11.11: 2🪙 (было 3)
      // 11.5: «Перо летописца» и «Звёздный атлас» (было «Мудрость предков» и «Астролябия»)
      deck: ['collector', 'owl_quill', 'owl_atlas'], estates: ['herbgarden', 'scriptorium', 'observatory'], heir: 'heir_owl', courtier: 'bookman',
    },
    wolf: {
      name: 'Дом Волка', short: 'Волки', gen: 'Волков', dat: 'Волкам', sigil: '🐺', path: 'Война', dir: 'war',
      about: 'Северные лорды, живут войной. Герб — волк.',
      ability: 'Каждая ваша осада +3⚔️. Боевой клич: в начале хода +2⚔️ до конца хода. Чужие 🟥 Набеги забирают у вас на 1🪙 меньше.',
      abilityMod: { great: 'Каждая ваша осада ещё +1⚔️, боевой клич — ещё +1⚔️.' }, abilityWith: { great: 'Каждая ваша осада +4⚔️. Боевой клич: в начале хода +3⚔️ до конца хода. Чужие 🟥 Набеги забирают у вас на 1🪙 меньше.' }, // abilityWith (11.35) — в партии с этим модулем: сразу итоговые числа вместо «ещё +1» // 11.33: Полная + Длинная вдвоём — строка видна, когда в игре великие лорды
      mods: { siege: 3, warCry: 2, raidShield: 1 }, modsOn: { great: { siege: 1, warCry: 1 } }, gold: 6, // 11.33: свойства «с великими лордами» — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.14: raidShield 1 — Змей — Волк было 69% (очередь 14); // 11.5: боевой клич (решение владельца); 11.6: золото 6 (было 4); 11.9: нападение +3⚔️ (было +2), «Ночной набег» 1🪙 (было 2)
      act: { name: 'Разведка', cost: 1, fx: [['temp', 'war', 3]] }, // 11.11: +3⚔️ до конца хода (было «Ночной набег»: нападение +1⚔️)
      deck: ['collector', 'wolf_hunt', 'wolf_trophy'], estates: ['huntground', 'armory', 'wolfden'], heir: 'heir_wolf', courtier: 'armsmaster',
    },
    serpent: {
      name: 'Дом Змея', short: 'Змеи', gen: 'Змей', dat: 'Змеям', sigil: '🐍', path: 'Война и море', dir: 'war',
      about: 'Мореходы побережья: торгуют, а при случае грабят. Герб — морской змей.',
      ability: '🟥 Ваши Набеги забирают +1🪙 и срабатывают по первому броску соперника — до его переброса.',
      mods: { redBonus: 1, raidSticky: 1 }, gold: 7, // 11.14: raidSticky — Сова — Змей было 70% (очередь 14); // v10.27: без «Набеги срабатывают и в ваш ход»
      act: { name: 'На абордаж', cost: 1, fx: [['raidNow', null, 1]] }, // 11.11: 1🪙 (11.9: 2🪙, было 3)
      deck: ['collector', 'serpent_board', 'serpent_raid'], estates: ['fishvillage', 'privateer', 'piratecove'], heir: 'heir_serpent', courtier: 'boatswain',
    },
    bear: {
      name: 'Дом Медведя', short: 'Медведи', gen: 'Медведей', dat: 'Медведям', sigil: '🐻', path: 'Земли и старые боги', dir: 'faith',
      about: 'Лесные лорды Севера: пашни, пасеки, священные рощи. Герб — бурый медведь.',
      ability: '🟦 Ваши Земли приносят +1🪙.',
      abilityMod: { sieges: 'Осады против вас слабее на 2⚔️.', great: 'Каждый великий лорд вам на 10🪙 дороже.' }, // 11.14 (очередь 14): Волк — Медведь было 88%
      mods: { blueBonus: 1, defense: 2, greatCheap: -10 }, gold: 7, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.11: золото 7 (было 4) — остальные Дома с дешёвыми способностями стали сильнее; 6 → 7 — подгонка по замеру (44,5% → 45,8%); 11.6: золото 4 (было 2), «Медвежья сила» 1🪙 (было 2); 11.9: снова на любом броске (в v10.27 урезали до своего)
      act: { name: 'Медвежья сила', cost: 2, fx: [['goldPerLand', 2]] }, // 11.17: 2🪙, +2🪙 за Землю (было 1🪙, +1🪙) — Медведь 37%, очередь 16
      deck: ['collector', 'bear_honey', 'bear_sleep'], estates: ['apiary', 'meadery', 'sacredgrove'], heir: 'heir_bear', courtier: 'forester',
    },
    lion: {
      name: 'Дом Льва', short: 'Львы', gen: 'Львов', dat: 'Львам', sigil: '🦁', path: 'Двор', dir: 'trade',
      about: 'Столичная знать: приёмы, посольства, большой двор. Герб — золотой лев.',
      ability: 'Купленная карта двора сразу идёт в руку — её можно сыграть в тот же ход. Шпионы против вас слабее на 2.',
      abilityMod: { sins: 'Грех «Зависть» не забирает ваших знамён.', great: 'Каждый великий лорд вам на 8🪙 дешевле.' }, // 11.12 (очередь 13): строка видна, только когда модуль в игре
      mods: { courtToHand: 1, guard: 2, envyGuard: 1, greatCheap: 8 }, gold: 0, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.12: envyGuard — «Зависть» не забирает знамён Льва (было 41,5% в наборах с «Грехами»); 11.10: защита от шпионов +2 (очередь 11) // 11.6: 3 (было 5) — бонус провинции усилил кухню и сад; 11.9: 0
      act: { name: 'Приём', cost: 1, fx: [['discount', 2]] }, // 11.11: «Приём» 1🪙 (было «Аудиенция» 5🪙 — карта двора без траты покупки; бот брал её почти каждый ход)
      deck: ['collector', 'lion_pride', 'lion_grace'], estates: ['royalgarden', 'palacekitchen', 'throneroom'], heir: 'heir_lion', courtier: 'steward',
    },
    // v10.22 (Блок 5 «Дома»): Роза — шпионы (нужен модуль «Шпионаж»), Солнце — вера (нужен модуль «Вера»)
    rose: {
      name: 'Дом Розы', short: 'Розы', gen: 'Роз', dat: 'Розам', sigil: '🌹', path: 'Интриги и шпионы', dir: 'int',
      about: 'Интриганы Севера: тайные письма, яды и шёпот за портьерой. Герб — алая роза.',
      ability: 'Тайная канцелярия: в начале хода — шпионаж без карты (+1🔗); удача — украдите 2🪙. Чужие 🟥 Набеги забирают у вас на 1🪙 меньше.', // аудит: +1🔗 — как в движке и на значке карты; 11.17: защита от Набегов (очередь 16)
      abilityMod: { great: 'Каждый ваш шпионаж +1🔗. Каждый великий лорд вам на 10🪙 дешевле.' }, // 11.33: Полная + Длинная вдвоём — строка видна, когда в игре великие лорды
      mods: { freeSpy: 1, raidShield: 1, greatCheap: 10 }, modsOn: { great: { spy: 1 } }, gold: 0, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.17: 0🪙 (было 6) и Набеги против вас −1🪙 — Роза 76%, очередь 16; 11.6: 6 (было 3)
      act: { name: 'Записка', cost: 2, fx: [['draw', 1]] }, // 11.17: 2🪙 (было 1🪙) — очередь 16; 11.11 (было «Тайная переписка» 2🪙: карта и +1🔗)
      deck: ['collector', 'rose_whisper', 'rose_swap'], estates: ['poisongarden', 'whisperhouse', 'dovecote'], heir: 'heir_rose', courtier: 'confidante',
    },
    sun: {
      name: 'Дом Солнца', short: 'Солнечные', gen: 'Солнечных', dat: 'Солнечным', sigil: '☀️', path: 'Праведники', dir: 'faith',
      about: 'Храмовые князья Востока: колокольни, паломники и рассветные службы. Герб — золотое солнце.',
      ability: 'Праведники: пока у вас нет греха, в начале хода возьмите карту.', // 11.11 (было «Озарение»: пока у вас есть вера — карта)
      abilityMod: { great: 'Каждый великий лорд вам на 10🪙 дешевле.' }, // 11.33: Полная + Длинная вдвоём — строка видна, когда в игре великие лорды
      mods: { pureDraw: 1, greatCheap: 10 }, gold: 0, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.11: pureDraw (было faithDraw); 11.5: 0 (было 4)
      act: { name: 'Паломники', cost: 1, fx: [['goldPerSym', 'faith', 2]] }, // 11.17: +2🪙 за значок (было +1🪙) — Солнце 36%, очередь 16; 11.11: 1🪙 и без «Веры» (было 3🪙, нужна «Вера»)
      deck: ['collector', 'sun_dawn', 'sun_truce'], estates: ['sunfield', 'dawntemple', 'belltower'], heir: 'heir_sun', courtier: 'chaplain',
    },
    // 11.5 (очередь 6): два новых Дома — под веры Святой Горн (ремёсла) и Чёрный Ковен (беды)
    bull: {
      name: 'Дом Быка', short: 'Быки', gen: 'Быков', dat: 'Быкам', sigil: '🐂', path: 'Ремёсла', dir: 'trade',
      about: 'Кузнецы и цеховые мастера Севера: горны, дубильни, гильдии. Герб — чёрный бык.',
      ability: 'Цеха: 🟩 Ремёсла приносят +1🪙.',
      abilityMod: { great: 'Каждый великий лорд вам на 24🪙 дороже.' }, // 11.33: Полная + Длинная вдвоём — строка видна, когда в игре великие лорды
      mods: { greenBonus: 1, greatCheap: -24 }, gold: 0, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.6: золото 2 (было 5), «Внеурочная смена» 5🪙 (было 3) — с бонусом провинции она приносила ~10🪙; 11.9: золото 0, смена 6🪙
      act: { name: 'Подработка', cost: 2, fx: [['goldPerCraft', 4]] }, // 11.17: 2🪙, +4🪙 за Ремесло (было 1🪙, +3🪙) — Олень — Бык 70%, очередь 16; 11.11 (было «Внеурочная смена» 6🪙: Ремёсла приносят доход ещё раз)
      deck: ['collector', 'bull_hammer', 'bull_yoke'], estates: ['bull_tannery', 'bull_forge', 'bull_guild'], heir: 'heir_bull',
    },
    raven: {
      name: 'Дом Ворона', short: 'Вороны', gen: 'Воронов', dat: 'Воронам', sigil: '🐦‍⬛', path: 'Беды', dir: 'int',
      about: 'Вестники несчастий с западных болот: виселицы, сглаз и чёрные птицы. Герб — чёрный ворон.',
      ability: 'Вещие птицы: покупка соперника открыла беду — вам +4🪙; раз в ход беда, открытая вашей покупкой, без броска уходит из игры. Чужие 🟥 Набеги забирают у вас на 1🪙 меньше.',
      abilityMod: { sieges: 'Осады против вас слабее на 1⚔️.', great: 'Каждый великий лорд вам на 22🪙 дешевле.' }, // 11.14 — нападения (очередь 14); 11.17: без «Шпионы против вас сильнее на 2» (11.12) — Ворон 30%, очередь 16
      mods: { bedaGold: 4, bedaWard: 1, raidShield: 1, defense: 1, greatCheap: 22 }, gold: 6, // 11.33: свойства «с великими лордами» и цена великих лордов — Полная + Длинная вдвоём (BALANCE.md, 11.33); 11.17: без guard −2 (очередь 16) // 11.14: raidShield 1 и defense 1 — Змей — Ворон было 76%, Волк — Ворон 69% (очередь 14); // 11.12: guard −2 — в «Шпионаж + Беды» Ворон выигрывал 70%
      act: { name: 'Чёрный мор', cost: 1, fx: [['hex', 'blight', 'one'], ['draw', 2]], needs: 'bad' }, // 11.17: 1🪙 и 2 карты (было 2🪙, без карт) — способностью Ворон пользовался 6–7 раз за партию, очередь 16; 11.12: «с передышкой» — не действует, пока у соперника есть Земля в руинах; 11.11: 2🪙 (11.9: 4🪙, было 3)
      deck: ['collector', 'raven_omen', 'raven_flock'], estates: ['raven_nest', 'raven_gallows', 'raven_tower'], heir: 'heir_raven',
    },
  };

  // ---------- Знамёна: вассалы (v), лорды (l), великие лорды (g) и странники (w) ----------
  // 11.2, очередь 3 (решения владельца, src/V11.md): по направлению 6 вассалов, 5 лордов, 3 великих лорда (30 / 25 / 15);
  // скидок от значков нет — цены пересчитаны; у великих лордов нет награды при найме. Тема направления: Торговля — золото,
  // Наука — карты и кубики, Война — осады и набеги, Интриги — шпионаж и замыслы (золото — у соперника), Вера — обряды, Отставка, защита.
  // Поля: mods — постоянные свойства; on + fx — срабатывает на событии (rules11: свой бросок, любой бросок, покупка…);
  // take — разово при найме; upkeep — содержание в начале хода (вассал 1🪙, лорд 2🪙, великий лорд 4🪙, странник — свой);
  // heir — Наследник Дома; needs — нужен модуль; black — знамя Бед; off — не выходит в колоды (true — убрано, 'q7' — ждёт очереди 7).
  // Ключи ярусов l / g оставлены прежними — по ним живут сохранения и код; в текстах — «лорд» и «великий лорд».
  const BAN = {};
  const UPK = { v: RULES.vassalUpkeep, l: RULES.lordUpkeep, g: RULES.greatUpkeep };
  // 11.15–11.16 (решения владельца): цены всех знамён ×3 (в 11.15 — ×2) — партия медленнее; ниже записаны прежние цены, скидки, содержание и награды не менялись
  const BAN_PRICE_MUL = 3;
  const ban = (tier, dir, id, name, title, cost, mods, text, o = {}) => {
    BAN[id] = { id, tier, dir, name, title, cost: cost * BAN_PRICE_MUL, mods: mods || {}, text, prod: o.prod || {}, tax: null, upkeep: o.upkeep != null ? o.upkeep : UPK[tier], take: o.take || null, heir: o.heir || null, needs: o.needs || null, black: o.black || null, on: o.on || null, fx: o.fx || null, off: o.off || null };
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

  // 📜 Наука — карты и кубики (условия двух кубиков: 2 вассала, 3 лорда, 2 великих лорда)
  ban('v', 'sci', 'magnus', 'Магнус Стерн', 'астроном', 12, { reroll: 1 }, 'Раз в ход можно перебросить кубики.');
  ban('v', 'sci', 'tobias', 'Слепой Тобиас', 'провидец', 11, { peek: 1 }, 'Добросок: бросьте один кубик и, увидев его, решите, бросать ли второй.');
  ban('v', 'sci', 'ilanna', 'Иланна', 'хранительница архива', 16, { hand: 1 }, '+1 карта в руку.');
  ban('v', 'sci', 'miron', 'Мирон Звездочёт', 'составитель календарей', 9, { peekTop: 1 }, 'В начале хода посмотрите верхнюю карту своей колоды двора — можно положить её под низ.');
  ban('v', 'sci', 'orvin', 'Орвин', 'знаток жребия', 10, {}, 'Ваш бросок: на кубиках соседние числа — возьмите карту.', { on: { ev: 'roll', dice: 'adj' }, fx: [['draw', 1]] }); // 11.2: было «выпала 1 — +3🪙»
  ban('v', 'sci', 'gideon', 'Гедеон Счётчик', 'писарь обсерватории', 10, {}, 'Любой игрок выбросил дубль — возьмите карту.', { on: { ev: 'anyRoll', dice: 'dbl' }, fx: [['draw', 1]] });
  ban('l', 'sci', 'anselm', 'Ансельм Мудрый', 'королевский летописец', 23, { hand: 1, fetch: 1 }, '+1 карта в руку. Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.'); // 11.4.2: было то же, что у Иланны (+1 карта) — замечание владельца
  ban('l', 'sci', 'alberich', 'Альберих Чародей', 'придворный маг', 22, { advantage: 1 }, 'Бросок вашего хода: бросьте кубики дважды и оставьте лучший бросок.');
  ban('l', 'sci', 'ptolemy', 'Птолемей', 'королевский звездочёт', 21, {}, 'Ваш бросок: оба кубика нечётные — возьмите 2 карты.', { on: { ev: 'roll', dice: 'odd' }, fx: [['draw', 2]] });
  ban('l', 'sci', 'sibylla', 'Сибилла', 'хранительница таблиц', 20, {}, 'Любой игрок выбросил дубль — возьмите карту и +2🪙.', { on: { ev: 'anyRoll', dice: 'dbl' }, fx: [['draw', 1], ['gold', 2]] });
  ban('l', 'sci', 'kasimir', 'Казимир', 'магистр арифметики', 24, {}, 'Ваш бросок: оба кубика чётные — +1 действие в этот ход.', { on: { ev: 'roll', dice: 'even' }, fx: [['buys', 1]] });
  ban('g', 'sci', 'aldo', 'Магистр Альдо', 'ректор университета', 29, { hand: 1, extraTurn: 1 }, '+1 карта в руку. Ваш бросок с дублем — ещё один ход.'); // 11.18: без «не два подряд» — дубль в лишнем ходе снова даёт ход
  ban('g', 'sci', 'corvin', 'Магистр Корвин', 'хранитель обсерватории', 27, { hand: 1 }, '+1 карта в руку. Любой игрок выбросил соседние числа — возьмите ещё карту.', { on: { ev: 'anyRoll', dice: 'adj' }, fx: [['draw', 1]] });
  ban('g', 'sci', 'severin', 'Регент Северин', 'правая рука трона', 28, { delist: 2 }, 'Раз в ход снимите с торгов до двух карт рынка — владения или карты двора: замешайте их в их колоды, на их место выйдут новые.');

  // ⚔️ Война — осады и набеги
  ban('v', 'war', 'brand', 'Бранд Каменный', 'кастелян', 8, { walls: 3 }, '🧱 Стены +3.', { needs: 'sieges' });
  ban('v', 'war', 'eirik', 'Эйрик Быстрый', 'предводитель конницы', 9, { redBonus: 1 }, '🟥 Набеги забирают +1🪙.');
  ban('v', 'war', 'halvdan', 'Бьорн Секира', 'вожак набегов', 11, { raidSym: 1, raidPer: 2 }, 'Каждые 2 ваших 🟥 Набега дают +1⚔️.');
  ban('v', 'war', 'olaf', 'Олаф Щитоносец', 'начальник стражи', 9, { raidShield: 2 }, 'Чужие 🟥 Набеги забирают у вас на 2🪙 меньше.');
  ban('v', 'war', 'vigo', 'Вигго Следопыт', 'вожак разъездов', 10, { raidDraw: 1 }, 'Сработал ваш 🟥 Набег — возьмите карту.');
  ban('v', 'war', 'helga', 'Хельга Дозорная', 'начальница дозора', 9, { defendGold: 3 }, 'Отбили осаду или шпионаж — +3🪙.', { needs: 'sieges|spy|bad' });
  ban('l', 'war', 'gottfried', 'Готфрид Грозный', 'командующий', 21, { siege: 2, siegeLoot: 1 }, 'Каждая ваша осада +2⚔️, удачная осада — ещё +1🪙 с соперника.', { needs: 'sieges' });
  ban('l', 'war', 'robert', 'Робер Лесной', 'хранитель лесов', 18, { freeRaidBuy: 1 }, 'Ярмарка: раз в ход 🟥 Набег можно купить, не тратя действие.');
  ban('l', 'war', 'gautier', 'Готье Кровавый', 'мастер турниров', 21, { siege: 3, siegeLossFee: 3 }, 'Каждая ваша осада +3⚔️. Проиграли осаду — отдайте 3🪙 тому, кого осаждали.', { needs: 'sieges' });
  ban('l', 'war', 'dietrich', 'Капитан Дитрих', 'мастер осад', 20, { repairStart: 1 }, 'В начале вашего хода одно ваше владение в руинах отстраивается.', { needs: 'sieges' });
  ban('l', 'war', 'sigurd', 'Сигурд Трубач', 'герольд войны', 22, {}, 'Ваш бросок с дублем — бесплатная осада +2⚔️ любого соперника.', { on: { ev: 'roll', dice: 'dbl' }, fx: [['siege', 2]], needs: 'sieges' });
  ban('g', 'war', 'luca', 'Кондотьер Лука', 'вождь вольных отрядов', 28, { siege: 3, siegeWinGold: 3 }, 'Каждая ваша осада +3⚔️. Удачная осада — ещё +3🪙.', { needs: 'sieges' });
  ban('g', 'war', 'edward', 'Лорд-протектор Эдуард', 'хранитель границ', 26, { walls: 10, raidShield: 2 }, '🧱 Стены +10. Чужие 🟥 Набеги забирают у вас на 2🪙 меньше.');
  ban('g', 'war', 'wolfrada', 'Баронесса Вольфрада', 'гроза дорог', 28, { freeSiege: 4 }, 'В начале хода можно бесплатно осадить любого соперника, +4⚔️; проиграли — отдайте ему 3🪙.', { needs: 'sieges' });

  // 🔗 Интриги — шпионаж и замыслы; золото — у соперника, а не из банка (нет столько — сколько есть)
  ban('v', 'int', 'belladonna', 'Леди Белладонна', 'отравительница', 8, { buyToll: 1 }, 'Соперник купил что-то на рынке — возьмите у него 1🪙.');
  ban('v', 'int', 'quentin', 'Квентин', 'мастер тайных дел', 10, { spy: 2 }, 'Каждый ваш шпионаж +2🔗.', { needs: 'spy' });
  ban('v', 'int', 'isabeau', 'Мадам Изабо', 'хозяйка пиров', 14, { tithe: 1 }, 'Десятина: в начале хода возьмите 1🪙 у самого богатого соперника.');
  ban('v', 'int', 'rosalinda', 'Розалинда', 'тайная посланница', 9, { oppRegGold: 1 }, 'Соперник нанял знамя — возьмите у него 1🪙.');
  ban('v', 'int', 'ferran', 'Ферран Златоуст', 'придворный ходатай', 9, { courtCheap: 2 }, 'Карты двора на рынке вам на 2🪙 дешевле.');
  ban('v', 'int', 'lys', 'Шулер Лис', 'мастер краплёных костей', 8, {}, 'Соперник выбросил дубль — возьмите у него 2🪙.', { on: { ev: 'oppRoll', dice: 'dbl' }, fx: [['ambush', 2]] });
  ban('l', 'int', 'maurice', 'Морис Тихий', 'глава тайной стражи', 21, { spy: 2, spyWinGold: 2 }, 'Каждый ваш шпионаж +2🔗. Удачный шпионаж — ещё 2🪙 с соперника.', { needs: 'spy' });
  ban('l', 'int', 'isolde', 'Изольда Властная', 'вдовствующая королева', 20, { buyToll: 2 }, 'Соперник купил что-то на рынке — возьмите у него 2🪙.');
  ban('l', 'int', 'guillaume', 'Гильом Двуличный', 'королевский дознаватель', 19, { oppRegGold: 3 }, 'Соперник нанял знамя — возьмите у него 3🪙.');
  ban('l', 'int', 'albin', 'Альбин Провидец', 'королевский астролог', 19, { plotSlots: 1, plotGold: 2 }, '+1 место для замысла. Сработавший замысел или подготовка — ещё +2🪙.', { needs: 'plots' }); // 11.2: из Науки в Интриги
  ban('l', 'int', 'renard', 'Ренар', 'глава тайной почты', 20, {}, 'Соперник купил владение — возьмите карту.', { on: { ev: 'oppBuy', what: 'estate' }, fx: [['draw', 1]] });
  ban('g', 'int', 'otto', 'Маркграф Оттон', 'повелитель пограничья', 27, { buyToll: 1, oppRegGold: 3 }, 'Соперник купил что-то на рынке — возьмите у него 1🪙; нанял знамя — 3🪙.');
  ban('g', 'int', 'wilhelm', 'Соглядатай Вильгельм', 'глава шпионов', 27, { spy: 3, spyWinGold: 3 }, 'Каждый ваш шпионаж +3🔗. Удачный шпионаж — ещё 3🪙 с соперника.', { needs: 'spy' });
  ban('g', 'int', 'ambroise', 'Кардинал Амбруаз', 'серый кардинал', 28, { plotSlots: 1, plotTwice: 1 }, '+1 место для замысла. Ваши замыслы и подготовки срабатывают дважды.', { needs: 'plots' });

  // 🕯 Вера — обряды, Отставка, защита
  ban('v', 'faith', 'agatha', 'Мать Агата', 'настоятельница', 9, { retireGold: 2 }, 'Отставка приносит +2🪙.');
  ban('v', 'faith', 'hilda', 'Сестра Хильда', 'лекарка', 10, { retireDraw: 1 }, 'Отставка: возьмите 3 карты вместо 2.');
  ban('v', 'faith', 'mirra', 'Сестра Мирра', 'хозяйка богадельни', 10, { landOthers: 2 }, '🟦 Земли в чужой ход приносят +2🪙.');
  ban('v', 'faith', 'benedikt', 'Отец Бенедикт', 'хранитель дорог', 12, { provIncome: 1 }, 'В начале хода +1🪙 за каждую провинцию, где у вас есть владения.');
  ban('v', 'faith', 'elsa', 'Сестра Эльза', 'гадалка на чётках', 8, {}, 'Ваш бросок: оба кубика нечётные — +3🪙.', { on: { ev: 'roll', dice: 'odd' }, fx: [['gold', 3]] });
  ban('v', 'faith', 'beata', 'Сестра Беата', 'хранительница приюта', 8, {}, 'При найме: уберите из игры до 2 карт из своего сброса.', { take: [['trashDiscard', 2]] });
  ban('l', 'faith', 'irmina', 'Мать Ирмина', 'настоятельница аббатства', 20, { candleGold: 1 }, 'В начале хода +1🪙 за каждый ваш значок 🕯.');
  ban('l', 'faith', 'bruno', 'Бруно', 'хранитель реликвий', 19, { lordIncome: 1 }, 'В начале хода +1🪙 за каждого вашего лорда и великого лорда.');
  ban('l', 'faith', 'clotilde', 'Мать Клотильда', 'хранительница мощей', 20, {}, 'Вы провели обряд — возьмите карту.', { on: { ev: 'rite' }, fx: [['draw', 1]], needs: 'faith' });
  ban('l', 'faith', 'anno', 'Епископ Анно', 'защитник обители', 21, { defense: 2, ruinedGold: 3 }, 'Осады против вас слабее на 2⚔️. Удачная осада против вас — вам +3🪙.', { needs: 'sieges' });
  ban('l', 'faith', 'oswin', 'Аббат Освин', 'строитель храмов', 20, {}, 'Вы купили 🟦 Землю — +4🪙.', { on: { ev: 'buy', what: 'estate', etype: 'land' }, fx: [['gold', 4]] }); // 11.4.3: было +3🪙 — почти во всём слабее Гартвига (решение владельца 8а)
  ban('g', 'faith', 'aurelius', 'Святой Аврелий', 'целитель', 27, { fetch: 1 }, 'Раз в ход возьмите карту из своего сброса в руку — даже сыгранную в этот ход.');
  ban('g', 'faith', 'oberon', 'Хранитель мощей Оберон', 'страж реликвий', 26, { blueBonus: 2 }, '🟦 Земли приносят +2🪙.');
  ban('g', 'faith', 'euphrosyne', 'Святая Евфросиния', 'игуменья', 27, { retireMore: 1, retireGold: 2 }, 'Отставку можно делать дважды за ход. Каждая Отставка — ещё +2🪙.');

  // ---- отложено до своих очередей: в колоды выходят только со своим модулем (цены — по той же формуле, у великих лордов без награды) ----
  // очереди 4–5 (грехи, веры, ритуалы) — с модулем «Вера»
  ban('v', 'faith', 'tit', 'Тит', 'странствующий проповедник', 11, { riteTwice: 1 }, 'Обряд каждой вашей веры можно провести дважды за ход.', { needs: 'faith' });
  ban('v', 'faith', 'lukas', 'Брат Лукас', 'звонарь', 10, { riteGold: 1 }, 'Каждый обряд вашей веры — ещё +1🪙.', { needs: 'faith' });
  ban('v', 'int', 'melania', 'Сводня Мелания', 'хозяйка тайного дома', 10, { sinFee: 4 }, 'Соперник взял грех — возьмите у него 4🪙.', { needs: 'sins' });
  ban('v', 'sci', 'berengar', 'Хронист Беренгар', 'летописец обители', 11, { ritualCheap: 10 }, 'Ритуал: самому бедному — 10🪙 вместо 20🪙.', { needs: 'faith' });
  ban('l', 'faith', 'warden', 'Блюститель Обетов', 'страж веры', 18, { oathFree: 1 }, 'Обет вашей веры на вас не действует.', { needs: 'faith' });
  ban('l', 'faith', 'gregory', 'Архиепископ Григорий', 'первосвященник', 20, { twoFaiths: 1 }, 'Можно исповедовать две веры сразу: блага, обеты и обряды обеих.', { needs: 'faith' });
  ban('l', 'int', 'valdemar', 'Князь Вальдемар', 'князь пороков', 21, { sinGold: 1 }, 'В начале хода +1🪙 за каждый ваш грех.', { needs: 'sins' });
  ban('l', 'sci', 'gertrude', 'Аббатиса Гертруда', 'настоятельница обители', 21, { ritualLess: 2 }, 'Ритуал: хватит 3 карт двора и 3 владений.', { needs: 'faith' });
  ban('l', 'int', 'morvena', 'Владычица Морвена', 'мать пороков', 21, { sinDouble: 1 }, 'Наказания всех грехов — у соперников и у вас — срабатывают дважды (кроме «Лени»).', { needs: 'sins' });
  ban('g', 'faith', 'hieronymus', 'Патриарх Иероним', 'глава церкви', 27, { riteExtra: 1, riteGold: 2 }, 'Обряд каждой вашей веры — ещё раз за ход (с Титом — трижды). Каждый обряд — ещё +2🪙.', { needs: 'faith' });
  ban('g', 'faith', 'karl', 'Инквизитор Карл', 'судья грешников', 27, { sinTax: 2 }, 'В начале вашего хода каждый соперник платит вам 2🪙 за каждый свой грех.', { needs: 'sins' });
  ban('g', 'sci', 'celestin', 'Магистр Целестин', 'хранитель равновесия', 27, { sinNoPen: 1 }, 'Наказания ваших грехов на вас не действуют.', { needs: 'sins' });
  // очередь 4 (беды) — «чёрные» знамёна, с модулем «Беды»
  ban('v', 'faith', 'vedana', 'Знахарка Ведана', 'травница', 11, { bedaWard: 1 }, 'Раз в ход: беда, открытая вашей покупкой, без броска уходит из игры.', { needs: 'bad', black: 1 });
  ban('v', 'int', 'vetta', 'Сестра-тень Ветта', 'связная', 9, { bedaPeek: 1 }, 'Вы видите верхние карты колод владений и двора.', { needs: 'bad', black: 1 });
  ban('l', 'int', 'morena', 'Морена Шёпот', 'мастер интриг', 20, { bedaGold: 2, bedaDraw: 1 }, 'Покупка соперника открыла беду — возьмите карту и +2🪙.', { needs: 'bad', black: 1 });
  ban('l', 'faith', 'clement', 'Отец Климент', 'инквизитор', 20, { sinPurge: 1 }, 'Раз в ход, без действия: верните грех из руки в открытые грехи.', { needs: 'sins', black: 1 });
  ban('g', 'int', 'lucrezia', 'Лукреция Отравительница', 'королева ядов', 27, { bedaRedirect: 2 }, 'Беда, открытая вашей покупкой, бьёт соперника на ваш выбор — без броска. Вам +2🪙.', { needs: 'bad', black: 1 });
  // очередь 7 (провинции) — наместники и вассалы провинций
  // 11.6 (очередь 7, решение 5А): знамёна провинций вернулись — надбавка к бонусу провинции (и при одном владении)
  ban('v', 'sci', 'ida', 'Сестра Ида', 'библиотекарь', 8, { provBonus_E: 1 }, 'Бонус провинции Востока у вас +1🪙 — даже при одном владении.');
  ban('v', 'war', 'gunnar', 'Эйвинд Хольт', 'оружейник', 8, { provBonus_N: 1 }, 'Бонус провинции Севера у вас +1🪙 — даже при одном владении.'); // 11.6: был Гуннар Хольт — Гуннар теперь наследник Быков
  ban('v', 'int', 'sabina', 'Госпожа Сабина', 'хозяйка соглядатаев', 8, { provBonus_W: 1 }, 'Бонус провинции Запада у вас +1🪙 — даже при одном владении.');
  ban('v', 'faith', 'emmerich', 'Брат Эммерих', 'паломник', 8, { provBonus_S: 1 }, 'Бонус провинции Юга у вас +1🪙 — даже при одном владении.');
  ban('l', 'sci', 'theodor', 'Теодор Учёный', 'наместник Востока', 20, { provBonus_E: 2 }, 'Бонус провинции Востока у вас +2🪙 — даже при одном владении.');
  ban('l', 'war', 'hagen', 'Хаген Железнобокий', 'наместник Севера', 20, { provBonus_N: 2 }, 'Бонус провинции Севера у вас +2🪙 — даже при одном владении.');
  ban('l', 'int', 'rowena', 'Леди Ровена', 'наместница Запада', 20, { provBonus_W: 2 }, 'Бонус провинции Запада у вас +2🪙 — даже при одном владении.');
  ban('l', 'faith', 'sebastian', 'Аббат Себастьян', 'настоятель Юга', 20, { provBonus_S: 2 }, 'Бонус провинции Юга у вас +2🪙 — даже при одном владении.');
  // убраны в 11.2 (решение владельца): в колоды не выходят; в старых сохранениях доигрываются как были
  ban('v', 'trade', 'frida', 'Фрида Шёлковая', 'торговка тканями', 12, { craftIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваших 🟩 Ремесла.', { off: true });
  ban('l', 'war', 'bertrand', 'Бертран Рыжий', 'капитан наёмников', 19, { redBonus: 2 }, '🟥 Набеги забирают +2🪙.', { off: true });
  ban('l', 'sci', 'eustace', 'Евстафий', 'хранитель карт', 21, { cycle: 1 }, 'Раз в ход: сбросьте карту из руки и возьмите новую.', { off: true });
  ban('g', 'sci', 'matilda', 'Регентша Матильда', 'наставница короля', 26, { hand: 2 }, '+2 карты в руку.', { off: true });
  ban('g', 'trade', 'ortensia', 'Ортензия', 'владычица гаваней', 27, { marketSwap: 1 }, 'Раз в ход: положите карту двора из руки (не Подать и не фамильную) в ряд рынка и возьмите взамен любую карту из этого ряда.', { off: true });
  ban('g', 'war', 'conrad', 'Коннетабль Конрад', 'предводитель войска', 26, { shield: 3 }, 'Осады против вас слабее на 3⚔️, шпионаж — на 3🔗.', { off: true });

  // Наследники Домов (очередь 6) — по одному на Дом, у планшета с начала партии
  ban('l', 'trade', 'heir_deer', 'Леди Элинор', 'наследница Дома Оленя', 27, { freeEstateBuy: 1 }, 'Ярмарка: раз в ход владение можно купить, не тратя действие.', { heir: 'deer' });
  ban('l', 'sci', 'heir_owl', 'Аделард', 'наследник Дома Совы', 25, { lordUpkeep1: 1 }, 'Содержание ваших лордов и великих лордов (и самого Аделарда) — по 1🪙.', { heir: 'owl' });
  ban('l', 'war', 'heir_wolf', 'Сэр Ульрик', 'наследник Дома Волка', 21, { siegeLoot: 2 }, 'Удачная осада — ещё +2🪙 с соперника.', { heir: 'wolf' });
  ban('l', 'war', 'heir_serpent', 'Дуглас', 'наследник Дома Змея', 21, { redIncome: 2 }, 'В начале хода +2🪙 за каждый ваш 🟥 Набег.', { heir: 'serpent' });
  ban('l', 'faith', 'heir_bear', 'Уна', 'наследница Дома Медведя', 21, { landIncome: 1 }, 'В начале хода +1🪙 за каждые 2 ваши 🟦 Земли.', { heir: 'bear' });
  ban('l', 'trade', 'heir_lion', 'Леонора', 'наследница Дома Льва', 21, { allyAll: 1 }, 'Свита срабатывает у всех ваших карт двора — даже у первой за ход.', { heir: 'lion' });
  ban('l', 'int', 'heir_rose', 'Леди Вивьен', 'наследница Дома Розы', 21, { spyGrow: 1 }, 'Первый удачный шпионаж делает ваши следующие шпионажи сильнее на 1🔗 — до конца партии.', { heir: 'rose' }); // 11.17: до +1🔗 (было до +3🔗) — очередь 16
  ban('l', 'faith', 'heir_sun', 'Элиан', 'наследник Дома Солнца', 21, { pureGold: 2 }, 'Пока у вас нет греха, в начале хода +2🪙.', { heir: 'sun' }); // 11.11 (было +1🪙 за ступень веры)
  ban('l', 'trade', 'heir_bull', 'Мастер Гуннар', 'наследник Дома Быка', 21, { craftIncome: 2 }, 'В начале хода +2🪙 за каждые 2 ваших 🟩 Ремесла.', { heir: 'bull' }); // 11.5
  ban('l', 'int', 'heir_raven', 'Ильга Чёрное Перо', 'наследница Дома Ворона', 21, { bedaRedirect: 1 }, 'Беда, открытая вашей покупкой, бьёт соперника на ваш выбор — без броска; вам +1🪙.', { heir: 'raven', needs: 'bad' }); // 11.5

  // ---- Странники (модуль «Странники», 11.2): свой ряд из 3; нанять — действие; у игрока не больше 4 (11.16); для победы не считаются;
  // содержание по силе 1 / 2 / 4🪙 (решение владельца); не хватило на содержание — странник уходит обратно в свою колоду
  const wand = (id, name, title, cost, upkeep, mods, text, o = {}) => ban('w', 'wand', id, name, title, cost, mods, text, { ...o, upkeep, needs: o.needs ? o.needs.split('|').map(x => 'wand&' + x).join('|') : 'wand' });
  wand('w_minstrel', 'Менестрель', 'певец при дворах', 10, 1, {}, 'Соперник нанял знамя — возьмите карту и +1🪙.', { on: { ev: 'oppHire' }, fx: [['draw', 1], ['gold', 1]] });
  wand('w_jester', 'Шут', 'смеётся над королями', 10, 1, {}, 'Соперник выбросил дубль — возьмите у него 3🪙.', { on: { ev: 'oppRoll', dice: 'dbl' }, fx: [['ambush', 3]] });
  wand('w_monk', 'Беглый монах', 'оставил обитель', 10, 1, { cycle: 1, cycleTrash: 1 }, 'Раз в ход: уберите из игры карту из руки и возьмите новую.');
  wand('w_scribe', 'Бродячий книжник', 'носит всё с собой', 10, 1, { cycle: 1 }, 'Раз в ход: сбросьте карту из руки и возьмите новую.');
  wand('w_fortune', 'Гадалка', 'гадает по руке', 12, 1, { rerollOne: 1 }, 'Раз в ход: перебросьте один кубик.');
  wand('w_oracle', 'Слепая прорицательница', 'видит выпавшее заранее', 12, 1, {}, 'Любой игрок бросил: оба кубика чётные или оба нечётные — вам +2🪙.', { on: { ev: 'anyRoll', dice: ['even', 'odd'] }, fx: [['gold', 2]] });
  wand('w_alchemist', 'Алхимик', 'ищет философский камень', 11, 2, {}, 'Ваш бросок с дублем — +6🪙.', { on: { ev: 'roll', dice: 'dbl' }, fx: [['gold', 6]] });
  wand('w_mercenary', 'Наёмный капитан', 'служит тому, кто платит', 11, 2, { redBonus: 2 }, '🟥 Набеги забирают +2🪙.');
  wand('w_smuggler', 'Контрабандист', 'знает тайные тропы', 14, 2, { marketDiscount: 2 }, 'Всё на рынке вам на 2🪙 дешевле.');
  wand('w_seafarer', 'Заморская купчиха', 'привозит диковины', 13, 2, { marketSwap: 1 }, 'Раз в ход: положите карту двора из руки (не Подать и не фамильную) в ряд рынка и возьмите взамен любую карту из этого ряда.'); // аудит 11.16: как у движка и значка (Подать и фамильные не меняются — решение v10.21)
  wand('w_hunter', 'Охотник за головами', 'идёт по следу', 11, 2, { spy: 2, spyWinGold: 2 }, 'Каждый ваш шпионаж +2🔗. Удачный шпионаж — ещё 2🪙 с соперника.', { needs: 'spy' }); // 11.4.3: было +3🪙 — сильнее лорда Мориса (решение владельца 7а)
  wand('w_pilgrim', 'Пилигрим', 'идёт к святыням', 12, 2, { idleGold: 4, idleDraw: 1 }, 'Закончили ход, ничего не купив и не наняв, — +4🪙 и карта.');
  wand('w_knight', 'Странствующий рыцарь', 'ищет славы', 12, 4, { siege: 3, siegeWinGold: 2 }, 'Каждая ваша осада +3⚔️. Удачная осада — ещё +2🪙.', { needs: 'sieges' }); // 11.4.3: было +4⚔️ и +3🪙 — сильнее великого лорда Луки (решение владельца 7а)
  wand('w_cartographer', 'Картограф', 'чертит земли королевства', 14, 4, { hand: 2 }, '+2 карты в руку.');

  // ---------- Веры (11.4, очередь 5 — решения владельца в src/V11.md) ----------
  // 10 вер, в партии — 4 случайные. У каждой своё условие принятия (req), скидок Дома нет.
  // req: sym — значков на столе; est — владений вида t; sin — у вас есть грех; beda — по вам ударила беда;
  //      gold — в казне; role — карт роли r (колода, рука, сброс); cards — карт двора (колода, рука, сброс)
  // Благо I действует сразу; ступени II и III — когда у вас 🕯3 и 🕯5 на столе. Обряд — бесплатно, раз в ход у каждой вашей веры.
  // Обет — ограничение, пока вы в вере. cards — 2 карты веры: принявший веру первым замешивает их в колоду; отрёкся — карты возвращаются к вере.
  // oath: no_raid / no_craft / no_land / no_wall — нельзя покупать такие владения; gift — oathN🪙 самому бедному в начале хода;
  //       tithe — 1🪙 в банк в начале хода; oneDie — только один кубик; attack — без нападений; no_renounce — отречься нельзя;
  //       keep_sin — свои грехи нельзя убирать из игры
  // sinOk — грех не мешает ритуалу этой веры и не глушит её чудо (Алая Чаша); needs — модуль, без которого веры нет в партии
  const FAITHS = {
    blade: { name: 'Железный Завет', icon: '🗡', dir: 'war', theme: 'Война', needs: 'sieges', truce: false,
      req: { k: 'sym', s: 'war', n: 3 }, reqText: 'у вас ⚔️3',
      mods: { siege: 2 }, mods2: { redBonus: 1 }, mods3: { siegeWinGold: 3 },
      text: 'Каждая ваша осада +2⚔️.', text2: '🟥 Набеги забирают +1🪙.', text3: 'Удачная осада — ещё +3🪙.',
      rite: { name: 'Боевой клич', fx: [['temp', 'war', 2], ['gold', 1]] }, oath: 'no_craft', oathText: 'Нельзя покупать 🟩 Ремёсла.',
      cards: ['orderbanner', 'ordershield'] },
    grain: { name: 'Мать-Земля', icon: '🌾', dir: 'trade', theme: 'Земли',
      req: { k: 'est', t: 'land', n: 4 }, reqText: 'у вас 4 🟦 Земли', // 11.10: 4 (было 3) — не с первого хода
      mods: { blueBonus: 1 }, mods2: { freeLandBuy: 1 }, mods3: { blueBonus: 1 },
      text: '🟦 Земли приносят +1🪙.', text2: 'Раз в ход 🟦 Землю можно купить, не тратя действие.', text3: '🟦 Земли приносят ещё +1🪙.',
      rite: { name: 'Удобрить поле', fx: [['landUp', 1]] }, oath: 'no_raid', oathText: 'Нельзя покупать 🟥 Набеги.',
      cards: ['reaper', 'miller'] },
    flame: { name: 'Святой Горн', icon: '🔥', dir: 'trade', theme: 'Ремёсла',
      req: { k: 'est', t: 'craft', n: 3 }, reqText: 'у вас 3 🟩 Ремесла', // 11.10: 3 (было 2) — не с первого хода
      mods: { greenBonus: 1 }, mods2: { craftIncome: 1 }, mods3: { craftAny: 1 },
      text: '🟩 Ремёсла приносят +1🪙.', text2: 'В начале хода +1🪙 за каждые 2 ваших 🟩 Ремесла.', text3: '🟩 Ремёсла приносят доход и в чужой ход.',
      rite: { name: 'Раздуть горн', fx: [['goldPerCraft', 1]] }, oath: 'no_land', oathText: 'Нельзя покупать 🟦 Земли.',
      cards: ['forge', 'wake'] },
    chalice: { name: 'Алая Чаша', icon: '🍷', dir: 'int', theme: 'Грехи', sinOk: true,
      req: { k: 'sin' }, reqText: 'у вас есть грех',
      mods: { sinGold: 1 }, mods2: { sinPlayGold: 2 }, mods3: { sinFree: 1 },
      text: 'В начале хода +1🪙 за каждый ваш грех.', text2: 'Сыграли грех — ещё +2🪙.', text3: 'Грех из ряда двора можно взять и без его условия.',
      rite: { name: 'Хмельной пир', fx: [['goldPerSin', 2]] }, oath: 'keep_sin', oathText: 'Нельзя убирать свои грехи из игры.',
      cards: ['tempter', 'redmass'] },
    coven: { name: 'Чёрный Ковен', icon: '🦇', dir: 'int', theme: 'Беды', needs: 'bad',
      req: { k: 'beda' }, reqText: 'по вам ударила беда',
      mods: { bedaGold: 2 }, mods2: { bedaWard: 1 }, mods3: { bedaRedirect: 1 },
      text: 'Покупка соперника открыла беду — вам +2🪙.', text2: 'Раз в ход беда, открытая вашей покупкой, без броска уходит из игры.', text3: 'Беда, открытая вашей покупкой, бьёт соперника на ваш выбор — без броска; вам +1🪙.',
      rite: { name: 'Порча', fx: [['levy', 1]] }, oath: 'no_wall', oathText: 'Нельзя покупать 🧱 Укрепления.',
      cards: ['cauldron', 'voodoo'] },
    star: { name: 'Свет Разума', icon: '✨', dir: 'sci', theme: 'Учёные',
      req: { k: 'sym', s: 'sci', n: 3 }, reqText: 'у вас 📜3',
      mods: { allyScholar: 1 }, mods2: { hand: 1 }, mods3: { fetch: 1 },
      text: 'Ваши карты Учёных всегда играются со свитой.', text2: '+1 карта в руку.', text3: 'Раз в ход возьмите карту из своего сброса в руку.',
      rite: { name: 'Диспут', fx: [['draw', 1], ['reroll', 1]] }, oath: 'attack', oathText: 'Нельзя нападать.',
      cards: ['copyist', 'magister'] },
    harvest: { name: 'Солнечная Ярмарка', icon: '🌻', dir: 'trade', theme: 'Купцы',
      req: { k: 'gold', n: 12 }, reqText: 'в казне 12🪙',
      mods: { marketDiscount: 1 }, mods2: { buyToll: 1 }, mods3: { freeCourtBuy: 1 },
      text: 'Всё на рынке вам на 1🪙 дешевле.', text2: 'Соперник купил что-то на рынке — вам +1🪙.', text3: 'Раз в ход карту двора можно купить, не тратя действие.',
      rite: { name: 'Торг', fx: [['gold', 1], ['discount', 1]] }, oath: 'gift', oathN: 1, oathText: 'Щедрость: в начале хода отдайте 1🪙 самому бедному сопернику.',
      cards: ['breadgiver', 'purse'] },
    shade: { name: 'Безликие', icon: '🌑', dir: 'int', theme: 'Шпионы', needs: 'spy',
      req: { k: 'role', r: 'spy', n: 3 }, reqText: 'у вас 3 карты Шпионов',
      mods: { spy: 2 }, mods2: { spyWinGold: 2 }, mods3: { freeSpy: 1 },
      text: 'Каждый ваш шпионаж +2🔗.', text2: 'Удачный шпионаж — ещё 2🪙 с цели.', text3: 'В начале хода — шпионаж без карты; удача — украдите 2🪙.',
      rite: { name: 'Подслушать', fx: [['draw', 1], ['temp', 'int', 1]] }, oath: 'no_renounce', oathText: 'Отречься от этой веры нельзя.',
      cards: ['doublegame', 'exposure'] },
    cathedral: { name: 'Неугасимый Свет', icon: '⛪', dir: 'faith', theme: 'Вера',
      req: { k: 'sym', s: 'faith', n: 3 }, reqText: 'у вас 🕯3',
      mods: { riteGold: 1 }, mods2: { startGold: 2 }, mods3: { riteExtra: 1 },
      text: 'Каждый ваш обряд — ещё +1🪙.', text2: '+2🪙 в начале хода.', text3: 'Обряд каждой вашей веры — ещё раз за ход.',
      rite: { name: 'Месса', fx: [['stageGold', 1]] }, oath: 'tithe', oathText: 'Десятина: в начале хода отдайте 1🪙 в банк.',
      cards: ['relics', 'procession'] },
    order: { name: 'Королевская Лилия', icon: '⚜️', dir: 'sci', theme: 'Карты двора',
      req: { k: 'cards', n: 15 }, reqText: 'у вас 15 карт двора',
      mods: { retireDraw: 1 }, mods2: { hand: 1 }, mods3: { cycle: 1, cycleTrash: 1 },
      text: 'Отставка: возьмите 3 карты вместо 2.', text2: '+1 карта в руку.', text3: 'Раз в ход: уберите из игры карту из руки и возьмите новую.',
      rite: { name: 'Аудиенция', fx: [['trashGold', 1, 2]] }, oath: 'oneDie', oathText: 'Бросайте только один кубик.',
      cards: ['shriver', 'fortune'] },
  };
  // ---------- ритуалы (11.4): у каждой веры один, id = ключ веры. Всё за один ход, без действия:
  // 5 карт двора ролей веры (roles; 'distinct' — пяти разных ролей) из колоды, руки и сброса + 5 своих владений уходят из игры,
  // самому бедному сопернику — 20🪙 (R.ritualCards, R.ritualEstates, R.ritualAlms). Награда — чудо до конца партии (miracle.mods).
  // Грех мешает ритуалу и глушит чудо — кроме веры с sinOk (Алая Чаша) и Магистра Целестина
  const RITUALS = {
    blade: { faith: 'blade', name: 'Кровавая клятва', roles: ['knight', 'spy'],
      miracle: { name: 'Неудержимое войско', text: 'Все ваши осады +2⚔️. В начале хода можно бесплатно осадить любого соперника, +3⚔️ (проиграли — отдайте ему 3🪙).', mods: { siege: 2, freeSiege: 3 } } },
    grain: { faith: 'grain', name: 'Великая жатва', roles: ['merchant', 'priest'],
      miracle: { name: 'Земля обетованная', text: 'В начале хода ваши 🟦 Земли приносят доход. Сработала Земля — срабатывает ещё раз.', mods: { landDawn: 1, landDouble: 1 } } },
    flame: { faith: 'flame', name: 'Шедевр', roles: ['merchant', 'knight'],
      miracle: { name: 'Вечный горн', text: 'В начале хода ваши 🟩 Ремёсла приносят доход. Сработало Ремесло — срабатывает ещё раз.', mods: { craftDawn: 1, craftDouble: 1 } } },
    chalice: { faith: 'chalice', name: 'Семь печатей', roles: ['spy', 'merchant'],
      miracle: { name: 'Порок во благо', text: 'Наказания ваших грехов не действуют. В начале хода +2🪙 за каждый ваш грех.', mods: { sinNoPen: 1, sinGold: 2 } } },
    coven: { faith: 'coven', name: 'Шабаш', roles: ['spy', 'priest'],
      miracle: { name: 'Чёрная порча', text: 'В начале хода одно владение соперника на ваш выбор — в руинах. Беды вас не трогают.', mods: { hexRuin: 1, bedaImmune: 1 } } },
    star: { faith: 'star', name: 'Великая библиотека', roles: ['scholar', 'priest'],
      miracle: { name: 'Всеведение', text: '+2 карты в руку. Выпал дубль на двух кубиках — сделайте ещё один ход.', mods: { hand: 2, extraTurn: 1 } } },
    harvest: { faith: 'harvest', name: 'Великая ярмарка', roles: ['merchant', 'scholar'],
      miracle: { name: 'Золотой век', text: 'Раз в ход покупка на рынке не тратит действие. Знамёна вам на 3🪙 дешевле.', mods: { fairAny: 1, regCheap: 3 } } },
    shade: { faith: 'shade', name: 'Ночной совет', roles: ['spy', 'scholar'],
      miracle: { name: 'Тысяча глаз', text: 'Каждый ваш шпионаж +3🔗. В начале хода возьмите в руку карту из сброса соперника — в конце хода она вернётся.', mods: { spy: 3, borrow: 1 } } },
    cathedral: { faith: 'cathedral', name: 'Освящение собора', roles: ['priest', 'knight'],
      miracle: { name: 'Небесный стяг', text: 'Для победы вам нужно на одно знамя меньше — того яруса, которого не хватает.', mods: { goalMinus: 1 } } },
    order: { faith: 'order', name: 'Ключи от престола', roles: 'distinct',
      miracle: { name: 'Королевский двор', text: 'Все ваши карты двора играются со свитой. +1 карта в руку.', mods: { allyAll: 1, hand: 1 } } },
  };
  const RITUAL_ROLES = (W) => (W.roles === 'distinct' ? Object.keys(ROLES) : W.roles);
  // условие ритуала словами: «5 карт Рыцарей или Шпионов, 5 владений, 20🪙 самому бедному»
  function ritualText(W, cards = 5, est = 5, alms = 20) {
    const who = W.roles === 'distinct' ? `${cards} карт двора пяти разных ролей` : `${cards} ${plural(cards, 'карта', 'карты', 'карт')} ${W.roles.map(r => ROLE_GEN[r]).join(' или ')}`;
    return `${who}, ${est} ${plural(est, 'владение', 'владения', 'владений')} и ${alms}🪙 самому бедному сопернику`;
  }
  const ROLE_GEN = { merchant: 'Купцов', scholar: 'Учёных', knight: 'Рыцарей', spy: 'Шпионов', priest: 'Жрецов' };
  const STEP_NAME = {};
  // обряд (11.4) бесплатный: текст — только эффект
  function riteCostText() { return ''; }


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
      case 'goldPerSin': return `+${a}🪙 за каждый ваш грех`;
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
      case 'estateBuys': return `+${a} действие в этот ход — только на покупку владения`; // 11.15: Старшина гильдии
      case 'discount': return `следующая покупка на рынке в этот ход дешевле на ${a}🪙`;
      case 'fairCourt': return `Ярмарка: в этот ход купите карту двора, не тратя действие (купленная — ${RULES.gainTo === 'deck' ? 'в колоду' : 'в сброс'}, не в руку)`; // аудит: была «в сброс» — с 11.0 купленное замешивается в колоду (gainTo), а не в руку и у Льва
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
        if (b === 'distract') return `Шпионаж (+${a}🔗): удача — его лорд на ваш выбор не действует до конца его следующего хода`;
        if (b === 'riot') return `Шпионаж (+${a}🔗): удача — в его следующий ход содержание его великих лордов на ${c}🪙 дороже`;
        if (b === 'arson') return `Шпионаж (+${a}🔗): удача — соперник теряет ${c}🪙`;
        if (b === 'denounce') return `Шпионаж (+${a}🔗): удача — соперник сбрасывает ${c} ${plural(c, 'случайную карту', 'случайные карты', 'случайных карт')} из руки`;
        if (b === 'slander') return `Шпионаж (+${a}🔗): удача — в свой следующий ход он не покупает карты двора`;
        if (b === 'handCard') return `Шпионаж (+${a}🔗): удача — случайная карта из его руки — вам в руку`; // аудит: Шёпот розы писал просто «Шпионаж»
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
      case 'raidNow': return b ? 'ваш лучший 🟥 Набег срабатывает прямо сейчас — у каждого соперника' : a ? `каждый ваш 🟥 Набег прямо сейчас забирает у каждого соперника ${a}🪙` : 'ваши 🟥 Набеги срабатывают прямо сейчас — у каждого соперника'; // b — только лучший (11.5, Дом Змея)
      case 'landUp': return `одна ваша 🟦 Земля до конца партии приносит на ${a}🪙 больше`;
      case 'sleep': return `до броска: в этот ход не бросайте кубики — вместо этого +${a}🪙 за каждую вашу 🟦 Землю`;
      case 'goldPerPlay': return `+${a}🪙 за каждую карту, сыгранную вами в этот ход (и эту тоже)`;
      case 'goldPerRole': return `+${a}🪙 за каждую роль среди карт, сыгранных вами в этот ход (и этой тоже)`;
      case 'swapHand': return 'ваша карта из руки — на случайную из руки соперника';
      case 'drawPerStage': return `возьмите ${cards(a)}; есть вера — ещё по карте за каждую её ступень`;
      case 'truce': return `🧱 Стены +${a || 10} до вашего следующего хода`;
      case 'unseat': return 'опала: отправьте одного придворного соперника в его сброс';
      case 'hex': { // 11.5, Дом Ворона: беда — от лица соперника («его», а не «ваша»)
        const d = ESTATES[a] || {}, own = { blight: 'его самая дорогая 🟦 Земля — в руинах', evileye: 'в следующий ход он бросает только один кубик', banditpost: 'он отдаёт по 2🪙 каждому сопернику' };
        const rest = b === 'cheap' ? ' (самая дешёвая)' : ''; // 11.12: 'one' — «Мор» с передышкой: только соперник без Земли в руинах
        // 11.25: без слова «порча» и без двух тире подряд — было «порча: беда «Неурожай» бьёт соперника без Земли в руинах — его самая дорогая Земля — в руинах»
        return `беда «${d.name || a}» бьёт соперника на ваш выбор${b === 'one' ? ', у которого все Земли целы' : ''}: ${own[a] || (d.badText || '').replace(/^./, (x) => x.toLowerCase())}${rest}`;
      }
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
    if (d.fairCourt) x.push(`в этот ход карта двора без траты действия (купленная — ${RULES.gainTo === 'deck' ? 'в колоду' : 'в сброс'}, не в руку)`); // аудит: как у «Королевской милости» — и у Льва не в руку
    if (d.courtDisc) x.push(`следующая карта двора в этот ход на ${d.courtDisc}🪙 дешевле`);
    if (d.faithTwice) x.push('есть вера — срабатывает ещё раз');
    return x;
  }
  function estateText(d) {
    let s;
    if (d.t === 'bad') return (d.badText || '').replace(/\.$/, ''); // аудит: проклятие — что делает беда (было «+0🪙», у Пепелища ещё «стены +-2»)
    if (d.t === 'wall') return `🧱 Стены +${d.walls}. Захватить нельзя`;
    if (d.t === 'raid') s = `Заберите ${d.inc}🪙 у того, чей ход`;
    else if (d.t === 'hold') s = `Заберите ${d.inc}🪙 у самого богатого соперника`;
    else if (d.per === 'land') s = `+${d.perN}🪙 за каждую вашу 🟦 Землю`;
    else if (d.per === 'raid') s = `+${d.perN}🪙 за каждый ваш 🟥 Набег`;
    else if (d.per === 'craft') s = `+${d.perN}🪙 за каждое ваше 🟩 Ремесло`;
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
    return parts.join(' ');
  }

  // ---------- 11.7, очередь 8: аномалии и открытия ----------
  // Аномалия — особое правило на всю партию: одна случайная, видна с начала (модуль «Аномалии»).
  //   kind: 'soft' — меняет числа, 'rule' — меняет правило; needs — модуль, без которого её нет
  //   art — рисунок: с 11.25 у каждой аномалии свой (a_<id>.svg; до этого 9 общих рисунков на 30 карт, решение 8А)
  //   фон рисунков — синий, как рамка аномалий; рисунки собирает src/mkart.js по таблице src/artmap.js
  //   mods — свойства каждому игроку (как у знамён и вер); rule — правило партии (читает движок); trig — триггер каждому игроку
  //   setup — раздача в начале партии: 'vassal' (вассал из колоды), 'estate' (владение из колоды), 'gold' (+setupGold🪙)
  const ANOM = {
    harvest: { name: 'Урожайный год', icon: '🌾', kind: 'soft', art: 'a_harvest', text: 'Все 🟦 Земли приносят +1🪙.', mods: { blueBonus: 1 } },
    crafts: { name: 'Век ремёсел', icon: '🔨', kind: 'soft', art: 'a_crafts', text: 'Все 🟩 Ремёсла приносят +1🪙.', mods: { greenBonus: 1 } },
    banditry: { name: 'Разбойный век', icon: '🏴', kind: 'soft', art: 'a_banditry', text: 'Все 🟥 Набеги забирают +1🪙.', mods: { redBonus: 1 } },
    bounty: { name: 'Щедрая казна', icon: '💰', kind: 'soft', art: 'a_bounty', text: 'Каждому +1🪙 в начале хода.', mods: { startGold: 1 } },
    inherit: { name: 'Богатое наследство', icon: '💎', kind: 'soft', art: 'a_inherit', text: 'В начале партии каждому +6🪙.', setup: 'gold', setupGold: 6 },
    fair: { name: 'Великая ярмарка', icon: '🎪', kind: 'soft', art: 'a_fair', text: 'Всё на рынке всем на 1🪙 дешевле.', mods: { marketDiscount: 1 } },
    heralds: { name: 'Зов знамён', icon: '🚩', kind: 'soft', art: 'a_heralds', text: 'Все знамёна на 1🪙 дешевле.', mods: { regCheap: 1 } },
    books: { name: 'Век книг', icon: '📚', kind: 'soft', art: 'a_books', text: 'Первые 8 кругов: отстаёте от лидера по знамёнам — +1 карта в руку.', mods: { handBehind: 1 }, to: 8 }, // 11.20: только первые 8 кругов (было всю партию: Розы +10, Волки +9); 11.19: было «у каждого +1 карта» (Лев +17, Сова −14)
    walls: { name: 'Время крепостей', icon: '🧱', kind: 'soft', art: 'a_walls', needs: 'sieges|spy', text: 'Первые 8 кругов у всех 🧱 Стены +2.', mods: { walls: 2 }, to: 8 }, // 11.19: было всю партию (Волк −27, Роза −19)
    intrigue: { name: 'Время интриг', icon: '🕸', kind: 'soft', art: 'a_intrigue', needs: 'spy', text: 'Первые 8 кругов каждый шпионаж +2🔗.', mods: { spy: 2 }, to: 8 }, // 11.19: было всю партию (Роза +21)
    piety: { name: 'Благочестивый век', icon: '🕯', kind: 'soft', art: 'a_piety', needs: 'faith', text: 'Каждый обряд — ещё +1🪙.', mods: { riteGold: 1 } },
    warfare: { name: 'Время войны', icon: '⚔️', kind: 'soft', art: 'a_warfare', needs: 'sieges', text: 'Первые 8 кругов каждая осада +2⚔️.', mods: { siege: 2 }, to: 8 }, // 11.19: было всю партию (Волк +21)
    fortune: { name: 'Колесо фортуны', icon: '🎡', kind: 'rule', art: 'a_fortune', text: 'В конце своего хода бросьте кубик: выпало 6 — ещё один ход. Если и так ходите ещё раз (дубль) — не бросайте.', rule: { wheel: 6 } }, // 11.19: было «дубль — ещё один ход»: дубль только на двух кубиках, а Олени, Львы, Медведи бросают один (Волк +22, Змей +20)
    dice: { name: 'Вещие кости', icon: '🎲', kind: 'rule', art: 'a_dice', text: 'Раз в ход каждый может перебросить кубики.', mods: { reroll: 1 } },
    hands: { name: 'Горячая пора', icon: '✋', kind: 'rule', art: 'a_hands', text: 'Первые 2 круга +1 действие в ход: рынок или знамя.', mods: { buys: 1 }, to: 2 }, // 11.20: 2 круга (было 4: Волки −14, Быки +9,5); 11.19: было всю партию (Волк −30, Бык +16)
    flow: { name: 'Бурный рынок', icon: '🌊', kind: 'rule', art: 'a_flow', text: 'В начале каждого круга самые старые карты рядов владений и двора замешиваются в колоды, открываются новые.', rule: { flow: 1 } },
    short: { name: 'Скорая коронация', icon: '👑', kind: 'rule', art: 'a_short', text: 'Для победы нужно на 1 вассала меньше.', rule: { needV: -1 } },
    nobles: { name: 'Знать при дворе', icon: '🏰', kind: 'rule', art: 'a_nobles', text: 'В начале партии каждый бесплатно получает вассала из колоды.', setup: 'vassal' },
    landgrant: { name: 'Раздача земель', icon: '📜', kind: 'rule', art: 'a_landgrant', text: 'В начале партии каждый по очереди открывает верхние карты колоды владений, пока не выйдет владение ценой до 4🪙 (не беда), и берёт его бесплатно. Остальные открытые замешайте обратно.', setup: 'estate' },
    loyal: { name: 'Верные вассалы', icon: '🤝', kind: 'rule', art: 'a_loyal', text: 'Вассалы служат без содержания.', rule: { vasFree: 1 } },
    craftany: { name: 'Ремесленный подъём', icon: '⚙️', kind: 'rule', art: 'a_craftany', text: '🟩 Ремёсла приносят доход и в чужой ход.', mods: { craftAny: 1 } },
    raidown: { name: 'Лихие люди', icon: '🏹', kind: 'rule', art: 'a_raidown', text: 'Первые 8 кругов 🟥 Набеги срабатывают и на броске своего хозяина — тогда платит банк.', mods: { redOwn: 1 }, to: 8 }, // 11.19: было всю партию (Ворон +17, Змей +16)
    lucky7: { name: 'Счастливая семёрка', icon: '7️⃣', kind: 'rule', art: 'a_lucky7', text: 'Выпало 7 — бросивший получает +2🪙 и карту.', trig: [{ on: { ev: 'roll', sum: [7] }, fx: [['gold', 2], ['draw', 1]] }] },
    neighbors: { name: 'Добрые соседи', icon: '🏘', kind: 'rule', art: 'a_neighbors', text: 'На кубиках соседние числа — каждый игрок получает +1🪙.', trig: [{ on: { ev: 'anyRoll', dice: 'adj' }, fx: [['gold', 1]] }] },
    evenodd: { name: 'Чёт и нечет', icon: '☯️', kind: 'rule', art: 'a_evenodd', text: 'Оба кубика чётные — бросивший +2🪙. Оба\u00a0нечётные — бросивший берёт карту.', trig: [{ on: { ev: 'roll', dice: 'even' }, fx: [['gold', 2]] }, { on: { ev: 'roll', dice: 'odd' }, fx: [['draw', 1]] }] },
    luxtax: { name: 'Налог на роскошь', icon: '🏛', kind: 'rule', art: 'a_luxtax', text: 'В начале своего хода: если у вас 12🪙 и больше — отдайте 2🪙 в банк.', rule: { luxTax: 2, luxFrom: 12 } },
    mercy: { name: 'Народная милость', icon: '🫶', kind: 'rule', art: 'a_mercy', text: 'Отстаёте от лидера на 2 знамени и больше — в начале хода +3🪙.', rule: { mercy: 3, mercyGap: 2 } },
    retire: { name: 'Великая отставка', icon: '🔄', kind: 'rule', art: 'a_retire', text: 'Отставка: сбросьте одну карту — возьмите 2 и +1🪙.', mods: { retireGold: 1 } }, // 11.19: было «3 карты вместо 2» (Солнце +14, Сова −14)
    earlydisc: { name: 'Время открытий', icon: '⏩', kind: 'rule', art: 'a_earlydisc', needs: 'disc', text: 'Открытия — на 4-м и 7-м круге вместо 6-го и 9-го.', rule: { discAt: [4, 7] } },
    truce: { name: 'Королевский мир', icon: '🕊', kind: 'rule', art: 'a_truce', needs: 'sieges|spy', text: 'Первые 3 круга нельзя нападать и шпионить.', rule: { truce: 1 }, to: 3 }, // 11.19: было 5 кругов (Волк −13); срок — общий у аномалий (to)
  };
  // Открытие — постоянное свойство до конца партии (решение 5А). Малые — на 6-м круге, большие — на 9-м (4А).
  // Каждый выбирает одно из четырёх случайных (6А); выбор видят все.
  // С 11.25 у каждого открытия свой рисунок (малые — d_<id>.svg; до этого у всех малых был один указатель, решение 8А).
  const DISC = {
    route: { size: 's', name: 'Торговый путь', icon: '🐪', text: '+2🪙 в начале хода.', mods: { startGold: 2 } },
    soil: { size: 's', name: 'Плодородные почвы', icon: '🌱', art: 'd_soil', text: 'Ваши 🟦 Земли приносят +1🪙.', mods: { blueBonus: 1 } },
    tools: { size: 's', name: 'Новые инструменты', icon: '🔧', art: 'd_tools', text: 'Ваши 🟩 Ремёсла приносят +1🪙.', mods: { greenBonus: 1 } },
    trails: { size: 's', name: 'Тайные тропы', icon: '🥾', art: 'd_trails', text: 'Ваши 🟥 Набеги забирают +1🪙.', mods: { redBonus: 1 } },
    heraldry: { size: 's', name: 'Геральдика', icon: '🛡', art: 'd_heraldry', text: 'Знамёна вам на 1🪙 дешевле.', mods: { regCheap: 1 } },
    paper: { size: 's', name: 'Бумага', icon: '📜', art: 'd_paper', text: '+1 карта в руку.', mods: { hand: 1 } },
    lens: { size: 's', name: 'Подзорная труба', icon: '🔍', art: 'd_lens', text: 'Раз в ход можно перебросить кубики.', mods: { reroll: 1 } },
    guild: { size: 's', name: 'Купеческая гильдия', icon: '⚖️', art: 'd_guild', text: 'Всё на рынке вам на 1🪙 дешевле.', mods: { marketDiscount: 1 } },
    toll: { size: 's', name: 'Мытня', icon: '🚧', art: 'd_toll', text: 'Соперник купил что-то на рынке — забираете у него 1🪙.', mods: { buyToll: 1 } },
    powder: { size: 's', name: 'Порох', icon: '💥', art: 'd_powder', needs: 'sieges', text: 'Каждая ваша осада +2⚔️.', mods: { siege: 2 } },
    cipher: { size: 's', name: 'Шифры', icon: '🔐', art: 'd_cipher', needs: 'spy', text: 'Каждый ваш шпионаж +2🔗.', mods: { spy: 2 } },
    masonry: { size: 's', name: 'Каменная кладка', icon: '🧱', art: 'd_masonry', needs: 'sieges|spy', text: 'Ваши 🧱 Стены +3.', mods: { walls: 3 } },
    relics: { size: 's', name: 'Мощи святых', icon: '🕯', art: 'd_relics', needs: 'faith', text: 'Каждый ваш обряд — ещё +2🪙.', mods: { riteGold: 2 } },
    print: { size: 'b', name: 'Книгопечатание', icon: '📖', art: 'v_biblio', text: '+2 карты в руку.', mods: { hand: 2 } },
    bank: { size: 'b', name: 'Банк', icon: '🏦', art: 'v_treasury', text: 'В начале хода +1🪙 за каждые 5🪙 в казне.', mods: { savings: 1 } },
    works: { size: 'b', name: 'Мануфактура', icon: '⚒', art: 'v_forge', text: 'Ваши 🟩 Ремёсла приносят доход и в чужой ход.', mods: { craftAny: 1 } },
    irrig: { size: 'b', name: 'Орошение', icon: '💧', art: 'v_mill', text: 'Сработала ваша 🟦 Земля — срабатывает ещё раз.', mods: { landDouble: 1 } },
    astro: { size: 'b', name: 'Астрономия', icon: '🔭', art: 'v_observ', text: 'Ваш бросок: дубль на двух кубиках — сделайте ещё один ход.', mods: { extraTurn: 1 } }, // аудит: как в движке
    diplo: { size: 'b', name: 'Дипломатия', icon: '✉️', art: 'v_envoy', text: 'Знамёна вам на 3🪙 дешевле.', mods: { regCheap: 3 } },
    post: { size: 'b', name: 'Почта', icon: '🐎', art: 'v_courier', text: 'Раз в ход покупка на рынке не тратит действие.', mods: { fairAny: 1 } },
    mint: { size: 'b', name: 'Монетный двор', icon: '🪙', art: 'v_mint', text: '+4🪙 в начале хода.', mods: { startGold: 4 } },
    academy: { size: 'b', name: 'Академия', icon: '🎓', art: 'v_academy', text: 'Все ваши карты двора играются со свитой.', mods: { allyAll: 1 } },
    fleet: { size: 'b', name: 'Флот', icon: '⛵', art: 'v_fleet', text: 'Ваши 🟥 Набеги срабатывают и на вашем броске — тогда платит банк.', mods: { redOwn: 1 } },
    cadastre: { size: 'b', name: 'Кадастр', icon: '🗺', art: 'v_surveyor', text: 'Бонус провинции у вас — до +5🪙 (а не до +3🪙).', mods: { provCapPlus: 2 } },
    army: { size: 'b', name: 'Регулярная армия', icon: '🗡', art: 'v_armory', needs: 'sieges', text: 'В начале хода можно бесплатно осадить любого соперника, +3⚔️ (проиграли — отдайте ему 3🪙).', mods: { freeSiege: 3 } },
    police: { size: 'b', name: 'Тайная полиция', icon: '🕵️', art: 'v_network', needs: 'spy', text: 'В начале хода — шпионаж без карты (+1🔗); удача — украдите 2🪙.', mods: { freeSpy: 1 } }, // аудит: +1🔗 — как в движке
  };
  for (const id in DISC) if (!DISC[id].art) DISC[id].art = 'v_road'; // «Торговый путь» — указатель (до 11.25 — общий рисунок всех малых открытий)

  // ---------- модули: части правил, которые можно выключить ----------
  const MODULES = {
    lords: { hidden: true, name: 'Лорды', short: 'Лорды', icon: '🪖', desc: 'Ряд из 3 лордов и Наследник Дома: сильные свойства. Для победы — ещё 4 лорда.' },
    great: { hidden: true, name: 'Великие лорды', short: 'Великие лорды', icon: '👑', desc: `Ряд из 3 великих лордов: власть над столом, но содержание каждый ход. Для победы — ещё ${RULES.needG}.` }, // аудит: было «ещё 2»
    faith: { hidden: true, name: 'Вера', short: 'Вера', icon: '🕯', desc: '10 вер, в партии — 4 случайные. Принимают бесплатно, по условию веры. У каждой — три ступени блага, обряд, обет, две карты веры для того, кто примет её первым, и ритуал: чудо до конца игры.' },
    plots: { member: 'court', hidden: true, name: 'Замыслы', short: 'Двор', icon: '🪑', ownIcon: '⏳', desc: 'Карты с ⏳ и замыслом можно отложить рубашкой вверх ради усиленного эффекта.' },
    seats: { member: 'court', hidden: true, name: 'Придворные', short: 'Двор', icon: '🪑', ownIcon: '🪑', desc: 'Карту можно не сыграть, а посадить ко двору ради постоянного свойства. Мест: 2 + 1 за каждого лорда.' },
    balance: { hidden: true, name: 'Зависть и поддержка', short: 'Баланс', icon: '🫱', desc: 'Лидер по знамёнам платит, отстающие получают золото.' },
    // v10.25 (решение владельца): «Вражда» разделена на четыре модуля — Осады, Шпионаж, Беды, Твердыни
    sieges: { name: 'Осады', short: 'Осады', icon: '⚔️', desc: 'Осады владений: победа — владение соперника в руинах и 2🪙 с него. Защита — 🧱 Стены.' },
    spy: { name: 'Шпионаж', short: 'Шпионаж', icon: '🗝', desc: 'Кража, вымогательство, переманивание вассалов, запрет найма. Бросок «🔗 против стражи», откуп.' },
    bad: { name: 'Беды', short: 'Беды', icon: '⬛', desc: '6 проклятий в колоде владений (с «Осадами» — 7) и 4 козни в колоде двора, каждой беды по 3 копии: открылись на рынке — все бросают кубик, беда один раз бьёт того, у кого меньше, и уходит из игры. Чёрные знамёна.' }, // аудит: было «8 проклятий» — с «Верой», она спрятана
    // очередь 12 (решение владельца): «Вера» спрятана, грехи — свой модуль
    sins: { name: 'Грехи', short: 'Грехи', icon: '😈', desc: '7 грехов лежат открыто. Условие греха выполнено — он уходит в колоду двора, а из ряда его берёт тот, у кого условие выполнено: сразу сильный эффект, дальше наказание, пока грех у вас. Семь грехов у одного — призыв. С «Грехами» в игре Дом Солнца — праведники.' },
    holds: { name: 'Твердыни', short: 'Твердыни', icon: '🟪', desc: 'Ряд 🟪 твердынь: на вашем броске каждая забирает золото у самого богатого соперника.' },
    // объединённые модули: включаются целиком, внутри — правила двух прежних
    // 11.0: «Придворные» убраны — в модуле остались замыслы
    // 11.2, очередь 3: странники — свой ряд из 3, наём за действие, не больше 4 у игрока (11.16), для победы не считаются
    wand: { name: 'Странники', short: 'Странники', icon: '🥾', desc: 'Ряд из 3 странников: наём — действие, у вас не больше 4. Каждому — своё содержание 1–4🪙; не заплатили — уходит. Для победы не считаются.' },
    // 11.7, очередь 8: аномалия — одно особое правило на партию; открытия — на 6-м и 9-м круге каждый выбирает одно из четырёх
    anom: { name: 'Аномалии', short: 'Аномалии', icon: '🌀', desc: 'Одна случайная аномалия на партию — особое правило для всех, видно с начала: урожайный год, бурный рынок, королевский мир… Всего 29.' }, // аудит: 30-я («Благочестивый век») — только с «Верой», она спрятана
    disc: { name: 'Открытия', short: 'Открытия', icon: '💡', desc: 'На 6-м круге каждый выбирает одно малое открытие из четырёх случайных, на 9-м — одно большое. Открытие — ваше свойство до конца партии.' },
    court: { group: ['plots'], name: 'Замыслы', short: 'Замыслы', icon: '⏳', desc: 'Карту двора с ⏳ или замыслом можно не сыграть, а отложить рубашкой вверх ради сильного эффекта: ⏳ подготовка — в начале вашего следующего хода, замысел — на бросок (дубль, оба чётные, оба нечётные, соседние числа) или покупку соперника.' },
  };
  const MODULE_KEYS = Object.keys(MODULES).filter(k => !MODULES[k].group); // внутренние ключи правил
  // модули на выбор: лорды теперь в основе, «Баланс» убран (его заменил догоняющий наём)
  const MODULE_PICK = ['sins', 'sieges', 'spy', 'bad', 'court', 'wand', 'anom', 'disc']; // 11.0: Твердыни убраны; 11.2: + Странники // модули на выбор (Союзы убраны; великие лорды — это длина партии)
  // длина партии: короткая — только вассалы, средняя — + лорды, длинная — + великие лорды
  const LENGTHS = {
    short: { name: 'Короткая', mods: [], desc: 'Только вассалы, каждый — 1🪙 содержания в ход. Цель — 8 вассалов, около 14 кругов.' },
    medium: { name: 'Средняя', mods: ['lords'], desc: 'Вассалы и лорды. Цель — 8 вассалов и 4 лорда, около 21 круга. Содержание в ход: вассал 1🪙, лорд 2🪙.' },
    long: { name: 'Длинная', mods: ['lords', 'great'], desc: 'Ещё и великие лорды: цель — 8 вассалов, 4 лорда и 4 великих лорда, около 26 кругов. Великий лорд — 4🪙 содержания в ход.' },
  };
  const modMembers = (k) => (MODULES[k] && MODULES[k].group) || [k];
  const PRESETS = {
    intro: { name: 'Знакомство', desc: 'Первая партия: владения, карты двора и вассалы, цель — 8 вассалов. Вдвоём берите Оленей и Львов — это равная пара.', modules: [] },
    basic: { name: 'Базовая', desc: 'Владения, карты двора, вассалы и лорды. Цель — 8 вассалов и 4 лорда.', modules: ['lords'] },
    full: { name: 'Полная', desc: 'Все правила. Цель — 8 вассалов, 4 лорда и 4 великих лорда.', modules: MODULE_KEYS.filter(k => k !== 'balance' && k !== 'faith' && !RULES.off11.includes(k)) }, // очередь 12: без «Веры»
  };
  // что без модуля теряет смысл: такие Дома недоступны, такие карты убираются из колод
  const NEEDS = {
    house: { wolf: 'sieges', rose: 'spy', sun: 'sins', raven: 'bad' }, // 11.11: Солнце — праведники против грехов (было «Вера»)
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
  NEEDS.anom = {}; for (const id in ANOM) if (ANOM[id].needs) NEEDS.anom[id] = ANOM[id].needs; // 11.7: аномалия без своего модуля в партию не выпадает
  NEEDS.disc = {}; for (const id in DISC) if (DISC[id].needs) NEEDS.disc[id] = DISC[id].needs;
  NEEDS.faith = {}; for (const f in FAITHS) if (FAITHS[f].needs) NEEDS.faith[f] = FAITHS[f].needs; // 11.4: вера без своего модуля в партию не выходит
  NEEDS.ritual = {}; for (const id in RITUALS) { const n = FAITHS[RITUALS[id].faith].needs; if (n) NEEDS.ritual[id] = 'faith&' + n; }
  for (const id in COURT) if (COURT[id].faith) NEEDS.court[id] = 'faith';
  Object.assign(NEEDS.court, { tollkeeper: 'plots', reseller: 'plots', lender: 'plots', firebugs: 'plots', eavesdrop: 'plots', dicer: 'plots', tallyman: 'plots', almoner: 'plots', ambushers: 'plots', sin_pride: 'sins', sin_greed: 'sins', sin_wrath: 'sins', sin_envy: 'sins', sin_gluttony: 'sins', sin_sloth: 'sins', sin_lust: 'sins', arson: 'bad', denounce: 'bad', slander: 'bad', poisonfeast: 'bad', courtesan: 'spy', agitator: 'spy', torchman: 'spy', trebuchet: 'sieges', dreamer: 'seats', astrologer: 'seats', chronicler: 'seats',
    chamberlain: 'seats', revels: 'seats', augur: 'seats', gatekeeper: 'seats', huntsman: 'seats', cupbearer: 'seats', confessor: 'seats', gossip: 'seats' });
  // 11.0: «Придворных» нет — их карты остаются обычными картами двора (основной эффект при розыгрыше)
  if (RULES.off11.includes('seats')) for (const id in NEEDS.court) if (NEEDS.court[id] === 'seats') delete NEEDS.court[id];
  // убранные карты — убрать и из списка зависимостей
  { const SRC = { court: COURT, estate: ESTATES, ban: BAN, house: HOUSES }; for (const k in SRC) for (const id in NEEDS[k] || {}) if (!SRC[k][id]) delete NEEDS[k][id]; }
  // имя знамени для журнала и подсказок: «Томас Хейл, смотритель дорог»
  const regName = (def) => (def.title ? `${def.name}, ${def.title}` : def.name);
  const tierOf = (id) => (BAN[id] ? BAN[id].tier : null);
  const heirOf = (h) => HOUSES[h] && HOUSES[h].heir;

  // 11.12: текст способности Дома со строками, которые зависят от модулей (abilityMod: { модуль: текст }).
  // on(k) — включён ли модуль; без on (правила, каталог) — все строки с пометкой модуля
  const houseAbility = (h, on) => { const x = HOUSES[h]; if (!x) return ''; const w = on && Object.keys(x.abilityWith || {}).find(k => on(k)); const add = Object.entries(x.abilityMod || {}).filter(([k]) => (!on || on(k)) && k !== w).map(([k, t]) => on ? t : `${t.replace(/\.$/, '')} (модуль «${(MODULES[k] || { name: k }).name}»).`); return [w ? x.abilityWith[w] : x.ability, ...add].join(' '); };
  return { houseAbility, ANOM, DISC, MODULES, MODULE_KEYS, MODULE_PICK, LENGTHS, modMembers, PRESETS, NEEDS, regName, tierOf, heirOf, SYMS, SYM, SYM_NAME, DIRS, TIERS, RULES, PROV, ETYPE, ESTATES, ROLES, COURT, HOUSES, BAN, FAITHS, RITUALS, RITUAL_ROLES, ritualText, ROLE_GEN, STEP_NAME, riteCostText, fxText, fxLine, estateText, perkText, numText, reqText, plural, cards, banners };
})();
if (typeof module !== 'undefined') module.exports = DATA;
