import type {
  CanvasFormatId,
  CanvasFormatSpec,
  CarouselProject,
  ColorShade,
  CoverSlide,
  FacultyColorFamily,
  InnerLayoutType,
  InnerSlide,
  ResolvedTheme,
  RubricConfigState,
  RubricId,
} from '../types';

export const CANVAS_FORMATS: Record<CanvasFormatId, CanvasFormatSpec> = {
  '1:1': {
    id: '1:1',
    label: '1080×1080',
    subtitle: 'Квадрат (1:1)',
    width: 1080,
    height: 1080,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 90,
    safeBottom: 910,
    paginationY: 985,
    arrowX: 774,
    arrowY: 735,
    defaultPhotoX: 340,
    defaultPhotoY: 735,
    defaultPhotoScale: 0.78,
  },
  '4:5': {
    id: '4:5',
    label: '1080×1350',
    subtitle: 'Пост / Карусель (4:5)',
    width: 1080,
    height: 1350,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 160,
    safeBottom: 1140,
    paginationY: 1216,
    arrowX: 774,
    arrowY: 974,
    defaultPhotoX: 345,
    defaultPhotoY: 910,
    defaultPhotoScale: 0.92,
  },
  '9:16': {
    id: '9:16',
    label: '1080×1920',
    subtitle: 'Сторіз / Reels (9:16)',
    width: 1080,
    height: 1920,
    safeLeft: 95,
    safeRight: 985,
    safeWidth: 890,
    safeTop: 220,
    safeBottom: 1680,
    paginationY: 1775,
    arrowX: 774,
    arrowY: 1510,
    defaultPhotoX: 390,
    defaultPhotoY: 1260,
    defaultPhotoScale: 1.08,
  },
};

export function getFormatSpec(format: CanvasFormatId = '4:5'): CanvasFormatSpec {
  return CANVAS_FORMATS[format] ?? CANVAS_FORMATS['4:5'];
}

export const COLORS = {
  deepNavy: '#03122E',
  crosspostNavy: '#052159',
  ksDarkBlue: '#062159',
  ksRoyalBlue: '#002D82',
  ksCobalt: '#0D52BF',
  ksCobaltDark: '#0A3D8F',
  lightBg: '#F2F5FF',
  lightBgAlt: '#DEE8FF',
  cutoutWhite: '#F7FAFF',
  mutedGrayLight: '#A6ADBF',
  mutedSlate: '#70738B',
  darkText: '#03122E',
} as const;

/**
 * Complete NaUKMA & KS brandbook palette extracted verbatim from Figma frame 75:12558 ("Палітра"),
 * including Base, Light, and Dark shades for every faculty & institutional unit.
 */
export const FACULTY_COLOR_FAMILIES: FacultyColorFamily[] = [
  {
    id: 'fmvv',
    short: 'ФМВВ',
    name: 'Факультет міжнародних відносин / Бірюзовий',
    base: '#1E8E96',
    light: '#D7EFF4',
    dark: '#10504B',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fsnst',
    short: 'ФСНСТ',
    name: 'Соціальні науки та технології',
    base: '#F5B012',
    light: '#FAF0D9',
    dark: '#B08733',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fpvn',
    short: 'ФПвН',
    name: 'Правничі науки',
    base: '#8D0517',
    light: '#E8CCD1',
    dark: '#6C141A',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fgn',
    short: 'ФГН',
    name: 'Гуманітарні науки',
    base: '#0075B2',
    light: '#CCE3F0',
    dark: '#005985',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fen',
    short: 'ФЕН',
    name: 'Економічні науки',
    base: '#ED6B40',
    light: '#FAE3D9',
    dark: '#B05230',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fi',
    short: 'ФІ',
    name: 'Факультет інформатики',
    base: '#4D2178',
    light: '#DBD4E3',
    dark: '#3A205D',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'fprn',
    short: 'ФПрН',
    name: 'Природничі науки',
    base: '#006E30',
    light: '#CCE3D6',
    dark: '#035227',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'foz',
    short: 'ФОЗ',
    name: 'Охорона здоров’я та психологія',
    base: '#99338A',
    light: '#EBD6E8',
    dark: '#732769',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'las',
    short: 'LAS',
    name: 'Liberal Arts / Королівський синій',
    base: '#002D82',
    light: '#EEF5FF',
    dark: '#001F5C',
    explainerSuitable: true,
    onDarkNavy: true,
  },
  {
    id: 'kmapro',
    short: 'kma•pro',
    name: 'Могилянський темно-синій',
    base: '#062159',
    light: '#D8E2F7',
    dark: '#03122E',
    explainerSuitable: true,
    onDarkNavy: false,
  },
  {
    id: 'cobalt',
    short: 'КС Синій',
    name: 'Кобальт Конгрегації',
    base: '#0D52BF',
    light: '#DEE8FF',
    dark: '#0A3D8F',
    explainerSuitable: true,
    onDarkNavy: true,
  },
];

