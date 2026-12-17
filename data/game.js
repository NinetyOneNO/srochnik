/* Контент игры: ранги, локации, занятия, магазин, задания, достижения.
   Здесь только данные и чистые функции над ними. state читается лениво,
   внутри обработчиков, поэтому порядок подключения не важен. */
(function (global) {
  'use strict';
  const { Rules } = global;
  const RANKS = Rules.RANKS;
  const LEVEL_BONUSES = Rules.LEVEL_BONUSES;
  const ACTION_LEVELS = Rules.ACTION_LEVELS;
  const ACTION_HEALTH_COST = Rules.ACTION_HEALTH_COST;
  const STARTER_ACTIONS = Rules.STARTER_ACTIONS;

// Короткая сцена на повышение: попадает в лист уровня и в дембельский альбом.
const RANK_STORY = [
  { title: 'F', icon: '🪖', text: 'Стрижка, форма, койка. Старшина сказал: «Привыкай».' },
  { title: 'E', icon: '🥾', text: 'Первые берцы разношены. Уже не путаешь плац со столовой.' },
  { title: 'D', icon: '📋', text: 'Доверили список личного состава. Ответственность — вещь тяжёлая.' },
  { title: 'C', icon: '🫡', text: 'Командир роты запомнил твоё имя. Это дороже нашивки.' },
  { title: 'B', icon: '🎖️', text: 'Теперь к тебе идут за советом. Дед смотрит с уважением.' },
  { title: 'A', icon: '🏅', text: 'Полгода службы за спиной. Рота знает: на тебя можно положиться.' },
  { title: 'S', icon: '😎', text: 'Дембель близко. Осталось собрать альбом и не потерять берцы.' }
];
// Разделы фильтра соответствуют зданиям на карте; пустые разделы не скрыты.
const LOCATIONS = [
  { id: 'actions', title: 'Казарма', icon: '🏛️', actions: ['call', 'mentor', 'demobAccord'], duties: ['sklad'] },
  { id: 'plaz', title: 'Плац', icon: '🚩', actions: ['charge', 'drill', 'help'], duties: ['plaz'] },
  { id: 'kpp', title: 'КПП', icon: '🛂', actions: ['guard', 'patrol'], duties: ['kpp'] },
  { id: 'canteen', title: 'Столовая', icon: '🍲', actions: ['serve', 'kitchenClean', 'deliverFood'], duties: ['kitchen'] },
  { id: 'shop', title: 'Чипок', icon: '🛒', actions: ['shelf', 'stocktake', 'unload'], duties: [] },
  { id: 'sickbay', title: 'Санчасть', icon: '🏥', actions: ['medSort', 'medClean', 'medHelp'], duties: [] },
  { id: 'staff', title: 'Штаб', icon: '🗂️', actions: ['documents', 'dispatch', 'archive'], duties: [] }
];
const LOGIN_REWARDS = [
  { money: 20 }, { item: 'pie', count: 1 }, { xp: 10 },
  { item: 'medkit', count: 1 }, { money: 35 }, { item: 'energy', count: 1 },
  { money: 50, xp: 20, item: 'choco', count: 1 }
];

const DUTIES = {
  kitchen: {
    icon: '🥔',
    title: 'Наряд на кухню',
    desc: 'Почистить картошку для роты',
    money: [108, 128],
    xp: [31, 36],
    morale: -1,
    flavor: [
      'Три ведра картошки — и ни одной мозоли.',
      'Повар угостил горячим пирожком. Жизнь удалась.',
      'Картошка почищена. Рота спасена от голода.'
    ]
  },
  plaz: {
    icon: '🧹',
    title: 'Наряд по плацу',
    desc: 'Подмести плац от листьев',
    money: [105, 124],
    xp: [33, 38],
    morale: 0,
    flavor: [
      'Плац блестит — даже командир заметил.',
      'Листья закончились, метла осталась.',
      'Подмёл так, что ветер позавидовал.'
    ]
  },
  kpp: {
    icon: '🚧',
    title: 'Наряд на КПП',
    desc: 'Проверять пропуска и здороваться',
    money: [115, 135],
    xp: [32, 37],
    morale: -2,
    flavor: [
      'Пропуска проверены, скука побеждена.',
      'Через КПП прошёл даже прапорщик. С пропуском.',
      'Стоял на воротах, как памятник.'
    ]
  },
  sklad: {
    icon: '📦',
    title: 'Наряд на складе',
    desc: 'Пересчитать имущество',
    money: [108, 126],
    xp: [31, 36],
    morale: -1,
    flavor: [
      'Имущество сошлось. Почти.',
      'Нашёл на складе то, что искали всем взводом.',
      'Пересчитал берцы. Их стало больше.'
    ]
  }
};

const ACTIONS = [
  {
    id: 'charge',
    icon: '🏃',
    title: 'Зарядка',
    desc: 'Пробежка вокруг плаца',
    energy: 22,
    xp: [18, 22],
    money: [0, 0],
    morale: 2,
    hours: 1,
    flavor: [
      'Кросс сдан. Плац остался позади.',
      'Подтянулся двенадцать раз. Командир кивнул.',
      'Разминка прошла бодро — даже берцы не скрипят.'
    ]
  },
  {
    id: 'drill',
    icon: '🎖️',
    title: 'Строевая',
    desc: 'Чеканить шаг на плацу',
    energy: 40,
    xp: [34, 42],
    money: [0, 0],
    morale: 1,
    hours: 2,
    baseMinutes: 30,
    flavor: [
      'Шаг чеканил так, что гул пошёл по плацу.',
      '«Раз-два, левой!» — и ты в идеальном строю.',
      'Командир роты поставил тебя в пример.'
    ]
  },
  {
    id: 'call',
    icon: '📞',
    title: 'Позвонить маме',
    desc: 'Рассказать, что всё хорошо',
    energy: 4,
    xp: [2, 3],
    money: [0, 0],
    morale: 6,
    hours: 1,
    baseMinutes: 5,
    flavor: [
      'Мама передала привет и посылку с печеньем.',
      '«Кушаешь ли ты там?» — спросила мама. Ты соврал: да.',
      'Пять минут разговора — и как будто дома побывал.'
    ]
  },
  {
    id: 'duty',
    icon: '🧹',
    title: 'Наряд',
    desc: 'Развод на наряд дня',
    energy: 60,
    xp: [30, 36],
    money: [110, 130],
    morale: -1,
    hours: 3,
    duty: true,
    dynamic: true,
    flavor: [
      'Наряд сдан. Рота довольна.',
      'Работа спорилась — даже метла не сломалась.',
      'Сделал всё по уставу и чуть-чуть сверху.'
    ]
  },
  {
    id: 'help',
    icon: '🧹',
    title: 'Помочь прапорщику',
    desc: 'Подмести плац и заслужить плюс',
    energy: 40,
    xp: [24, 29],
    money: [70, 84],
    morale: 3,
    hours: 2,
    baseMinutes: 30,
    flavor: [
      'Прапорщик остался доволен. Это редкость.',
      'Плац блестит, а в кармане звенит.',
      '«Хороший ты боец», — сказал прапорщик.'
    ]
  },
  {
    id: 'guard',
    icon: '🛡️',
    title: 'Караул',
    desc: 'Час на посту, всё по уставу',
    energy: 75,
    xp: [44, 52],
    money: [135, 158],
    morale: -3,
    hours: 4,
    baseMinutes: 60,
    flavor: [
      'Смена прошла спокойно. Даже ворон не пролетел.',
      'На посту думал о доме. Время шло медленно.',
      'Сдал пост по уставу — без замечаний.'
    ]
  },
  {
    id: 'mentor',
    icon: '🧑‍🏫',
    title: 'Учить молодых',
    desc: 'Показать, как подшивать воротничок',
    energy: 55,
    xp: [33, 39],
    money: [97, 112],
    morale: 5,
    hours: 3,
    flavor: [
      'Молодые слушают. Дед доволен.',
      'Показал, как правильно подшивать — и как не надо.',
      'Теперь в роте на одного знающего больше.'
    ]
  },
  {
    id: 'demobAccord',
    icon: '🎒',
    title: 'Большой наряд',
    desc: 'Большое поручение для опытного бойца',
    energy: 95,
    xp: [85, 102],
    money: [270, 315],
    morale: 10,
    hours: 6,
    cooldownHours: 24,
    flavor: [
      'Сделал так, что рота запомнит надолго.',
      'Дембельский аккорд выполнен. Можно собирать чемодан.',
      'Последний рывок — и ни одного замечания.'
    ]
  },
  // Время задано в реальных минутах до бонусов; часы службы остаются игровыми.
  { id: 'patrol', icon: '🔦', title: 'Обойти территорию', desc: 'Проверить периметр части', energy: 12, xp: [7, 9], money: [20, 25], morale: 0, hours: 0.5, baseMinutes: 10, flavor: ['Периметр осмотрен, замечаний нет.'] },
  { id: 'serve', icon: '🥣', title: 'Раздать обед', desc: 'Помочь с раздачей', energy: 15, xp: [9, 11], money: [25, 31], morale: 1, hours: 1, baseMinutes: 15, flavor: ['Обед вовремя получил каждый.'] },
  { id: 'kitchenClean', icon: '🧽', title: 'Убрать столовую', desc: 'Навести порядок после обеда', energy: 34, xp: [20, 24], money: [57, 67], morale: 0, hours: 2, baseMinutes: 45, flavor: ['Столы чистые, пол блестит.'] },
  { id: 'deliverFood', icon: '📦', title: 'Доставить продукты', desc: 'Принести припасы на кухню', energy: 25, xp: [15, 18], money: [42, 50], morale: 0, hours: 1.5, baseMinutes: 30, flavor: ['Припасы доставлены на кухню.'] },
  { id: 'shelf', icon: '🧃', title: 'Разложить товары', desc: 'Пополнить полки чипка', energy: 14, xp: [8, 10], money: [24, 30], morale: 0, hours: 1, baseMinutes: 15, flavor: ['На полках снова порядок.'] },
  { id: 'stocktake', icon: '📝', title: 'Посчитать товары', desc: 'Помочь с учётом припасов', energy: 22, xp: [13, 16], money: [37, 44], morale: 0, hours: 1.5, baseMinutes: 30, flavor: ['Остатки пересчитаны и записаны.'] },
  { id: 'unload', icon: '📦', title: 'Разгрузить поставку', desc: 'Принять коробки с товарами', energy: 34, xp: [20, 24], money: [57, 67], morale: 0, hours: 2, baseMinutes: 45, flavor: ['Поставка принята без потерь.'] },
  { id: 'medSort', icon: '💊', title: 'Разобрать аптечку', desc: 'Проверить медицинские запасы', energy: 10, xp: [6, 8], money: [17, 21], morale: 0, hours: 0.5, baseMinutes: 10, flavor: ['В аптечке всё на своих местах.'] },
  { id: 'medClean', icon: '🧼', title: 'Убрать медпункт', desc: 'Подготовить санчасть к приёму', energy: 30, xp: [18, 22], money: [50, 60], morale: 0, hours: 2, baseMinutes: 45, flavor: ['В медпункте чисто и спокойно.'] },
  { id: 'medHelp', icon: '🩹', title: 'Помочь санинструктору', desc: 'Подготовить перевязочные материалы', energy: 17, xp: [10, 12], money: [29, 35], morale: 1, hours: 1, baseMinutes: 20, flavor: ['Перевязочные материалы готовы.'] },
  { id: 'documents', icon: '📄', title: 'Разобрать документы', desc: 'Рассортировать бумаги штаба', energy: 12, xp: [7, 9], money: [20, 25], morale: 0, hours: 1, baseMinutes: 15, flavor: ['Документы разложены по папкам.'] },
  { id: 'dispatch', icon: '✉️', title: 'Доставить донесение', desc: 'Передать документы по части', energy: 20, xp: [12, 15], money: [35, 42], morale: 0, hours: 1.5, baseMinutes: 30, flavor: ['Донесение доставлено адресату.'] },
  { id: 'archive', icon: '🗃️', title: 'Навести порядок в архиве', desc: 'Сверить и убрать папки', energy: 30, xp: [18, 22], money: [50, 60], morale: 0, hours: 2, baseMinutes: 45, flavor: ['Архив приведён в порядок.'] }
];

// Свободные минуты: доступны всегда, идут параллельно основному занятию
// в отдельном слоте state.sideBusy и не трогают state.busy.
const SIDE_ACTIONS = [
  {
    id: 'sideStudy',
    icon: '📖',
    title: 'Полистать устав',
    desc: 'Подтянуть знания перед проверкой',
    energy: 12,
    xp: [14, 20],
    durationSeconds: 0,
    flavor: ['Устав прочитан до середины. Уже что-то.', 'Пара страниц — и на душе по-уставному спокойно.']
  },
  {
    id: 'sideEarn',
    icon: '🧰',
    title: 'Подработать у прапорщика',
    desc: 'Мелкая работа за наличные',
    energy: 12,
    xp: [3, 5],
    money: [24, 36],
    durationSeconds: 0,
    flavor: ['Прапорщик расплатился без напоминаний. Чудо.', 'Работа мелкая, зато деньги настоящие.']
  },
  {
    id: 'sideSong',
    icon: '🎸',
    title: 'Спеть под гитару',
    desc: 'Поднять настроение роте',
    energy: 5,
    xp: [3, 5],
    morale: 8,
    durationSeconds: 0,
    flavor: ['Рота подпевала — даже старшина.', 'Гитара нашлась, струны тоже. Настроение вверх.']
  }
];

function dutyType() {
  return DUTIES[state.duty?.type] ? state.duty.type : 'kitchen';
}

function actionFor(id) {
  const base = ACTIONS.find((a) => a.id === id);
  if (!base) return null;
  if (id === 'duty') return { ...base, ...DUTIES[dutyType()] };
  return base;
}

function sideDurationMs(side) {
  return Rules.sideDurationMs(side);
}

/* Скорость занятий: чистый расчёт в rules/time.js, здесь только состояние. */
function activitySpeedBonus() {
  return Rules.activitySpeedBonus(state.purchases);
}

function activitySpeed() {
  return Rules.activitySpeed(activitySpeedBonus());
}

function activityDurationMs(action) {
  return Rules.activityDurationMs(action, { xp: state.xp, purchases: state.purchases });
}

const SHOP = [
  {
    id: 'pie',
    icon: '🥟',
    name: 'Пирожок с картошкой',
    desc: '+10 энергии и +2 духа',
    price: 35,
    temporary: true,
    fullMsg: 'Сначала проголодайся',
    blocked: () => state.energy >= state.maxEnergy,
    apply: () => {
      state.energy = Math.min(state.maxEnergy, state.energy + 10);
      state.morale = clamp(state.morale + 2, 0, 100);
    }
  },
  {
    id: 'choco',
    icon: '🍫',
    name: 'Шоколадка «Алёнка»',
    desc: '+8 боевого духа',
    price: 50,
    temporary: true,
    fullMsg: 'Дух и так боевой',
    blocked: () => state.morale >= 100,
    apply: () => {
      state.morale = clamp(state.morale + 8, 0, 100);
    }
  },
  {
    id: 'energy',
    icon: '⚡',
    name: 'Энергетик «Дизель»',
    desc: '+20 энергии',
    price: 65,
    temporary: true,
    fullMsg: 'Энергия и так на максимуме',
    blocked: () => state.energy >= state.maxEnergy,
    apply: () => {
      state.energy = Math.min(state.maxEnergy, state.energy + 20);
    }
  },
  {
    id: 'medkit',
    icon: '💊',
    name: 'Бинт и йод',
    desc: '+15 здоровья',
    price: 75,
    temporary: true,
    fullMsg: 'Здоровье и так в порядке',
    blocked: () => state.hp >= state.maxHp,
    apply: () => {
      state.hp = Math.min(state.maxHp, state.hp + 15);
    }
  },
  {
    id: 'homeParcel',
    icon: '📮',
    name: 'Посылка домой',
    desc: '+6 к боевому духу · маме приятно',
    price: 200,
    instant: true,
    apply: () => {
      state.morale = clamp(state.morale + 6, 0, 100);
      state.stats.parcelsHome = (state.stats.parcelsHome || 0) + 1;
    }
  },
  {
    id: 'pillow',
    icon: '🛏️',
    name: 'Подушка поудобнее',
    desc: '+15 к максимуму энергии навсегда',
    price: 400,
    max: 3,
    permanent: true,
    apply: () => {
      state.maxEnergy += 15;
      state.energy = Math.min(state.maxEnergy, state.energy + 15);
    }
  },
  {
    id: 'kettle',
    icon: '🫖',
    name: 'Чайник в тумбочку',
    desc: '+6 боевого духа каждое утро',
    price: 650,
    max: 2,
    permanent: true,
    apply: () => {
      state.morale = clamp(state.morale + 6, 0, 100);
    }
  },
  {
    id: 'boots',
    icon: '🥾',
    name: 'Новые берцы',
    desc: '+8 к максимуму энергии навсегда',
    price: 900,
    max: 4,
    permanent: true,
    apply: () => {
      state.maxEnergy += 8;
      state.energy = Math.min(state.maxEnergy, state.energy + 8);
    }
  },
  {
    id: 'locker',
    icon: '🗄️',
    name: 'Тумбочка с замком',
    desc: '+15 к максимуму здоровья навсегда',
    price: 1200,
    max: 2,
    permanent: true,
    apply: () => {
      state.maxHp += 15;
      state.hp = Math.min(state.maxHp, state.hp + 15);
    }
  },
  {
    id: 'laces',
    icon: '👟',
    name: 'Шнурки-самоходы',
    desc: '+10% к скорости занятий',
    price: 350,
    max: 3,
    permanent: true,
    apply: () => {}
  },
  {
    id: 'watch',
    icon: '⌚',
    name: 'Командирские часы',
    desc: '+15% к скорости занятий',
    price: 950,
    max: 2,
    permanent: true,
    apply: () => {}
  },
  {
    id: 'planner',
    icon: '📋',
    name: 'Распорядок дня',
    desc: '+20% к скорости занятий',
    price: 2200,
    max: 1,
    permanent: true,
    apply: () => {}
  }
];

const EVENTS = [
  {
    id: 'bonus',
    icon: '💸',
    title: 'Премия от прапорщика',
    text: '«Держи, боец, за расторопность», — сказал прапорщик и подмигнул.',
    money: 50
  },
  {
    id: 'inspect',
    icon: '📋',
    title: 'Внезапная проверка',
    text: 'Генерал прошёлся по казарме. Твоя койка признана образцовой.',
    xp: 25
  },
  {
    id: 'find',
    icon: '🤑',
    title: 'Находка',
    text: 'В берцах нашлась сотка. Кто-то из соседей будет скучать.',
    money: 100
  },
  {
    id: 'sleep',
    icon: '😴',
    title: 'Проспал подъём',
    text: 'Старшина застукал тебя на койке. Минус энергия, минус дух.',
    energy: -10,
    morale: -6
  },
  {
    id: 'praise',
    icon: '🫡',
    title: 'Похвала',
    text: '«Вот из тебя выйдет толк», — кивнул командир роты.',
    morale: 12,
    xp: 8
  },
  {
    id: 'blister',
    icon: '🩹',
    title: 'Мозоль',
    text: 'Новые берцы натёрли ногу. Зато красиво.',
    hp: -8
  },
  {
    id: 'letter',
    icon: '✉️',
    title: 'Письмо из дома',
    text: 'Мама прислала посылку с печеньем. Ротный разрешил поделиться.',
    morale: 15,
    hp: 5
  },
  {
    id: 'rain',
    icon: '🌧️',
    title: 'Дождь на плацу',
    text: 'Строевая под дождём. Зато закалка!',
    hp: -5,
    xp: 15
  }
];

const QUOTES = [
  '«Дембель неизбежен, как подъём в шесть утра.»',
  '«Сам не спи — другим не давай.»',
  '«Инициатива наказуема, но поощряема.»',
  '«Порядок на плацу — порядок в голове.»',
  '«Главное — не как выглядит, а как сидит.»',
  '«Устав — это не книга, это образ жизни.»',
  '«Солдат спит — служба идёт.»'
];

const DAILY_TASKS = [
  {
    id: 'hours',
    icon: '🕒',
    title: 'Отслужить 5 часов',
    key: 'hours',
    goal: 5,
    unit: 'ч',
    reward: { xp: 25 }
  },
  {
    id: 'earn',
    icon: '💰',
    title: 'Заработать 150 ₽',
    key: 'earn',
    goal: 150,
    unit: '₽',
    reward: { xp: 25 }
  },
  {
    id: 'call',
    icon: '📞',
    title: 'Позвонить маме',
    key: 'call',
    goal: 1,
    unit: '',
    reward: { xp: 15 }
  }
];

// Набор выбирается один раз на игровой день; три уровня сложности доступны с ранга F.
const DAILY_TASK_POOL = [
  { id: 'side2', icon: '⏱️', title: 'Выполнить 2 свободных дела', key: 'side', goal: 2, difficulty: 'Лёгкое', xp: [10, 15] },
  { id: 'main1', icon: '✅', title: 'Выполнить основное занятие', key: 'main', goal: 1, difficulty: 'Лёгкое', xp: [10, 15] },
  { id: 'call1', icon: '📞', title: 'Позвонить маме', key: 'call', goal: 1, difficulty: 'Лёгкое', xp: [10, 15] },
  { id: 'hours3', icon: '🕒', title: 'Отслужить 3 игровых часа', key: 'hours', goal: 3, unit: 'ч', difficulty: 'Среднее', xp: [20, 30] },
  { id: 'earn100', icon: '💰', title: 'Заработать 100 ₽', key: 'earn', goal: 100, unit: '₽', difficulty: 'Среднее', xp: [20, 30] },
  { id: 'main3', icon: '📋', title: 'Выполнить 3 основных занятия', key: 'main', goal: 3, difficulty: 'Среднее', xp: [20, 30] },
  // Задания прежнего набора: снова в ротации, награда фиксированная.
  { id: 'hours5', icon: '🕔', title: 'Отслужить 5 игровых часов', key: 'hours', goal: 5, unit: 'ч', difficulty: 'Среднее', reward: { xp: 25 } },
  { id: 'earn150', icon: '💵', title: 'Заработать 150 ₽', key: 'earn', goal: 150, unit: '₽', difficulty: 'Среднее', reward: { xp: 25 } },
  { id: 'hours6', icon: '🕰️', title: 'Отслужить 6 игровых часов', key: 'hours', goal: 6, unit: 'ч', difficulty: 'Сложное', xp: [35, 50] },
  { id: 'earn250', icon: '💵', title: 'Заработать 250 ₽', key: 'earn', goal: 250, unit: '₽', difficulty: 'Сложное', xp: [35, 50] },
  { id: 'duty2', icon: '🧹', title: 'Выполнить 2 наряда', key: 'duty', goal: 2, difficulty: 'Сложное', xp: [35, 50] },
  // Дембельские задания: появляются только на ранге S и заменяют сложные.
  { id: 'hours9', icon: '🕘', title: 'Отслужить 9 игровых часов', key: 'hours', goal: 9, unit: 'ч', difficulty: 'Сложное', xp: [60, 80], minRank: 6 },
  { id: 'earn500', icon: '💸', title: 'Заработать 500 ₽', key: 'earn', goal: 500, unit: '₽', difficulty: 'Сложное', xp: [60, 80], minRank: 6 },
  { id: 'duty3', icon: '🧹', title: 'Выполнить 3 наряда', key: 'duty', goal: 3, difficulty: 'Сложное', xp: [60, 80], minRank: 6 }
];

const DAILY_TIERS = ['Лёгкое', 'Среднее', 'Сложное'];

// Набор дня: по одному заданию каждой сложности, выбор зависит от даты.
// На ранге S сложное задание заменяется дембельским вариантом.
function dailyTasksFor(date, rankIdx = 0) {
  const day = Math.max(0, Number(String(date).replace(/^g/, '')) || 0);
  return DAILY_TIERS.map((tier) => {
    let pool = DAILY_TASK_POOL.filter((task) => task.difficulty === tier && (task.minRank || 0) <= rankIdx);
    if (tier === 'Сложное') {
      const elite = pool.filter((task) => (task.minRank || 0) > 0);
      if (elite.length) pool = elite;
    }
    if (!pool.length) return null;
    return pool[hashString(`${day}:${tier}`) % pool.length];
  }).filter(Boolean);
}

const STREAK_MILESTONES = {
  3: { icon: '🔥', reward: { money: 100 } },
  7: { icon: '🔥', reward: { energy: 20, morale: 5 } },
  14: { icon: '🔥', reward: { money: 300 } },
  30: { icon: '🔥', reward: { xp: 50, morale: 10 } }
};

const QUESTS = [
  {
    id: 'stitch',
    icon: '🪡',
    title: 'Подшить воротничок',
    desc: 'Строевая — 1 раз',
    reward: { money: 40, xp: 10 },
    check: () => (state.stats.byAction?.drill || 0) >= 1
  },
  {
    id: 'grass',
    icon: '🌿',
    title: 'Покрасить траву',
    desc: 'Сходить в наряд 2 раза',
    reward: { money: 60, xp: 15 },
    check: () => (state.stats.byAction?.duty || 0) >= 2
  },
  {
    id: 'kettle',
    icon: '🫖',
    title: 'Найти чайник',
    desc: 'Заработать 150 ₽ за службу',
    reward: { money: 50, morale: 10 },
    check: () => (state.stats.totalEarned || 0) >= 150
  },
  {
    id: 'guard',
    icon: '🛡️',
    title: 'Постоять в карауле',
    desc: 'Караул — 1 раз',
    reward: { money: 80, xp: 20 },
    check: () => (state.stats.byAction?.guard || 0) >= 1
  },
  {
    id: 'call',
    icon: '📞',
    title: 'Позвонить маме',
    desc: 'Звонок — 1 раз',
    reward: { morale: 15, xp: 10 },
    check: () => (state.stats.byAction?.call || 0) >= 1
  },
  {
    id: 'help',
    icon: '🧹',
    title: 'Помочь прапорщику',
    desc: 'Помощь — 2 раза',
    reward: { money: 70, xp: 20 },
    check: () => (state.stats.byAction?.help || 0) >= 2
  },
  {
    id: 'rich',
    icon: '💰',
    title: 'Накопить 500 ₽',
    desc: 'В кармане 500 ₽',
    reward: { money: 100 },
    check: () => state.money >= 500
  },
  {
    id: 'efreitor',
    icon: '🎖️',
    title: 'Достичь уровня D',
    desc: 'Уровень D',
    reward: { money: 80, xp: 30 },
    check: () => rankIndexFor(state.xp, state.contract) >= 2
  },
  {
    id: 'leave',
    icon: '🚌',
    title: 'Сходить в увольнительную',
    desc: 'Увольнительная — 1 раз',
    reward: { money: 120, morale: 10 },
    check: () => (state.stats.leaves || 0) >= 1
  },
  {
    id: 'package',
    icon: '📦',
    title: 'Получить посылку',
    desc: 'Посылка из дома — 1 раз',
    reward: { money: 60, energy: 20 },
    check: () => (state.stats.packages || 0) >= 1
  },
  {
    id: 'sergeant',
    icon: '🥇',
    title: 'Достичь уровня B',
    desc: 'Уровень B',
    reward: { money: 200, xp: 50 },
    check: () => rankIndexFor(state.xp, state.contract) >= 4
  },
  {
    id: 'demob',
    icon: '😎',
    title: 'Достичь уровня S',
    desc: 'Уровень S',
    reward: { money: 500 },
    check: () => rankIndexFor(state.xp) >= 6
  }
];

const BOTS = [
  { name: 'Пупкин', emoji: '🪖', xp: 180 },
  { name: 'Сидоров', emoji: '👓', xp: 560 },
  { name: 'Кузнецов', emoji: '🧢', xp: 1200 },
  { name: 'Мамкин', emoji: '📞', xp: 1900 },
  { name: 'Шнурок', emoji: '👟', xp: 3200 },
  { name: 'Батя', emoji: '🫡', xp: 4400 },
  { name: 'Соловей', emoji: '🎤', xp: 5200 },
  { name: 'Дизель', emoji: '⚡', xp: 6400 }
];

const ACHIEVEMENTS = [
  {
    id: 'first',
    icon: '🥾',
    title: 'Первые шаги',
    desc: 'Выполнить первое действие в казарме',
    reward: { money: 20 },
    check: () => state.stats.actionsTotal >= 1
  },
  {
    id: 'worker',
    icon: '💪',
    title: 'Работяга',
    desc: 'Сделать 10 дел',
    reward: { money: 50 },
    progress: () => [Math.min(state.stats.actionsTotal || 0, 10), 10],
    check: () => state.stats.actionsTotal >= 10
  },
  {
    id: 'duty',
    icon: '🧹',
    title: 'Нарядный мастер',
    desc: 'Сходить в наряд 5 раз',
    reward: { money: 70 },
    progress: () => [Math.min(state.stats.byAction?.duty || 0, 5), 5],
    check: () => (state.stats.byAction?.duty || 0) >= 5
  },
  {
    id: 'guard',
    icon: '🛡️',
    title: 'Ночной караул',
    desc: 'Отстоять 3 смены в карауле',
    reward: { morale: 10 },
    progress: () => [Math.min(state.stats.byAction?.guard || 0, 3), 3],
    check: () => (state.stats.byAction?.guard || 0) >= 3
  },
  {
    id: 'rich',
    icon: '💰',
    title: 'Денежный мешок',
    desc: 'Накопить 500 ₽',
    reward: { money: 60 },
    progress: () => [Math.min(state.stats.bestMoney || 0, 500), 500],
    check: () => (state.stats.bestMoney || 0) >= 500
  },
  {
    id: 'soul',
    icon: '🔥',
    title: 'Душа роты',
    desc: 'Поднять боевой дух до 100',
    reward: { money: 50 },
    check: () => state.morale >= 100
  },
  {
    id: 'call',
    icon: '📞',
    title: 'Мамин сын',
    desc: 'Позвонить маме 3 раза',
    reward: { morale: 10 },
    progress: () => [Math.min(state.stats.byAction?.call || 0, 3), 3],
    check: () => (state.stats.byAction?.call || 0) >= 3
  },
  {
    id: 'buyer',
    icon: '🛒',
    title: 'Постоянный клиент',
    desc: 'Купить 5 товаров в чипке',
    reward: { money: 40 },
    progress: () => [Math.min(state.stats.buys || 0, 5), 5],
    check: () => (state.stats.buys || 0) >= 5
  },
  {
    id: 'event',
    icon: '🎲',
    title: 'Везение',
    desc: 'Пережить 5 событий',
    reward: { money: 50 },
    progress: () => [Math.min(state.stats.events || 0, 5), 5],
    check: () => (state.stats.events || 0) >= 5
  },
  {
    id: 'efreitor',
    icon: '🎖️',
    title: 'Уровень D',
    desc: 'Достичь уровня D',
    reward: { money: 30 },
    check: () => rankIndexFor(state.xp, state.contract) >= 2
  },
  {
    id: 'sergeant',
    icon: '🏅',
    title: 'Уровень A',
    desc: 'Достичь уровня A',
    reward: { money: 120 },
    check: () => rankIndexFor(state.xp, state.contract) >= 5
  },
  {
    id: 'demob',
    icon: '😎',
    title: 'Уровень S',
    desc: 'Достичь уровня S',
    reward: { money: 300 },
    check: () => rankIndexFor(state.xp) >= 6
  },
  {
    id: 'rankE',
    icon: '⭐',
    title: 'Уровень E',
    desc: 'Дослужиться до уровня E',
    reward: { money: 20 },
    check: () => rankIndexFor(state.xp, state.contract) >= 1
  },
  {
    id: 'rankC',
    icon: '🎗️',
    title: 'Уровень C',
    desc: 'Дослужиться до уровня C',
    reward: { money: 80 },
    check: () => rankIndexFor(state.xp, state.contract) >= 3
  },
  {
    id: 'rankB',
    icon: '🏵️',
    title: 'Уровень B',
    desc: 'Дослужиться до уровня B',
    reward: { money: 150, morale: 5 },
    check: () => rankIndexFor(state.xp, state.contract) >= 4
  },
  {
    id: 'charge10',
    icon: '🏃',
    title: 'Бегун',
    desc: 'Сходить на зарядку 10 раз',
    reward: { money: 60 },
    progress: () => [Math.min(state.stats.byAction?.charge || 0, 10), 10],
    check: () => (state.stats.byAction?.charge || 0) >= 10
  },
  {
    id: 'drill10',
    icon: '🎖️',
    title: 'Строевик',
    desc: 'Отчеканить шаг 10 раз',
    reward: { money: 80, morale: 5 },
    progress: () => [Math.min(state.stats.byAction?.drill || 0, 10), 10],
    check: () => (state.stats.byAction?.drill || 0) >= 10
  },
  {
    id: 'mentor5',
    icon: '🧑‍🏫',
    title: 'Наставник',
    desc: 'Обучить молодых 5 раз',
    reward: { money: 70, morale: 5 },
    progress: () => [Math.min(state.stats.byAction?.mentor || 0, 5), 5],
    check: () => (state.stats.byAction?.mentor || 0) >= 5
  },
  {
    id: 'help10',
    icon: '🤝',
    title: 'Правая рука',
    desc: 'Помочь прапорщику 10 раз',
    reward: { money: 90 },
    progress: () => [Math.min(state.stats.byAction?.help || 0, 10), 10],
    check: () => (state.stats.byAction?.help || 0) >= 10
  },
  {
    id: 'duties10',
    icon: '🧹',
    title: 'Наряд вне очереди',
    desc: 'Сходить в наряд 10 раз',
    reward: { money: 110 },
    progress: () => [Math.min(state.stats.duties || 0, 10), 10],
    check: () => (state.stats.duties || 0) >= 10
  },
  {
    id: 'hours100',
    icon: '⏳',
    title: 'Служака',
    desc: 'Отслужить 100 игровых часов',
    reward: { money: 90, morale: 5 },
    progress: () => [Math.min(state.stats.hours || 0, 100), 100],
    check: () => (state.stats.hours || 0) >= 100
  },
  {
    id: 'earn2500',
    icon: '🏦',
    title: 'Заслуженный доход',
    desc: 'Заработать 2 500 ₽ за службу',
    reward: { money: 150 },
    progress: () => [Math.min(state.stats.totalEarned || 0, 2500), 2500],
    check: () => (state.stats.totalEarned || 0) >= 2500
  },
  {
    id: 'rich2',
    icon: '💎',
    title: 'Богатый боец',
    desc: 'Накопить 2 000 ₽',
    reward: { money: 180 },
    progress: () => [Math.min(state.stats.bestMoney || 0, 2000), 2000],
    check: () => (state.stats.bestMoney || 0) >= 2000
  },
  {
    id: 'events15',
    icon: '🎰',
    title: 'Счастливчик',
    desc: 'Пережить 15 событий',
    reward: { money: 100 },
    progress: () => [Math.min(state.stats.events || 0, 15), 15],
    check: () => (state.stats.events || 0) >= 15
  },
  {
    id: 'buys20',
    icon: '🛍️',
    title: 'Хозяин чипка',
    desc: 'Купить 20 товаров',
    reward: { money: 110 },
    progress: () => [Math.min(state.stats.buys || 0, 20), 20],
    check: () => (state.stats.buys || 0) >= 20
  },
  {
    id: 'package5',
    icon: '📦',
    title: 'Посылочный король',
    desc: 'Получить 5 посылок из дома',
    reward: { money: 80 },
    progress: () => [Math.min(state.stats.packages || 0, 5), 5],
    check: () => (state.stats.packages || 0) >= 5
  },
  {
    id: 'leave3',
    icon: '🚌',
    title: 'Дом, милый дом',
    desc: 'Сходить в увольнительную 3 раза',
    reward: { money: 130 },
    progress: () => [Math.min(state.stats.leaves || 0, 3), 3],
    check: () => (state.stats.leaves || 0) >= 3
  },
  {
    id: 'streak7',
    icon: '🔥',
    title: 'Верный уставу',
    desc: 'Заходить 7 дней подряд',
    reward: { money: 120, morale: 5 },
    progress: () => [Math.min(state.streak?.count || 0, 7), 7],
    check: () => (state.streak?.count || 0) >= 7
  },
  {
    id: 'collector',
    icon: '🎒',
    title: 'Запасливый',
    desc: 'Собрать 5 разных предметов и улучшений',
    reward: { money: 100 },
    progress: () => [Math.min(ownedItemCount(), 5), 5],
    check: () => ownedItemCount() >= 5
  },
  {
    id: 'actions50',
    icon: '🥇',
    title: 'Полсотни дел',
    desc: 'Выполнить 50 действий',
    reward: { money: 140, morale: 10 },
    progress: () => [Math.min(state.stats.actionsTotal || 0, 50), 50],
    check: () => (state.stats.actionsTotal || 0) >= 50
  }
];
const ACTION_MILESTONES = [1, 3, 5, 10, 25, 50, 100];
const ACTION_RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
const TRACKED_ACTIONS = [...ACTIONS.filter((action) => action.id !== 'duty'), ...SIDE_ACTIONS,
  ...Object.entries(DUTIES).map(([key, duty]) => ({ ...duty, id: `duty:${key}` }))];
  global.GameData = {
    RANK_STORY, LOCATIONS, LOGIN_REWARDS, DUTIES, ACTIONS, SIDE_ACTIONS, SHOP,
    EVENTS, QUOTES, DAILY_TASKS, DAILY_TASK_POOL, DAILY_TIERS, dailyTasksFor,
    STREAK_MILESTONES, QUESTS, BOTS, ACHIEVEMENTS,
    ACTION_MILESTONES, ACTION_RANKS, TRACKED_ACTIONS,
    RANKS, LEVEL_BONUSES, ACTION_LEVELS, ACTION_HEALTH_COST, STARTER_ACTIONS,
    dutyType, actionFor, sideDurationMs, activitySpeedBonus, activitySpeed, activityDurationMs
  };
})(window);