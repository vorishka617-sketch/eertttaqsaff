import type { SceneObjectType } from '../../../types/editor';
import { DOOR_OPENING_WIDTH } from '../../map/MapConstants';
import {
  getBedVariantMeta,
  getDecorVariantMeta,
  type TypeDefaultMeta,
} from './ObjectVariantSpecs';

export function getTypeDefaultMeta(type: SceneObjectType): TypeDefaultMeta {
  switch (type) {
    case 'locker':
      return {
        kind: 'interactable',
        label: 'Железный шкаф',
        collider: { enabled: true, autoSync: true, halfW: 0.56, halfD: 0.48, offsetX: 0, offsetZ: 0, exemptWhenHiding: true },
        trigger: { autoSync: true, sizeX: 1.28, sizeY: 2.25, sizeZ: 1.28, offsetX: 0, offsetY: 1.075, offsetZ: 0.14 },
      };
    case 'cabinet':
      return {
        kind: 'interactable',
        label: 'Деревянный шкафчик',
        sublabel: 'Обыскать шкафчик',
        collider: { enabled: true, autoSync: true, halfW: 0.44, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.84, sizeY: 1.5, sizeZ: 0.92, offsetX: 0, offsetY: 0.75, offsetZ: 0.14 },
        variant: { isOpen: false, lootType: 'empty', cabinetStyle: 'hinged' },
      };
    case 'door':
    case 'basement_door':
      return {
        kind: 'interactable',
        label: type === 'basement_door' ? 'Дверь в Подвал (Ключ!)' : 'Больничная дверь',
        collider: { enabled: true, autoSync: true, halfW: DOOR_OPENING_WIDTH * 0.5, halfD: 0.12, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: DOOR_OPENING_WIDTH, sizeY: 2.34, sizeZ: 0.36, offsetX: 0, offsetY: 1.18, offsetZ: 0 },
        variant: { isOpen: false, isLocked: type === 'basement_door' },
      };
    case 'exit':
      return {
        kind: 'interactable',
        label: 'Главная дверь корпуса Б',
        sublabel: 'Под напряжением 380В!',
        collider: { enabled: true, autoSync: true, halfW: 1.32, halfD: 0.24, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 2.6, sizeY: 2.75, sizeZ: 0.95, offsetX: 0, offsetY: 1.35, offsetZ: 0 },
        variant: { isOpen: false, isLocked: true, planksCount: 3 },
      };
    case 'morgue_glass':
      return {
        kind: 'interactable',
        label: 'Стеклянная витрина Морга',
        sublabel: 'Внутри Ключ от сейфа — разбейте Разбитым топором',
        collider: { enabled: true, autoSync: true, halfW: 0.52, halfD: 0.42, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.05, sizeY: 1.85, sizeZ: 0.85, offsetX: 0, offsetY: 1.1, offsetZ: 0 },
        variant: { isOpen: false },
      };
    case 'safe_box':
      return {
        kind: 'interactable',
        label: 'Стальной сейф',
        sublabel: 'Нужен Ключ от сейфа (из витрины Морга)',
        collider: { enabled: true, autoSync: true, halfW: 0.58, halfD: 0.55, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.1, sizeY: 1.35, sizeZ: 1.0, offsetX: 0, offsetY: 0.62, offsetZ: -0.1 },
        variant: { isOpen: false },
      };
    case 'generator_power':
      return {
        kind: 'interactable',
        label: 'Генератор · Кнопка А (380В)',
        sublabel: 'Обесточить Главную дверь (нужен дизель и АКБ)',
        collider: { enabled: true, autoSync: true, halfW: 1.32, halfD: 0.72, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.85, sizeY: 1.5, sizeZ: 0.9, offsetX: -0.52, offsetY: 0.9, offsetZ: -0.35 },
      };
    case 'generator_lights':
      return {
        kind: 'interactable',
        label: 'Генератор · Кнопка Б (Свет)',
        sublabel: 'Вырубить свет во всём здании (~60с тьмы)',
        collider: { enabled: false, autoSync: false, halfW: 0.4, halfD: 0.4, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.85, sizeY: 1.5, sizeZ: 0.9, offsetX: 0.52, offsetY: 0.9, offsetZ: -0.35 },
      };
    case 'weapon':
      return {
        kind: 'interactable',
        label: 'Пожарный топор',
        sublabel: 'Оглушите Г. Морозова Алексеевича [ЛКМ], чтобы забрать Ключ от подвала',
        collider: { enabled: true, autoSync: true, halfW: 0.38, halfD: 0.38, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.88, sizeY: 1.38, sizeZ: 0.88, offsetX: 0, offsetY: 0.73, offsetZ: 0 },
      };
    case 'crowbar':
      return {
        kind: 'interactable',
        label: 'Лом (Монтировка)',
        sublabel: 'Срывает доски с Главной двери',
        collider: { enabled: true, autoSync: true, halfW: 0.38, halfD: 0.38, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.85, sizeY: 1.25, sizeZ: 0.85, offsetX: 0, offsetY: 0.69, offsetZ: 0 },
      };
    case 'upgrade':
      return {
        kind: 'interactable',
        label: 'Модуль оптики МК-II',
        sublabel: 'Установить на фонарик [ПКМ / E]',
        collider: { enabled: true, autoSync: true, halfW: 0.38, halfD: 0.38, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.82, sizeY: 1.3, sizeZ: 0.82, offsetX: 0, offsetY: 0.69, offsetZ: 0 },
      };
    case 'screwdriver':
      return {
        kind: 'interactable',
        label: 'Крестовая отвёртка',
        sublabel: 'Откручивает вентиляционные решётки и крышку щитка',
        collider: { enabled: true, autoSync: true, halfW: 0.34, halfD: 0.34, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.82, sizeY: 1.22, sizeZ: 0.82, offsetX: 0, offsetY: 0.66, offsetZ: 0 },
      };
    case 'wire_cutters':
      return {
        kind: 'interactable',
        label: 'Диэлектрические кусачки',
        sublabel: 'Перерезают кабель 380В в электрощитке',
        collider: { enabled: true, autoSync: true, halfW: 0.36, halfD: 0.36, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.84, sizeY: 1.25, sizeZ: 0.84, offsetX: 0, offsetY: 0.68, offsetZ: 0 },
      };
    case 'bolt_cutters':
      return {
        kind: 'interactable',
        label: 'Тяжёлый болторез',
        sublabel: 'Перекусывает цепи на стальных решётках',
        collider: { enabled: true, autoSync: true, halfW: 0.38, halfD: 0.38, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.88, sizeY: 1.32, sizeZ: 0.88, offsetX: 0, offsetY: 0.7, offsetZ: 0 },
      };
    case 'hammer':
      return {
        kind: 'interactable',
        label: 'Слесарный молоток',
        sublabel: 'Разбивает заколоченные ящики с припасами',
        collider: { enabled: true, autoSync: true, halfW: 0.36, halfD: 0.36, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.84, sizeY: 1.25, sizeZ: 0.84, offsetX: 0, offsetY: 0.68, offsetZ: 0 },
      };
    case 'electrical_panel':
      return {
        kind: 'interactable',
        label: 'Электрощиток (380В)',
        sublabel: 'Открутите кожух Отвёрткой, затем перекусите кабель Кусачками',
        collider: { enabled: true, autoSync: true, halfW: 0.44, halfD: 0.2, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.96, sizeY: 1.32, sizeZ: 0.75, offsetX: 0, offsetY: 1.38, offsetZ: 0.12 },
        variant: { isOpen: false, isLocked: true },
      };
    case 'chained_barrier':
      return {
        kind: 'interactable',
        label: 'Решётка на цепях',
        sublabel: 'Перекусите цепи Болторезом',
        collider: { enabled: true, autoSync: true, halfW: 1.48, halfD: 0.24, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 2.6, sizeY: 2.6, sizeZ: 0.85, offsetX: 0, offsetY: 1.3, offsetZ: 0 },
        variant: { isOpen: false, isLocked: true },
      };
    case 'nailed_crate':
      return {
        kind: 'interactable',
        label: 'Заколоченный ящик',
        sublabel: 'Разбейте доски Молотком',
        collider: { enabled: true, autoSync: true, halfW: 0.52, halfD: 0.52, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.08, sizeY: 1.15, sizeZ: 1.08, offsetX: 0, offsetY: 0.56, offsetZ: 0 },
        variant: { isOpen: false, lootType: 'battery' },
      };
    case 'vent_grate':
      return {
        kind: 'interactable',
        label: 'Вентиляционный лаз',
        sublabel: 'Открутите решётку Отвёрткой и пролезьте в присяде [C]',
        collider: { enabled: true, autoSync: true, halfW: 0.74, halfD: 0.26, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.48, sizeY: 1.35, sizeZ: 0.9, offsetX: 0, offsetY: 0.68, offsetZ: 0 },
        variant: { isOpen: false },
      };
    case 'battery':
      return {
        kind: 'interactable',
        label: 'Батарея 9V',
        collider: { enabled: false, autoSync: true, halfW: 0.32, halfD: 0.32, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.68, sizeY: 1.15, sizeZ: 0.68, offsetX: 0, offsetY: 0.63, offsetZ: 0 },
      };
    case 'eye':
      return {
        kind: 'interactable',
        label: 'Препарат «Глаз»',
        collider: { enabled: false, autoSync: true, halfW: 0.25, halfD: 0.2, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.75, sizeY: 0.75, sizeZ: 0.55, offsetX: 0, offsetY: 0, offsetZ: 0.15 },
      };
    case 'blue_potion':
      return {
        kind: 'interactable',
        label: 'Синее зелье (колба)',
        sublabel: 'Выпить сразу · С Чёрным за 7с: Ускорение (одно — дезориентация)',
        collider: { enabled: true, autoSync: true, halfW: 0.26, halfD: 0.26, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.62, sizeY: 1.28, sizeZ: 0.62, offsetX: 0, offsetY: 0.64, offsetZ: 0 },
      };
    case 'black_potion':
      return {
        kind: 'interactable',
        label: 'Чёрное зелье (колба)',
        sublabel: 'Выпить сразу · С Синим за 7с: Невидимость + Ночное зрение (одно — головокружение)',
        collider: { enabled: true, autoSync: true, halfW: 0.26, halfD: 0.26, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.62, sizeY: 1.28, sizeZ: 0.62, offsetX: 0, offsetY: 0.64, offsetZ: 0 },
      };
    case 'creaking_floor':
      return {
        kind: 'interactable',
        label: 'Скрипучий пол',
        sublabel: 'Осторожно — старые половицы трещат под ногами!',
        collider: { enabled: false, autoSync: false, halfW: 0.9, halfD: 0.9, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.8, sizeY: 0.25, sizeZ: 1.8, offsetX: 0, offsetY: 0.1, offsetZ: 0 },
        variant: { isTriggeredByPlayer: true, creakNoiseLevel: 95, creakCooldown: 3.5 },
      };
    case 'note':
      return {
        kind: 'interactable',
        label: 'Записка',
        collider: { enabled: true, autoSync: true, halfW: 0.4, halfD: 0.3, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.8, sizeY: 1.1, sizeZ: 0.65, offsetX: 0, offsetY: 0.56, offsetZ: 0 },
        variant: { noteTitle: 'Заметка', noteAuthor: 'Персонал', noteBody: 'Новая заметка на объекте.' },
      };
    case 'hospital_map':
      return {
        kind: 'interactable',
        label: 'Карта корпуса Б (План)',
        sublabel: 'Навигатор по всем комнатам и подвалу — забрать в инвентарь',
        collider: { enabled: false, autoSync: true, halfW: 0.52, halfD: 0.16, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.25, sizeY: 1.15, sizeZ: 0.8, offsetX: 0, offsetY: 0, offsetZ: 0.25 },
      };
    case 'basement_key':
    case 'safe_key':
    case 'master_key':
      return {
        kind: 'interactable',
        label: type === 'basement_key' ? 'Ключ от подвала' : type === 'safe_key' ? 'Ключ от сейфа' : 'Мастер-ключ',
        collider: { enabled: false, autoSync: true, halfW: 0.25, halfD: 0.25, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.9, sizeY: 1.1, sizeZ: 0.9, offsetX: 0, offsetY: 0.35, offsetZ: 0 },
      };
    case 'bed': {
      const bm = getBedVariantMeta('standard');
      return { kind: 'furniture', label: bm.label, collider: bm.collider, trigger: bm.trigger, variant: { bedStyle: 'standard' } };
    }
    case 'decor': {
      const dm = getDecorVariantMeta('potted_ficus');
      return { kind: 'furniture', label: dm.label, collider: dm.collider, trigger: dm.trigger, variant: { decorStyle: 'potted_ficus' } };
    }
    case 'crate':
      return {
        kind: 'furniture',
        label: 'Медицинский ящик',
        collider: { enabled: true, autoSync: true, halfW: 0.48, halfD: 0.48, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.96, sizeY: 0.96, sizeZ: 0.96, offsetX: 0, offsetY: 0.48, offsetZ: 0 },
      };
    case 'table':
      return {
        kind: 'furniture',
        label: 'Металлический стол',
        collider: { enabled: true, autoSync: true, halfW: 0.72, halfD: 0.45, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 1.44, sizeY: 0.85, sizeZ: 0.9, offsetX: 0, offsetY: 0.425, offsetZ: 0 },
      };
    case 'player_spawn':
      return {
        kind: 'spawn',
        label: 'Спавн игрока',
        collider: { enabled: false, autoSync: false, halfW: 0.35, halfD: 0.35, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.8, sizeY: 1.8, sizeZ: 0.8, offsetX: 0, offsetY: 0.9, offsetZ: 0 },
      };
    case 'doctor_spawn':
      return {
        kind: 'spawn',
        label: 'Спавн Врача (Морозов)',
        collider: { enabled: false, autoSync: false, halfW: 0.4, halfD: 0.4, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.9, sizeY: 2.1, sizeZ: 0.9, offsetX: 0, offsetY: 1.05, offsetZ: 0 },
      };
    case 'patrol_point':
      return {
        kind: 'patrol',
        label: 'Точка патруля врача',
        collider: { enabled: false, autoSync: false, halfW: 0.3, halfD: 0.3, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.75, sizeY: 1.5, sizeZ: 0.75, offsetX: 0, offsetY: 0.75, offsetZ: 0 },
      };
    default:
      return {
        kind: 'furniture',
        label: 'Объект',
        collider: { enabled: true, autoSync: true, halfW: 0.45, halfD: 0.45, offsetX: 0, offsetZ: 0 },
        trigger: { autoSync: true, sizeX: 0.9, sizeY: 0.9, sizeZ: 0.9, offsetX: 0, offsetY: 0.45, offsetZ: 0 },
      };
  }
}