/** Core institutional base colors for Freestyle backgrounds/titles */
export const BASE_BRAND_SWATCHES = [
  { hex: '#03122E', name: 'Глибокий синій КС' },
  { hex: '#052159', name: 'Синій кроспостинг' },
  { hex: '#F2F5FF', name: 'Світло-блакитний КС' },
  { hex: '#F7FAFF', name: 'Білий КС' },
];

export function getFacultyShadeHex(
  family: FacultyColorFamily,
  shade: ColorShade
): string {
  return family[shade];
}

export function findFamilyByHex(hex: string): FacultyColorFamily | undefined {
  const target = hex.toLowerCase();
  return FACULTY_COLOR_FAMILIES.find(
    (f) =>
      f.base.toLowerCase() === target ||
      f.light.toLowerCase() === target ||
      f.dark.toLowerCase() === target
  );
}

/** Palette for replacing white highlights on photos (blacks always remain KS blue!) */
export const WHITE_REPLACE_SWATCHES = [
  { hex: '#F7FAFF', label: 'Білий КС (стандарт)' },
  { hex: '#DEE8FF', label: 'Блакить КС' },
  { hex: '#FAF0D9', label: 'Світлий ФСНСТ' },
  { hex: '#D7EFF4', label: 'Світлий ФМВВ' },
  { hex: '#CCE3F0', label: 'Світлий ФГН' },
  { hex: '#CCE3D6', label: 'Світлий ФПрН' },
  { hex: '#E8CCD1', label: 'Світлий ФПвН' },
  { hex: '#FAE3D9', label: 'Світлий ФЕН' },
  { hex: '#DBD4E3', label: 'Світлий ФІ' },
  { hex: '#EBD6E8', label: 'Світлий ФОЗ' },
  { hex: '#F5B012', label: 'Жовтий ФСНСТ' },
  { hex: '#ED6B40', label: 'Помаранч ФЕН' },
  { hex: '#1E8E96', label: 'Бірюза ФМВВ' },
  { hex: '#0075B2', label: 'Синій ФГН' },
  { hex: '#006E30', label: 'Зелений ФПрН' },
  { hex: '#99338A', label: 'Пурпур ФОЗ' },
  { hex: '#8D0517', label: 'Бордо ФПвН' },
];

export interface RubricDefaultContent {
  headline: string;
  numberText: string;
  showNumber: boolean;
  showMetadata: boolean;
  defaultInnerLayout: InnerLayoutType;
  listTitle: string;
  listItemsHtml: string[];
  blocks: Array<{ heading: string; bodyHtml: string }>;
}

export const RUBRIC_PRESETS: Record<
  RubricId,
  {
    id: RubricId;
    title: string;
    subtitle: string;
    badge: string;
    rulesSummary: string;
    defaults: RubricDefaultContent;
  }
