export type TextureAssetKey =
  | 'floor_upper'
  | 'floor_upper_normal'
  | 'floor_upper_roughness'
  | 'wall_upper'
  | 'wall_upper_normal'
  | 'wall_upper_roughness'
  | 'ceiling'
  | 'ceiling_normal'
  | 'floor_basement'
  | 'floor_basement_normal'
  | 'floor_basement_roughness'
  | 'wall_basement'
  | 'wall_basement_normal'
  | 'wall_basement_roughness'
  | 'locker'
  | 'locker_normal'
  | 'locker_roughness'
  | 'wood_cabinet'
  | 'wood_cabinet_normal'
  | 'drawer_front'
  | 'door'
  | 'door_normal'
  | 'door_roughness'
  | 'plank'
  | 'rusted_metal'
  | 'rusted_metal_normal'
  | 'rusted_metal_roughness'
  | 'blood_decal'
  | 'hospital_map'
  | 'doctor_coat'
  | 'doctor_coat_normal'
  | 'doctor_coat_roughness'
  | 'doctor_skin'
  | 'doctor_skin_normal'
  | 'doctor_skin_roughness';

export type SoundAssetKey =
  | 'ambient_corridor_loop'
  | 'doctor_chainsaw_loop'
  | 'heartbeat'
  | 'doctor_step'
  | 'distant_sting'
  | 'player_step'
  | 'player_sprint_step'
  | 'player_crouch_step'
  | 'flashlight_click'
  | 'floor_creak'
  | 'pickup_heavy'
  | 'pickup_key'
  | 'pickup_paper'
  | 'pickup_eye'
  | 'pickup_tech'
  | 'inventory_scroll'
  | 'door_open'
  | 'door_close'
  | 'door_lock'
  | 'door_unlock'
  | 'door_locked_rattle'
  | 'door_breach_attempt'
  | 'door_breach_break'
  | 'axe_strike'
  | 'swing_axe'
  | 'swing_crowbar'
  | 'glass_shatter'
  | 'generator_fuel'
  | 'generator_power'
  | 'generator_lights'
  | 'cabinet_open'
  | 'cabinet_close'
  | 'safe_open'
  | 'jumpscare'
  | 'jumpscare_nightmare'
  | 'death_saw'
  | 'escape_chime'
  | 'electrocution'
  | 'chase_sting'
  | 'eye_vision_in'
  | 'eye_vision_out'
  | 'locker_enter'
  | 'locker_exit'
  | 'plank_break'
  | 'potion_invisibility'
  | 'potion_speed'
  | 'potion_dizziness'
  | 'potion_disorientation';

export type TextureAssetCategory = 'Архитектура' | 'Мебель и пропы' | 'Враг' | 'Детали';
export type SoundAssetCategory = 'Лупы и атмосфера' | 'Персонаж и шаги' | 'Двери и объекты' | 'Эффекты и скримеры';

export interface TextureAssetDescriptor {
  id: TextureAssetKey;
  stem: TextureAssetKey;
  labelRu: string;
  usageRu: string;
  category: TextureAssetCategory;
}

export interface SoundAssetDescriptor {
  id: SoundAssetKey;
  stem: SoundAssetKey;
  labelRu: string;
  usageRu: string;
  category: SoundAssetCategory;
  isLoop: boolean;
}

export interface ResolvedTextureAssetMeta extends TextureAssetDescriptor {
  activeFileName: string | null;
  url: string | null;
}

export interface ResolvedSoundAssetMeta extends SoundAssetDescriptor {
  activeFileName: string | null;
  url: string | null;
}

let rawTextureModules: Record<string, string> = {};
let rawSoundModules: Record<string, string> = {};
try {
  rawTextureModules = import.meta.glob<string>(
    '/src/assets/textures/*.{png,jpg,jpeg,webp}',
    { eager: true, import: 'default' },
  );
  rawSoundModules = import.meta.glob<string>(
    '/src/assets/sounds/*.{wav,mp3,ogg,webm}',
    { eager: true, import: 'default' },
  );
} catch {
  // Non-Vite Node runtime fallback (headless behavioral tests)
}

