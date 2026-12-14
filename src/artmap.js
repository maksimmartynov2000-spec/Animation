// Какой значок на каком рисунке карты (11.25). Значки — game-icons.net (CC BY 3.0), набор @iconify-json/game-icons.
// Рисунки собирает src/mkart.js: `node src/mkart.js` — все из этой таблицы, `node src/mkart.js a_harvest wall` — только названные.
//
// Запись: имя файла в src/dist/art (без .svg) → значок.
//   'sickle'                      — один значок, вписан в круг (112 единиц по большей стороне)
//   { g: 'sickle', size, dx, dy } — то же с поправкой размера и сдвига (единицы рисунка 220 × 164)
//   { parts: [{ g, size, x, y, rot, fill, op }] } — составной рисунок: каждый значок со своим размером и центром (x, y);
//                                   op — прозрачность (фигура на втором плане), fill — свой цвет (например, тёмный знак на светлой вывеске)
//   { icon: 'anom' }              — силуэт значка самой игры (src/dist/icons/i_anom.svg)
//   bg: 'anom' | 'disc'           — фон нового файла (аномалии — синий, малые открытия — бирюза);
//                                   у существующего файла фон не трогаем — меняется только фигура
// Один значок — одна карта: повторы (три подзорные трубы, два храма, две луны) убраны в 11.25.
module.exports = {
  // ---------- аномалии: у каждой свой рисунок (было 9 общих на 30 карт) ----------
  a_harvest: { g: 'grain', size: 107, dx: 2, bg: 'anom' }, // Урожайный год: мешок зерна (серп рядом с молотом «Века ремёсел» читался бы как серп и молот)
  a_crafts: { g: 'hammer-nails', bg: 'anom' }, // Век ремёсел
  a_banditry: { g: 'robber', size: 111, dx: 1, bg: 'anom' }, // Разбойный век
  a_bounty: { g: 'gold-stack', bg: 'anom' }, // Щедрая казна
  a_inherit: { g: 'cash', bg: 'anom' }, // Богатое наследство
  a_fair: { g: 'price-tag', bg: 'anom' }, // Великая ярмарка
  a_heralds: { g: 'flying-flag', bg: 'anom' }, // Зов знамён
  a_books: { g: 'enlightenment', bg: 'anom' }, // Век книг
  a_walls: { g: 'hill-fort', bg: 'anom' }, // Время крепостей
  a_intrigue: { g: 'carnival-mask', bg: 'anom' }, // Время интриг
  a_piety: { g: 'angel-outfit', bg: 'anom' }, // Благочестивый век
  a_warfare: { g: 'sword-clash', bg: 'anom' }, // Время войны
  a_fortune: { g: 'tarot-10-wheel-of-fortune', size: 106, dx: 3, bg: 'anom' }, // Колесо фортуны
  a_dice: { g: 'perspective-dice-six-faces-random', bg: 'anom' }, // Вещие кости
  a_hands: { g: 'fire-dash', size: 106, dx: 3, bg: 'anom' }, // Горячая пора: бегущий в пламени (песочные часы — значок замыслов, их здесь быть не должно)
  a_flow: { g: 'card-random', bg: 'anom' }, // Бурный рынок
  a_short: { g: 'coronation', bg: 'anom' }, // Скорая коронация
  a_nobles: { g: 'throne-king', bg: 'anom' }, // Знать при дворе
  a_landgrant: { g: 'hill-conquest', bg: 'anom' }, // Раздача земель
  a_loyal: { g: 'heart-shield', size: 108, dx: 2, bg: 'anom' }, // Верные вассалы
  a_craftany: { g: 'spinning-wheel', bg: 'anom' }, // Ремесленный подъём
  a_raidown: { g: 'hood', bg: 'anom' }, // Лихие люди
  a_lucky7: { g: 'horseshoe', bg: 'anom' }, // Счастливая семёрка
  a_neighbors: { g: 'village', size: 108, dx: 2, bg: 'anom' }, // Добрые соседи
  a_evenodd: { bg: 'anom', parts: [{ g: 'dice-six-faces-four', size: 62, x: 95, y: 68, rot: -10 }, { g: 'inverted-dice-3', size: 62, x: 135, y: 104, rot: 8 }] }, // Чёт и нечет
  a_luxtax: { g: 'big-diamond-ring', bg: 'anom' }, // Налог на роскошь
  a_mercy: { g: 'shining-heart', size: 106, dx: 3, bg: 'anom' }, // Народная милость
  a_retire: { g: 'card-discard', bg: 'anom' }, // Великая отставка
  a_earlydisc: { g: 'lantern-flame', bg: 'anom' }, // Время открытий
  a_truce: { g: 'laurel-crown', bg: 'anom' }, // Королевский мир

  // ---------- малые открытия: у каждого свой рисунок (был один указатель на все) ----------
  // «Торговый путь» остаётся с указателем (v_road.svg)
  d_soil: { g: 'ground-sprout', bg: 'disc' }, // Плодородные почвы
  d_tools: { g: 'stone-crafting', bg: 'disc' }, // Новые инструменты
  d_trails: { g: 'trail', size: 110, dx: 1, bg: 'disc' }, // Тайные тропы
  d_heraldry: { g: 'checked-shield', bg: 'disc' }, // Геральдика
  d_paper: { g: 'rolled-cloth', bg: 'disc' }, // Бумага (лист с загнутым краем)
  d_lens: { g: 'spyglass', size: 106, dx: 3, bg: 'disc' }, // Подзорная труба
  d_guild: { g: 'cellar-barrels', bg: 'disc' }, // Купеческая гильдия
  d_toll: { g: 'gate', size: 106, dx: 3, bg: 'disc' }, // Мытня
  d_powder: { g: 'cannon', bg: 'disc' }, // Порох
  d_cipher: { g: 'secret-book', size: 107, dx: 2, bg: 'disc' }, // Шифры
  d_masonry: { g: 'stone-wall', size: 106, dx: 3, bg: 'disc' }, // Каменная кладка
  d_relics: { g: 'spiked-halo', bg: 'disc' }, // Мощи святых
  v_observ: 'ringed-planet', // Астрономия (большое): труба — у «Подзорной трубы» и Магнуса
  v_treasury: 'piggy-bank', // Банк: копилка — монета за каждые 5 в казне (был тот же сундук, что у Корнелии)
  v_mint: { parts: [{ g: 'hammer-drop', size: 74, x: 112, y: 66 }, { g: 'token', size: 84, x: 108, y: 118 }] }, // Монетный двор: молот бьёт по монете (был сундук — как у «Сборщика»)
  v_armory: { g: 'pikeman', size: 114, dy: 1 }, // Регулярная армия: пикинёр (было то же оружие накрест, что у оружейника Эйвинда)
  v_mill: { g: 'aqueduct', size: 106, dx: 2.5 }, // Орошение: акведук (была ветряная мельница — к орошению не относится)
  v_academy: 'classical-knowledge', // Академия: книга на колонне (была та же стопка книг, что у Бродячего книжника)

  // ---------- владения ----------
  runestone: 'rune-stone', // Рунный камень (был менгир — читался как лист)
  shrine: 'dolmen', // Капище предков (были тории — не из мира игры)
  schemer: { g: 'two-shadows', size: 106, dx: 2.5 }, // Заговор (была марионетка — теперь у серого кардинала)
  armory: 'battle-gear', // Оружейная (был один кинжал)
  wolfden: { g: 'fangs', size: 96, dx: 6, dy: 4 }, // Волчье логово: пасть (был капкан); меньше и правее — не под плашкой цены
  meadery: 'raspberry', // Ягодная поляна (был куст-клякса)
  whisperhouse: 'lock-spy', // Дом шёпота (были глаза в листве)
  dovecote: 'bird-house', // Голубятня (была рваная птица)
  sunfield: 'sunflower', // Солнечная нива (был круг с изгородью)
  bull_forge: 'furnace', // Горн мастеров: горн с огнём (была наковальня — как у Кузницы; мехи читались плохо)
  bakery: { g: 'sliced-bread', size: 108, dx: 2 }, // Пекарня: тот же хлеб, по центру
  privateer: 'galley', // Верфь: корабль без парусов, на достройке (был тот же галеон, что у «Флота»)
  fishvillage: 'boat-fishing', // Рыбацкая деревня: рыбак в лодке (был траулер с краном — не из мира игры)
  piratecove: { g: 'pirate-hat', size: 104, dx: 6 }, // Пиратская бухта: треуголка с черепом (было надгробие)
  scriptorium: 'quill-ink', // Скрипторий: чернильница с пером (был тот же свиток, что у Сибиллы)
  ashes: { parts: [{ g: 'flame', size: 62, x: 126, y: 60 }, { g: 'damaged-house', size: 80, x: 104, y: 103 }] }, // Пепелище: руины и пламя (была груда обломков)
  dawntemple: { parts: [{ g: 'sun', size: 64, x: 110, y: 60, op: 0.55 }, { g: 'greek-temple', size: 82, x: 110, y: 100 }] }, // Храм зари: солнце встаёт за храмом (был тот же храм, что у «Храма урожая»)
  bull_guild: { parts: [{ g: 'hanging-sign', size: 99.8, x: 116, y: 85 }, { g: 'flat-hammer', size: 35.6, x: 116, y: 96.6, fill: '#1d3f72' }] }, // Цеховой двор: вывеска с молотом (была пустая вывеска)
  raven_nest: { parts: [{ g: 'raven', size: 70, x: 104, y: 64 }, { g: 'nest-eggs', size: 76, x: 112, y: 110 }] }, // Воронье гнездо: ворон над гнездом (были птенцы)

  // ---------- двор ----------
  agitator: 'fist', // Смутьян (был мегафон)
  recruiter: 'rally-the-troops', // Вербовщик (были четыре стрелки)
  lender: 'pay-money', // Ростовщик (была пачка банкнот)
  reseller: 'swap-bag', // Перекупщик (были квадраты со стрелками)
  eavesdrop: 'human-ear', // Наушник (был шпион в очках — как у Сабины)
  almoner: 'receive-money', // Сборщик милостыни (была миска риса с палочками)
  dreamer: 'night-sky', // Толкователь снов (была та же луна, что у «Спячки»)
  gatekeeper: { g: 'guards', size: 106, dx: 3 }, // Привратник (была дверь с почтовой щелью)
  tallyman: 'abacus', // Счетовод (были зарубки)
  firebugs: { g: 'flaming-arrow', size: 108, dx: 2 }, // Поджигатели (была бутылка с огнём)
  gossip: 'lips', // Сплетница (были «облачка» переписки)
  owl_atlas: 'spell-book', // Звёздный атлас: книга со звёздами (был тот же глобус, что на карте модуля «Открытия»)

  // ---------- знамёна ----------
  b_fuller: 'wool', // Агнесса Фуллер, староста ремесленников (сукновалы — шерсть и спицы)
  b_ilanna: { g: 'archive-register', size: 111, dx: 0.5, dy: 0.5 }, // Иланна, хранительница архива
  b_ida: 'read', // Сестра Ида, библиотекарь: читающая (была книга с закладкой — не читалась)
  b_sabina: { g: 'six-eyes', size: 104, dx: 5 }, // Госпожа Сабина, хозяйка соглядатаев: много глаз (был шпион в шляпе и тёмных очках — не из мира игры)
  b_isabeau: 'glass-celebration', // Мадам Изабо, хозяйка пиров (была помада)
  b_elsa: 'crystal-ball', // Сестра Эльза, гадалка
  b_beata: { g: 'fireplace', size: 109, dx: 1, dy: 1.5 }, // Сестра Беата, хранительница приюта
  b_emmerich: 'scallop', // Брат Эммерих, паломник (раковина паломника)
  b_hilda: 'herbs-bundle', // Сестра Хильда, лекарка
  b_hartwig: 'caravel', // Гартвиг Ганзеец (был контейнеровоз)
  b_anselm: 'bookmarklet', // Ансельм Мудрый, королевский летописец
  b_rowena: 'jewel-crown', // Леди Ровена, наместница Запада
  b_bruno: 'crown-of-thorns', // Бруно, хранитель реликвий
  b_irmina: 'candle-holder', // Мать Ирмина: +1🪙 за каждую свечу (была пагода)
  b_oswin: { g: 'ionic-column', size: 108, dx: 1.5, dy: 0.5 }, // Аббат Освин, строитель храмов
  b_elvira: 'bank', // Банкирша Эльвира (был сейф с кодовым замком)
  b_aurelius: { g: 'spiked-halo', size: 106 }, // Святой Аврелий, целитель: святой с нимбом (был щит с крестом — почти как у Епископа Анно)
  b_celestin: 'scales', // Магистр Целестин, хранитель равновесия (был инь-ян)
  b_ambroise: 'puppet', // Кардинал Амбруаз, серый кардинал
  b_morena: 'hanging-spider', // Морена Шёпот, мастер интриг (был «фараон»)
  b_gautier: 'frog-mouth-helm', // Готье Кровавый, мастер турниров (был спартанский шлем)
  b_sigurd: { g: 'trumpet-flag', size: 102, dx: 8 }, // Сигурд Трубач, герольд войны: труба с флагом (был завиток рога — не читался)
  b_rosalinda: { g: 'wax-seal', size: 109, dx: 1.5 }, // Розалинда, тайная посланница (был ворон — герб другого Дома)
  b_otto: 'watchtower', // Маркграф Оттон, повелитель пограничья (была шахматная ладья)
  b_magnus: 'astrolabe', // Магнус Стерн, астроном: астролябия (была та же труба, что у «Подзорной трубы»; телескоп — у Птолемея)
  b_w_cartographer: { g: 'treasure-map', size: 106, dx: 2.5 }, // Картограф (странник): карта (был тот же компас, что у «Кадастра»)
  b_w_oracle: 'third-eye', // Слепая прорицательница: лик с третьим глазом (был завиток дыма — не читался)

  // ---------- модули ----------
  m_wand: { g: 'bindle', size: 118, dy: 1 }, // Странники: узелок на палке (была «механическая нога»)
  m_anom: { icon: 'anom', size: 108 }, // Аномалии: тот же вихрь, что на значке модуля (были две стрелки по кругу)
  m_court: 'hourglass', // Замыслы: песочные часы — как значок замысла на картах (была королева на троне)
  m_sieges: 'siege-tower', // Осады: осадная башня (был тот же требушет, что на карте «Требушет»)
};