> = {
  summary: {
    id: 'summary',
    title: 'Підсумки засідань',
    subtitle: 'Темний фон #03122E • Текстура 70%',
    badge: '01',
    rulesSummary:
      'Фон #03122E + паперова текстура, метадані #DEE8FF, заголовок і стрілка кольору факультету, синій дуотон або тонування + ламана біла висічка #F7FAFF.',
    defaults: {
      headline: 'ПІДСУМКИ\nЗАСІДАННЯ',
      numberText: '№ 2',
      showNumber: true,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'УХВАЛЕНІ РІШЕННЯ',
      listItemsHtml: [
        'Ухвалено <b>бюджет ОСС</b> на 2027 рік — <b>1,097 млн грн</b>;',
        'Затверджено всеуніверситетське голосування за делегата до <b>КММР</b>;',
        'Погоджено ліміти стипендіатів НаУКМА на рівні <b>40%</b>;',
        'Укомплектовано Правничий комітет КС XIII скликання.',
      ],
      blocks: [
        {
          heading: 'БЮДЖЕТ 2027',
          bodyHtml:
            'Ухвалено <b>бюджет ОСС</b> на 2027 рік — <b>1,097 млн грн</b>.<br><br>Розподіл:<br>▸ проєкти СО — 734,5 тис. грн;<br>▸ діяльність ОСС — 294,68 тис. грн;<br>▸ СБО — 46,9 тис. грн.',
        },
        {
          heading: 'КММР',
          bodyHtml:
            'Затверджено всеуніверситетське голосування за делегата до Київської міської молодіжної ради (до <b>18:00 25 грудня</b>).',
        },
        {
          heading: 'СТИПЕНДІАТИ',
          bodyHtml:
            'Погоджено ліміти стипендіатів, визначені Стипендіальною комісією НаУКМА, на рівні <b>40%</b>.',
        },
      ],
    },
  },
  announcement: {
    id: 'announcement',
    title: 'Анонси',
    subtitle: 'Світлий фон #F2F5FF • Без висічки',
    badge: '02',
    rulesSummary:
      'Фон #F2F5FF + текстура 10%, метадані #70738B, заголовок #002D82. Фото без висічки — лише текстури та тонування.',
    defaults: {
      headline: 'АНОНС\nЗАСІДАННЯ',
      numberText: '№ 3',
      showNumber: true,
      showMetadata: true,
      defaultInnerLayout: 'list',
      listTitle: 'ПЛАН ЗАСІДАННЯ',
      listItemsHtml: [
        'Оголошення про початок виборів до <b>СВК</b> та визначення її кількісного складу;',
        'Звернення до <b>Студентської Колегії</b> з вимогою провести піврічний звіт;',
        'Затвердження брендбуку Конгрегації Студентів НаУКМА;',
        'Делегування кандидатури до Київської міської молодіжної ради.',
      ],
      blocks: [
        {
          heading: 'ПОРЯДОК ДЕННИЙ',
          bodyHtml:
            'Засідання відкрите для кожного студента Могилянки. Запропонувати зміни до порядку денного можна на початку засідання.',
        },
        {
          heading: 'КОЛИ ТА ДЕ',
          bodyHtml:
            'Зустрічаємося у <b>четвер о 18:00</b>, 1-й корпус, авд. <b>1-217</b>. Також буде доступна онлайн-трансляція.',
        },
        {
          heading: 'ДОКУМЕНТИ',
          bodyHtml:
            'Проєкти рішень та кошториси відкриті для ознайомлення за посиланням у шапці профілю.',
        },
      ],
    },
  },
  explainer: {
    id: 'explainer',
    title: 'Пояснення / Спецформати',
    subtitle: 'Кольоровий фон факультету • Білий заголовок',
    badge: '03',
    rulesSummary:
      'Насичений/темний фон факультету + текстура 70%, білий заголовок #F7FAFF, примусово синій дуотон + біла висічка #F7FAFF.',
    defaults: {
      headline: 'ЩО ТАКЕ\nБЮДЖЕТ?',
      numberText: '',
      showNumber: false,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'КЛЮЧОВІ ФАКТИ',
      listItemsHtml: [
        '<b>Бюджет ОСС</b> формується зі студентських внесків та фінансування університету;',
        'Кожна <b>СО</b> може подати кошторис свого проєкту на розгляд Конгрегації;',
        'Конгрегація Студентів затверджує бюджет більшістю голосів на відкритому засіданні;',
        'Звітність про витрати публікується відкрито після завершення півріччя.',
      ],
      blocks: [
        {
          heading: 'ЯК ФОРМУЄТЬСЯ БЮДЖЕТ',
          bodyHtml:
            'Бюджет органів студентського самоврядування (<b>ОСС</b>) розподіляється між проєктами студентських організацій, СБО та гуртожитками.',
        },
        {
          heading: 'ХТО УХВАЛЮЄ РІШЕННЯ',
          bodyHtml:
            '<b>Конгрегація Студентів</b> — вищий представницький орган студентства НаУКМА, який контролює прозорість кожної гривні.',
        },
        {
          heading: 'ЯК ПОДАТИ ПРОЄКТ',
          bodyHtml:
            'Заповніть форму кошторису за <b>5 днів</b> до чергового засідання та презентуйте ідею делегатам.',
        },
      ],
    },
  },
  crosspost: {
    id: 'crosspost',
    title: 'Кроспостинг',
    subtitle: 'Фон #052159 • Білий заголовок',
    badge: '04',
    rulesSummary:
      'Фон #052159 + текстура 70%, заголовок #F7FAFF, примусово синій дуотон + біла висічка #F7FAFF.',
    defaults: {
      headline: 'РІЗНИЦЯ МІЖ\nСК ТА КС?!',
      numberText: '',
      showNumber: false,
      showMetadata: false,
      defaultInnerLayout: 'blocks',
      listTitle: 'ХТО ЗА ЩО ВІДПОВІДАЄ',
      listItemsHtml: [
        '<b>КС (Конгрегація)</b> — законодавчий орган: ухвалює бюджет, положення та контролює СК;',
        '<b>СК (Студентська Колегія)</b> — виконавчий орган: реалізує події, ініціативи та сервіси;',
        '<b>КРК</b> — незалежний контроль дотримання норм і бюджетної дисципліни;',
        '<b>СВК</b> — організовує прозорі студентські вибори в Могилянці.',
      ],
      blocks: [
        {
          heading: 'КОНГРЕГАЦІЯ СТУДЕНТІВ',
          bodyHtml:
            'Представницький і нормотворчий орган, до якого обираються делегати від <b>усіх факультетів</b> НаУКМА. Ухвалює бюджет та ключові рішення.',
        },
        {
          heading: 'СТУДЕНТСЬКА КОЛЕГІЯ',
          bodyHtml:
            'Виконавчий орган студентського самоврядування, який втілює проєкти, події та щоденну операційну роботу для спільноти.',
        },
        {
          heading: 'ЧОМУ ЦЕ ВАЖЛИВО',
          bodyHtml:
            'Поділ гілок влади гарантує <b>підзвітність, прозорість</b> і реальний вплив кожного студента.',
        },
      ],
    },
  },
  freestyle: {
    id: 'freestyle',
    title: 'Фрістайл',
    subtitle: 'Вільні комбінації з палітри КС',
    badge: '05',
    rulesSummary:
      'Вільний режим у межах фірмової палітри НаУКМА: обирайте будь-який фон, колір заголовка, режим фото та вмикайте/вимикайте білу висічку.',
    defaults: {
      headline: 'СПЕЦПРОЄКТ\nКС НаУКМА',
      numberText: '2027',
      showNumber: false,
      showMetadata: true,
      defaultInnerLayout: 'blocks',
      listTitle: 'ГОЛОВНЕ',
      listItemsHtml: [
        'Вільне поєднання кольорів фону та заголовка з <b>палітри НаУКМА</b>;',
        'Фірмові текстури паперу та зерно застосовуються автоматично;',
        'Ви можете вмикати або вимикати білу ламану висічку для фото.',
      ],
      blocks: [
        {
          heading: 'ГОЛОВНА ТЕМА',
          bodyHtml:
            'Використовуйте режим <b>Фрістайл</b> для нестандартних спецпроєктів, привітань, опитувань або партнерських публікацій.',
        },
        {
          heading: 'ДЕТАЛІ',
          bodyHtml:
            'Усі шрифти, пропорції та текстури брендбуку КС НаУКМА зберігаються автоматично.',
        },
        {
          heading: 'КОНТАКТИ',
          bodyHtml:
            'Пишіть нам у дірект або звертайтеся до делегатів свого факультету.',
        },
      ],
    },
  },
};