// All built-in base textures are 1024x1024 (1K) PNG with aspect-aligned mesh UVs.
// Extension priority allows dropping e.g. `.webp` or `.ogg`/`.mp3` alongside built-in `.png`/`.wav`
const TEXTURE_EXT_PRIORITY: Record<string, number> = {
  webp: 4,
  png: 3,
  jpg: 2,
  jpeg: 1,
};

const SOUND_EXT_PRIORITY: Record<string, number> = {
  ogg: 4,
  mp3: 3,
  webm: 2,
  wav: 1,
};

function buildStemMap(
  modules: Record<string, string>,
  priority: Record<string, number>,
): Map<string, { fileName: string; url: string; score: number }> {
  const map = new Map<string, { fileName: string; url: string; score: number }>();
  for (const [fullPath, url] of Object.entries(modules)) {
    const fileName = fullPath.split('/').pop() || fullPath;
    const dotIdx = fileName.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const rawStem = fileName.slice(0, dotIdx).toLowerCase();
    const stem = rawStem.startsWith('retro_') ? rawStem.slice('retro_'.length) : rawStem;
    const ext = fileName.slice(dotIdx + 1).toLowerCase();
    const score = (rawStem.startsWith('retro_') ? 0 : 10) + (priority[ext] ?? 0);
    const existing = map.get(stem);
    if (!existing || score > existing.score) {
      map.set(stem, { fileName, url, score });
    }
  }
  return map;
}

const textureStemMap = buildStemMap(rawTextureModules, TEXTURE_EXT_PRIORITY);
const soundStemMap = buildStemMap(rawSoundModules, SOUND_EXT_PRIORITY);