export const STICKER_SYMBOLS = [
  { label: '!', text: '!' },
  { label: '?', text: '?' },
  { label: '?!', text: '?!' },
  { label: '!!', text: '!!' },
  { label: '$', text: '$' },
  { label: '#%&', text: '#%&' },
  { label: '→', text: '→' },
  { label: '↓', text: '↓' },
  { label: '№', text: '№' },
  { label: '*', text: '*' },
];

export const STICKER_COLORS = [
  { hex: '#0A3D8F', name: 'Кобальт темний (Figma стандарт)' },
  { hex: '#062159', name: 'Темно-синій КС' },
  { hex: '#0D52BF', name: 'Кобальт КС' },
  { hex: '#F7FAFF', name: 'Білий КС' },
  { hex: '#8D0517', name: 'Бордовий ФПвН' },
  { hex: '#6C141A', name: 'Темний бордо ФПвН' },
  { hex: '#F5B012', name: 'Жовтий ФСНСТ' },
  { hex: '#1E8E96', name: 'Бірюзовий ФМВВ' },
  { hex: '#0075B2', name: 'Синій ФГН' },
  { hex: '#ED6B40', name: 'Помаранчевий ФЕН' },
  { hex: '#006E30', name: 'Зелений ФПрН' },
  { hex: '#99338A', name: 'Пурпуровий ФОЗ' },
];

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 175;
}

export function resolveTheme(config: RubricConfigState): ResolvedTheme {
  switch (config.rubric) {
    case 'summary': {
      const innerAccent = isLightHex(config.summaryAccentColor)
        ? findFamilyByHex(config.summaryAccentColor)?.base ?? COLORS.ksDarkBlue
        : config.summaryAccentColor;
      return {
        rubric: 'summary',
        coverBg: COLORS.deepNavy,
        coverBgTextureOpacity: 0.7,
        coverMetaColor: COLORS.lightBgAlt,
        coverTitleColor: config.summaryAccentColor,
        coverArrowColor: config.summaryAccentColor,
        coverTextHasPaperTexture: false,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode:
          config.summaryPhotoMode === 'blue-duotone' ? 'blue-duotone' : 'tint',
        photoTintHex:
          config.summaryPhotoMode === 'blue-duotone'
            ? COLORS.ksCobalt
            : config.summaryAccentColor,
        photoOnLightBg: false,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'announcement': {
      const tintFam = findFamilyByHex(config.announcementTintColor);
      const innerAccent = isLightHex(config.announcementTintColor)
        ? tintFam?.dark ?? COLORS.ksDarkBlue
        : config.announcementTintColor;
      return {
        rubric: 'announcement',
        coverBg: COLORS.lightBg,
        coverBgTextureOpacity: 0.1,
        coverMetaColor: COLORS.mutedSlate,
        coverTitleColor: COLORS.ksRoyalBlue,
        coverArrowColor: COLORS.ksRoyalBlue,
        coverTextHasPaperTexture: false,
        photoHasCutout: false,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'tint',
        photoTintHex: config.announcementTintColor,
        photoOnLightBg: true,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'explainer': {
      const bgIsLight = isLightHex(config.explainerBgColor);
      const bgFam = findFamilyByHex(config.explainerBgColor);
      const innerAccent = bgIsLight
        ? bgFam?.dark ?? COLORS.ksDarkBlue
        : config.explainerBgColor;
      return {
        rubric: 'explainer',
        coverBg: config.explainerBgColor,
        coverBgTextureOpacity: bgIsLight ? 0.15 : 0.7,
        coverMetaColor: bgIsLight ? COLORS.ksDarkBlue : COLORS.mutedGrayLight,
        coverTitleColor: bgIsLight ? COLORS.ksDarkBlue : COLORS.cutoutWhite,
        coverArrowColor: bgIsLight ? COLORS.ksDarkBlue : COLORS.cutoutWhite,
        coverTextHasPaperTexture: !bgIsLight,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'blue-duotone',
        photoTintHex: COLORS.ksCobalt,
        photoOnLightBg: bgIsLight,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
    case 'crosspost':
      return {
        rubric: 'crosspost',
        coverBg: COLORS.crosspostNavy,
        coverBgTextureOpacity: 0.7,
        coverMetaColor: COLORS.lightBgAlt,
        coverTitleColor: COLORS.cutoutWhite,
        coverArrowColor: COLORS.cutoutWhite,
        coverTextHasPaperTexture: true,
        photoHasCutout: true,
        photoCutoutColor: COLORS.cutoutWhite,
        photoDuotoneMode: 'blue-duotone',
        photoTintHex: COLORS.ksCobalt,
        photoOnLightBg: false,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: COLORS.crosspostNavy,
        innerDividerColor: COLORS.darkText,
      };
    case 'freestyle': {
      const bgIsLight = isLightHex(config.freestyleBgColor);
      const titleIsLight = isLightHex(config.freestyleTitleColor);
      const innerAccent = titleIsLight
        ? bgIsLight
          ? COLORS.ksDarkBlue
          : config.freestyleBgColor
        : config.freestyleTitleColor;
      return {
        rubric: 'freestyle',
        coverBg: config.freestyleBgColor,
        coverBgTextureOpacity: bgIsLight ? 0.12 : 0.7,
        coverMetaColor: bgIsLight ? COLORS.mutedSlate : COLORS.lightBgAlt,
        coverTitleColor: config.freestyleTitleColor,
        coverArrowColor: config.freestyleTitleColor,
        coverTextHasPaperTexture: titleIsLight,
        photoHasCutout: config.freestylePhotoCutout,
        photoCutoutColor: COLORS.cutoutWhite, // ALWAYS fixed #F7FAFF!
        photoDuotoneMode:
          config.freestylePhotoMode === 'blue-duotone' ? 'blue-duotone' : 'tint',
        photoTintHex:
          config.freestylePhotoMode === 'blue-duotone'
            ? COLORS.ksCobalt
            : config.freestyleTitleColor,
        photoOnLightBg: bgIsLight,
        innerBg: COLORS.lightBg,
        innerBgTextureOpacity: 0.1,
        innerTextColor: COLORS.darkText,
        innerAccentColor: innerAccent,
        innerDividerColor: COLORS.darkText,
      };
    }
  }
}

export function resolveInnerSlideVisuals(
  slide: InnerSlide,
  theme: ResolvedTheme
): {
  bg: string;
  bgTextureOpacity: number;
  textColor: string;
  accentColor: string;
  dividerColor: string;
  isDarkBg: boolean;
  photoTheme: ResolvedTheme;
} {
  const allowsColoredBg =
    theme.rubric === 'explainer' || theme.rubric === 'freestyle';
  const bg =
    allowsColoredBg && slide.bgColor ? slide.bgColor : theme.innerBg;
  const isDarkBg = !isLightHex(bg);
  const bgTextureOpacity = isDarkBg ? 0.7 : 0.1;
  const textColor = isDarkBg ? COLORS.cutoutWhite : COLORS.darkText;
  const dividerColor = isDarkBg ? COLORS.cutoutWhite : COLORS.darkText;
  const defaultAccent = isDarkBg ? COLORS.cutoutWhite : theme.innerAccentColor;
  const accentColor = slide.customAccentColor || defaultAccent;

  const photoTheme: ResolvedTheme = {
    ...theme,
    photoOnLightBg: !isDarkBg,
    photoHasCutout: isDarkBg ? true : theme.photoHasCutout,
  };

  return {
    bg,
    bgTextureOpacity,
    textColor,
    accentColor,
    dividerColor,
    isDarkBg,
    photoTheme,
  };
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getTodayFormatted(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function createDefaultCover(
  rubric: RubricId = 'summary',
  format: CanvasFormatId = '4:5'
): CoverSlide {
  const defaults = RUBRIC_PRESETS[rubric].defaults;
  const spec = getFormatSpec(format);
  return {
    id: createId('cover'),
    type: 'cover',
    metadata: `XIII скликання • ${getTodayFormatted()}`,
    showMetadata: defaults.showMetadata,
    headline: defaults.headline,
    headlineSize: 123, // Figma KyivType Sans Heavy (100–125 pt)
    numberText: defaults.numberText,
    numberSize: 146, // Fixed Figma Reggae One 146 pt (87:19648 ov 587)
    showNumber: defaults.showNumber,
    showArrow: true,
    photos: [
      {
        uid: createId('photo'),
        id: '07_money_jar',
        source: 'builtin',
        src: './assets/07_money_jar.png',
        label: 'Банка з купюрами',
        x: spec.defaultPhotoX,
        y: spec.defaultPhotoY,
        scale: spec.defaultPhotoScale,
        rotation: -10,
        cutoutSeed: 1,
        whiteReplaceColor: COLORS.cutoutWhite,
      },
    ],
    stickers: [],
  };
}

export function createDefaultInnerSlide(
  rubric: RubricId = 'summary',
  overrideLayout?: InnerLayoutType
): InnerSlide {
  const defaults = RUBRIC_PRESETS[rubric].defaults;
  const layout = overrideLayout ?? defaults.defaultInnerLayout;
  return {
    id: createId('slide'),
    type: 'inner',
    layout,
    listTitle: defaults.listTitle,
    listTitleSize: 130, // Fixed Figma Proba Pro Bold 130 pt all-small-caps (75:12696, 87:19612)
    listStyle: 'numbered',
    listItemsHtml: [...defaults.listItemsHtml],
    listFontSize: 50, // Fixed Figma Proba Pro 50 pt (75:12696, 87:19612)
    blockCount: 2,
    blocks: defaults.blocks.map((b) => ({
      id: createId('blk'),
      heading: b.heading,
      bodyHtml: b.bodyHtml,
    })),
    blocksHeadingSize: 130, // Fixed Figma Proba Pro Bold 130 pt all-small-caps (87:19469, 87:19608)
    blocksFontSize: 50, // Fixed Figma Proba Pro 50 pt (87:19469, 87:19608)
    pagination: 'number',
    bgColor: null,
    bgShade: 'dark',
    customAccentColor: null,
    accentShade: 'base',
    photos: [],
    stickers: [],
  };
}

export function createDefaultProject(): CarouselProject {
  return {
    version: 3,
    config: {
      format: '4:5',
      rubric: 'summary',
      summaryColorShade: 'base',
      summaryAccentColor: '#F5B012',
      summaryPhotoMode: 'blue-duotone',
      announcementColorShade: 'base',
      announcementTintColor: '#1E8E96',
      explainerColorShade: 'dark',
      explainerBgColor: '#035227',
      freestyleBgShade: 'dark',
      freestyleBgColor: '#3A205D',
      freestyleTitleShade: 'base',
      freestyleTitleColor: '#F5B012',
      freestylePhotoMode: 'blue-duotone',
      freestylePhotoCutout: true,
    },
    slides: [
      createDefaultCover('summary', '4:5'),
      createDefaultInnerSlide('summary'),
    ],
    activeSlideIndex: 0,
    edited: {
      coverHeadline: false,
      coverNumber: false,
      coverMetadata: false,
      innerSlides: {},
    },
  };
}