export const TEXTURE_DESCRIPTORS: TextureAssetDescriptor[] = [
  { id: 'floor_upper', stem: 'floor_upper', labelRu: 'Пол 1-го этажа', usageRu: 'Плитка коридоров и палат верхнего этажа.', category: 'Архитектура' },
  { id: 'floor_upper_normal', stem: 'floor_upper_normal', labelRu: 'Нормали пола 1-го этажа', usageRu: 'Рельеф швов и трещин плитки 1-го этажа.', category: 'Архитектура' },
  { id: 'floor_upper_roughness', stem: 'floor_upper_roughness', labelRu: 'Шероховатость пола 1-го этажа', usageRu: 'Блик фонарика на влажной плитке 1-го этажа.', category: 'Архитектура' },
  { id: 'wall_upper', stem: 'wall_upper', labelRu: 'Стены 1-го этажа', usageRu: 'Окрашенные стены и кафель верхнего этажа.', category: 'Архитектура' },
  { id: 'wall_upper_normal', stem: 'wall_upper_normal', labelRu: 'Нормали стен 1-го этажа', usageRu: 'Рельеф штукатурки и плитки стен 1-го этажа.', category: 'Архитектура' },
  { id: 'wall_upper_roughness', stem: 'wall_upper_roughness', labelRu: 'Шероховатость стен 1-го этажа', usageRu: 'Контроль матовости и бликов стен.', category: 'Архитектура' },
  { id: 'ceiling', stem: 'ceiling', labelRu: 'Потолок больницы', usageRu: 'Потолочные плиты коридоров, палат и подвала.', category: 'Архитектура' },
  { id: 'ceiling_normal', stem: 'ceiling_normal', labelRu: 'Нормали потолка', usageRu: 'Рельеф стыков потолочных плит.', category: 'Архитектура' },
  { id: 'floor_basement', stem: 'floor_basement', labelRu: 'Пол подвала', usageRu: 'Сырой бетонный пол нижнего уровня и котельной.', category: 'Архитектура' },
  { id: 'floor_basement_normal', stem: 'floor_basement_normal', labelRu: 'Нормали пола подвала', usageRu: 'Рельеф бетона и решёток подвала.', category: 'Архитектура' },
  { id: 'floor_basement_roughness', stem: 'floor_basement_roughness', labelRu: 'Шероховатость пола подвала', usageRu: 'Мокрые участки и отблеск фонарика в подвале.', category: 'Архитектура' },
  { id: 'wall_basement', stem: 'wall_basement', labelRu: 'Стены подвала', usageRu: 'Бетонные и кирпичные стены подвала.', category: 'Архитектура' },
  { id: 'wall_basement_normal', stem: 'wall_basement_normal', labelRu: 'Нормали стен подвала', usageRu: 'Грубый рельеф стен подвала.', category: 'Архитектура' },
  { id: 'wall_basement_roughness', stem: 'wall_basement_roughness', labelRu: 'Шероховатость стен подвала', usageRu: 'Сырость и матовость стен подвала.', category: 'Архитектура' },
  { id: 'door', stem: 'door', labelRu: 'Полотно дверей', usageRu: 'Все распашные двери палат и вход в подвал.', category: 'Мебель и пропы' },
  { id: 'door_normal', stem: 'door_normal', labelRu: 'Нормали дверей', usageRu: 'Рельеф филёнок и царапин на дверях.', category: 'Мебель и пропы' },
  { id: 'door_roughness', stem: 'door_roughness', labelRu: 'Шероховатость дверей', usageRu: 'Отблеск краски и металла на дверях.', category: 'Мебель и пропы' },
  { id: 'locker', stem: 'locker', labelRu: 'Шкафчик-укрытие', usageRu: 'Корпус и дверцы металлических шкафчиков для пряток.', category: 'Мебель и пропы' },
  { id: 'locker_normal', stem: 'locker_normal', labelRu: 'Нормали шкафчика', usageRu: 'Рельеф жалюзи и стыков металла шкафчика.', category: 'Мебель и пропы' },
  { id: 'locker_roughness', stem: 'locker_roughness', labelRu: 'Шероховатость шкафчика', usageRu: 'Блеск поцарапанной эмали шкафчика.', category: 'Мебель и пропы' },
  { id: 'wood_cabinet', stem: 'wood_cabinet', labelRu: 'Дерево тумб и столов', usageRu: 'Корпуса тумбочек, медицинских столов и полок.', category: 'Мебель и пропы' },
  { id: 'wood_cabinet_normal', stem: 'wood_cabinet_normal', labelRu: 'Нормали дерева тумб', usageRu: 'Фактура древесных волокон тумб и столов.', category: 'Мебель и пропы' },
  { id: 'drawer_front', stem: 'drawer_front', labelRu: 'Фасад ящиков', usageRu: 'Передние панели выдвижных ящиков тумбочек.', category: 'Мебель и пропы' },
  { id: 'plank', stem: 'plank', labelRu: 'Доски баррикад', usageRu: 'Заколоченные проёмы и деревянные доски.', category: 'Мебель и пропы' },
  { id: 'rusted_metal', stem: 'rusted_metal', labelRu: 'Ржавый металл', usageRu: 'Генератор, сейф, электрощитки, трубы и рамы.', category: 'Мебель и пропы' },
  { id: 'rusted_metal_normal', stem: 'rusted_metal_normal', labelRu: 'Нормали ржавого металла', usageRu: 'Коррозия и неровности металлических механизмов.', category: 'Мебель и пропы' },
  { id: 'rusted_metal_roughness', stem: 'rusted_metal_roughness', labelRu: 'Шероховатость ржавого металла', usageRu: 'Матовая ржавчина и блестящие края стали.', category: 'Мебель и пропы' },
  { id: 'blood_decal', stem: 'blood_decal', labelRu: 'Кровавые следы', usageRu: 'Пятна и подтёки крови на полу и в зонах опасности.', category: 'Детали' },
  { id: 'hospital_map', stem: 'hospital_map', labelRu: 'План больницы', usageRu: 'Лист карты на стене и в руках при нажатии M.', category: 'Детали' },
  { id: 'doctor_coat', stem: 'doctor_coat', labelRu: 'Халат доктора', usageRu: 'Окровавленный медицинский халат Г. Морозова.', category: 'Враг' },
  { id: 'doctor_coat_normal', stem: 'doctor_coat_normal', labelRu: 'Нормали халата доктора', usageRu: 'Складки ткани халата Г. Морозова.', category: 'Враг' },
  { id: 'doctor_coat_roughness', stem: 'doctor_coat_roughness', labelRu: 'Шероховатость халата', usageRu: 'Влажные пятна крови на ткани халата.', category: 'Враг' },
  { id: 'doctor_skin', stem: 'doctor_skin', labelRu: 'Кожа и лицо доктора', usageRu: 'Голова, лицо и руки Г. Морозова Алексеевича.', category: 'Враг' },
  { id: 'doctor_skin_normal', stem: 'doctor_skin_normal', labelRu: 'Нормали кожи доктора', usageRu: 'Детализация лица и шрамов доктора.', category: 'Враг' },
  { id: 'doctor_skin_roughness', stem: 'doctor_skin_roughness', labelRu: 'Шероховатость кожи доктора', usageRu: 'Живой влажный отблеск кожи в свете фонарика.', category: 'Враг' },
];

export const SOUND_DESCRIPTORS: SoundAssetDescriptor[] = [
  { id: 'ambient_corridor_loop', stem: 'ambient_corridor_loop', labelRu: 'Гул коридоров (луп)', usageRu: 'Постоянный фоновый гул больницы и меню (бесшовный цикл).', category: 'Лупы и атмосфера', isLoop: true },
  { id: 'doctor_chainsaw_loop', stem: 'doctor_chainsaw_loop', labelRu: 'Пила доктора (луп)', usageRu: 'Постоянное жужжание циркулярной пилы Г. Морозова в 3D-пространстве.', category: 'Лупы и атмосфера', isLoop: true },
  { id: 'distant_sting', stem: 'distant_sting', labelRu: 'Далёкий шорох коридора', usageRu: 'Случайный пугающий звук из глубины этажа.', category: 'Лупы и атмосфера', isLoop: false },
  { id: 'heartbeat', stem: 'heartbeat', labelRu: 'Сердцебиение', usageRu: 'Пульс игрока, учащающийся при приближении доктора.', category: 'Персонаж и шаги', isLoop: false },
  { id: 'player_step', stem: 'player_step', labelRu: 'Шаг игрока (ходьба)', usageRu: 'Обычные шаги игрока по полу коридоров.', category: 'Персонаж и шаги', isLoop: false },
  { id: 'player_sprint_step', stem: 'player_sprint_step', labelRu: 'Шаг игрока (бег)', usageRu: 'Громкие быстрые шаги при удержании Shift.', category: 'Персонаж и шаги', isLoop: false },
  { id: 'player_crouch_step', stem: 'player_crouch_step', labelRu: 'Шаг игрока (присед)', usageRu: 'Тихие приглушённые шаги в скрытном режиме.', category: 'Персонаж и шаги', isLoop: false },
  { id: 'doctor_step', stem: 'doctor_step', labelRu: 'Тяжёлый шаг доктора', usageRu: 'Шаги Г. Морозова с 3D-позиционированием и глушением за стенами.', category: 'Персонаж и шаги', isLoop: false },
  { id: 'flashlight_click', stem: 'flashlight_click', labelRu: 'Щелчок фонарика', usageRu: 'Включение и выключение фонарика (ПКМ / F).', category: 'Персонаж и шаги', isLoop: false },
  { id: 'floor_creak', stem: 'floor_creak', labelRu: 'Скрип половиц', usageRu: 'Громкий скрип ловушки пола (привлекает доктора).', category: 'Персонаж и шаги', isLoop: false },
  { id: 'inventory_scroll', stem: 'inventory_scroll', labelRu: 'Переключение слота', usageRu: 'Смена активного предмета в хотбаре (колёсико / 1-6).', category: 'Персонаж и шаги', isLoop: false },
  { id: 'pickup_heavy', stem: 'pickup_heavy', labelRu: 'Подбор тяжёлого предмета', usageRu: 'Топор, лом, канистра топлива, аккумулятор.', category: 'Двери и объекты', isLoop: false },
  { id: 'pickup_key', stem: 'pickup_key', labelRu: 'Подбор ключа', usageRu: 'Любые ключи от палат, кабинетов и подвала.', category: 'Двери и объекты', isLoop: false },
  { id: 'pickup_paper', stem: 'pickup_paper', labelRu: 'Подбор записки / карты', usageRu: 'Записки с кодами сейфа и план больницы.', category: 'Двери и объекты', isLoop: false },
  { id: 'pickup_eye', stem: 'pickup_eye', labelRu: 'Подбор Глаза тьмы', usageRu: 'Мистический артефакт ночного видения.', category: 'Двери и объекты', isLoop: false },
  { id: 'pickup_tech', stem: 'pickup_tech', labelRu: 'Подбор тех. предмета', usageRu: 'Предохранители, фонарик и прочие мелкие предметы.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_open', stem: 'door_open', labelRu: 'Открытие двери', usageRu: 'Скрип распахивающейся больничной двери.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_close', stem: 'door_close', labelRu: 'Закрытие двери', usageRu: 'Глухой хлопок закрывающейся двери.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_lock', stem: 'door_lock', labelRu: 'Закрытие замка / засова', usageRu: 'Щелчок защёлки при запирании двери изнутри.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_unlock', stem: 'door_unlock', labelRu: 'Отпирание двери ключом', usageRu: 'Открытие запертой двери подходящим ключом.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_locked_rattle', stem: 'door_locked_rattle', labelRu: 'Дёрганье запертой двери', usageRu: 'Попытка открыть дверь без нужного ключа.', category: 'Двери и объекты', isLoop: false },
  { id: 'door_breach_attempt', stem: 'door_breach_attempt', labelRu: 'Удар доктора в дверь', usageRu: 'Г. Морозов вышибает закрытую дверь (с 3D-панорамой).', category: 'Двери и объекты', isLoop: false },
  { id: 'door_breach_break', stem: 'door_breach_break', labelRu: 'Взлом двери доктором', usageRu: 'Финальный треск выбитой двери.', category: 'Двери и объекты', isLoop: false },
  { id: 'cabinet_open', stem: 'cabinet_open', labelRu: 'Открытие ящика тумбы', usageRu: 'Выдвижение ящика при поиске предметов и эликсиров.', category: 'Двери и объекты', isLoop: false },
  { id: 'cabinet_close', stem: 'cabinet_close', labelRu: 'Закрытие ящика тумбы', usageRu: 'Задвижение ящика обратно.', category: 'Двери и объекты', isLoop: false },
  { id: 'safe_open', stem: 'safe_open', labelRu: 'Открытие сейфа', usageRu: 'Тяжёлый скрежет дверцы сейфа после ввода кода.', category: 'Двери и объекты', isLoop: false },
  { id: 'locker_enter', stem: 'locker_enter', labelRu: 'Вход в шкафчик', usageRu: 'Лязг дверцы шкафчика при скрытии от доктора.', category: 'Двери и объекты', isLoop: false },
  { id: 'locker_exit', stem: 'locker_exit', labelRu: 'Выход из шкафчика', usageRu: 'Открытие шкафчика при выходе наружу.', category: 'Двери и объекты', isLoop: false },
  { id: 'plank_break', stem: 'plank_break', labelRu: 'Слом доски баррикады', usageRu: 'Хруст доски при разрушении преграды.', category: 'Двери и объекты', isLoop: false },
  { id: 'swing_axe', stem: 'swing_axe', labelRu: 'Взмах топором', usageRu: 'Лёгкий свист при замахе пожарным топором.', category: 'Двери и объекты', isLoop: false },
  { id: 'swing_crowbar', stem: 'swing_crowbar', labelRu: 'Взмах ломом', usageRu: 'Свист при замахе монтировкой.', category: 'Двери и объекты', isLoop: false },
  { id: 'axe_strike', stem: 'axe_strike', labelRu: 'Удар оружием / оглушение', usageRu: 'Попадание топором/ломом по доскам или Г. Морозову.', category: 'Двери и объекты', isLoop: false },
  { id: 'glass_shatter', stem: 'glass_shatter', labelRu: 'Разбитие стекла', usageRu: 'Разрушение стеклянного шкафчика или витрины.', category: 'Двери и объекты', isLoop: false },
  { id: 'generator_fuel', stem: 'generator_fuel', labelRu: 'Заправка генератора', usageRu: 'Заливка бензина из канистры в бак генератора.', category: 'Двери и объекты', isLoop: false },
  { id: 'generator_power', stem: 'generator_power', labelRu: 'Запуск генератора', usageRu: 'Раскрутка и включение резервного питания больницы.', category: 'Двери и объекты', isLoop: false },
  { id: 'generator_lights', stem: 'generator_lights', labelRu: 'Рубильник освещения', usageRu: 'Переключение блэкаута / света в коридорах.', category: 'Двери и объекты', isLoop: false },
  { id: 'chase_sting', stem: 'chase_sting', labelRu: 'Тревога погони', usageRu: 'Резкий аккорд при обнаружении игрока или возрождении доктора.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'jumpscare', stem: 'jumpscare', labelRu: 'Скример (обычный)', usageRu: 'Атака и захват игрока Г. Морозовым.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'jumpscare_nightmare', stem: 'jumpscare_nightmare', labelRu: 'Скример (Кошмар)', usageRu: 'Усиленный скример в режиме сложности «Кошмар».', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'death_saw', stem: 'death_saw', labelRu: 'Гибель от пилы', usageRu: 'Финальный визг пилы при смертельном захвате.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'electrocution', stem: 'electrocution', labelRu: 'Удар током', usageRu: 'Смерть при попытке вскрыть главный выход под напряжением.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'escape_chime', stem: 'escape_chime', labelRu: 'Звук спасения', usageRu: 'Чистый финальный аккорд при успешном побеге из больницы.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'eye_vision_in', stem: 'eye_vision_in', labelRu: 'Вход в «Око тьмы»', usageRu: 'Активация сверхъестественного ночного зрения.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'eye_vision_out', stem: 'eye_vision_out', labelRu: 'Выход из «Ока тьмы»', usageRu: 'Затухание эффекта Глаза тьмы.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'potion_invisibility', stem: 'potion_invisibility', labelRu: 'Эликсир: Невидимость', usageRu: 'Выпивание комбинации Чёрный + Синий эликсиры.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'potion_speed', stem: 'potion_speed', labelRu: 'Эликсир: Скорость', usageRu: 'Выпивание комбинации Синий + Чёрный эликсиры.', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'potion_dizziness', stem: 'potion_dizziness', labelRu: 'Эликсир: Головокружение', usageRu: 'Одиночный Чёрный эликсир (замедление и помутнение).', category: 'Эффекты и скримеры', isLoop: false },
  { id: 'potion_disorientation', stem: 'potion_disorientation', labelRu: 'Эликсир: Дезориентация', usageRu: 'Одиночный Синий эликсир (тяжёлая дезориентация).', category: 'Эффекты и скримеры', isLoop: false },
];

export const TEXTURE_ASSET_CATALOG: ResolvedTextureAssetMeta[] = TEXTURE_DESCRIPTORS.map((desc) => {
  const entry = textureStemMap.get(desc.stem);
  return {
    ...desc,
    activeFileName: entry?.fileName ?? null,
    url: entry?.url ?? null,
  };
});

export const SOUND_ASSET_CATALOG: ResolvedSoundAssetMeta[] = SOUND_DESCRIPTORS.map((desc) => {
  const entry = soundStemMap.get(desc.stem);
  return {
    ...desc,
    activeFileName: entry?.fileName ?? null,
    url: entry?.url ?? null,
  };
});

export function resolveTextureAssetUrl(key: TextureAssetKey): string | null {
  return textureStemMap.get(key)?.url ?? null;
}

export function resolveSoundAssetUrl(key: SoundAssetKey): string | null {
  return soundStemMap.get(key)?.url ?? null;
}
