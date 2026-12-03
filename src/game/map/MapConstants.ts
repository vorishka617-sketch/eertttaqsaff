import type { FloorLevel, MapDestination } from '../../types/game';

export const CELL_SIZE = 3.0; // 3 meters per grid cell
export const WALL_HEIGHT = 3.3; // 3.3 meters room height
export const EYE_HEIGHT = 1.66; // 1.66 meters standing eye height
export const CROUCH_EYE_HEIGHT = 1.04;
export const DOOR_OPENING_WIDTH = 1.44;
export const BASEMENT_Y = -3.4; // -3.4 meters below upper floor

export const UPPER_MAX_ROW = 17; // rows 0..16 belong to main upper building
export const STAIR_START_ROW = 17; // z = 51.0m (y = 0)
export const STAIR_END_ROW = 20; // z = 60.0m (y = -3.4)
export const STAIR_COL_START = 27;
export const STAIR_COL_END = 29; // exclusive -> walkable cols 27, 28
export const STAIR_MIN_X = STAIR_COL_START * CELL_SIZE; // 81.0m
export const STAIR_MAX_X = STAIR_COL_END * CELL_SIZE; // 87.0m
export const STAIR_START_Z = STAIR_START_ROW * CELL_SIZE; // 51.0m
export const STAIR_END_Z = STAIR_END_ROW * CELL_SIZE; // 60.0m

export const BASEMENT_START_ROW = 20;
export const BASEMENT_END_ROW = 27; // exclusive -> interior rows 20..25, south wall row 26
export const BASEMENT_COL_START = 13; // west wall col 13
export const BASEMENT_COL_END = 30; // exclusive -> east wall col 29
export const BASEMENT_START_Z = BASEMENT_START_ROW * CELL_SIZE; // 60.0m

export const BASEMENT_DOOR_COL = 27;
export const BASEMENT_DOOR_ROW = 16;
export const EXIT_DOOR_COL = 16;
export const EXIT_DOOR_ROW = 16;
export const EXIT_WORLD_X = (EXIT_DOOR_COL + 0.5) * CELL_SIZE; // 49.5m
export const EXIT_WORLD_Z = (EXIT_DOOR_ROW + 0.5) * CELL_SIZE; // 49.5m

export const UPPER_OCCLUDE_Z = STAIR_START_Z - 0.5; // 50.5m
export const BASEMENT_OCCLUDE_Z = STAIR_END_Z + 0.5; // 60.5m

export const RAW_MAP: string[] = [
  '##################################', // R00 (34 cols: 0..33)
  '#.....#......#......#......#.....#', // R01: Iso(1..5), Guard(7..12), Archive(14..19), Switchgear(21..26), Lab(28..32)
  '#.S.B.#..B...#......#......#..B..#', // R02: Player Bed & Spawn in Iso #407
  '#.B...#.............#......#..B..#', // R03: Col 13 = Crouch Vent (Guard <-> Archive)
  '#.....#......#......#......#.....#', // R04
  '#.....#......#......#......#.....#', // R05
  '###P#####P######P######P######P###', // R06: Doors (3,6), (9,6), (16,6), (23,6), (30,6)
  '#................................#', // R07: North Main Corridor
  '#.........................D......#', // R08: Doctor spawn East Corridor (col 26, row 8)
  '###P######P##..###P#####P#..######', // R09: Doors (3,9) Morgue, (10,9) Treatment, (18,9) Surgery, (24,9) Util
  '#......#....#..#.....#...#..#....#', // R10: Morgue(1..6), Treatment(8..11), Spine(13..14), Surgery(16..20), Util(22..24), EastHall(26..27), Padded(29..32)
  '#......#....#..#.........#.......#', // R11: Vent col 21 (Surgery<->Util); Chained Gate col 28 (EastHall<->Padded)
  '#......#....#..#.....#...#..#....#', // R12
  '#####P#######..###P#######..######', // R13: Doors (5,13) Morgue->Reception, (18,13) Surgery->Hall
  '#..........#..........#......#    ', // R14: Reception(1..10), SouthHall(12..21), BasementLobby(23..28)
  '#..........P..........P......#    ', // R15: Doors (11,15) Reception<->Hall, (22,15) Hall<->Lobby
  '################.##########P##    ', // R16: Main Exit (16,16), Basement Lock Door (27,16)
  '                          #..#    ', // R17: Stairwell Ramp (0m -> -1.13m), cols 27..28
  '                          #..#    ', // R18: Stairwell Ramp (-1.13m -> -2.27m)
  '             ##############..#    ', // R19: Stairwell Ramp (-2.27m -> -3.4m) + Basement North Wall (13..26)
  '             #......#........#    ', // R20: Basement Boiler Room(14..19), Generator & Safe(21..28)
  '             #......#........#    ', // R21
  '             #...............#    ', // R22: Chained Iron Gate col 20 (Gen <-> Boiler Room)
  '             #......#........#    ', // R23
  '             #......#........#    ', // R24
  '             #......#........#    ', // R25
  '             #################    ', // R26: Basement South Wall
  '                                  ', // R27: Exterior Buffer
];

export const MAP_ROWS = RAW_MAP.length; // 28 (< 64)
export const MAP_COLS = RAW_MAP[0].length; // 34 (< 64)
export const WORLD_WIDTH = MAP_COLS * CELL_SIZE; // 102m
export const WORLD_DEPTH = MAP_ROWS * CELL_SIZE; // 84m

export const MAP_DESTINATIONS: MapDestination[] = [
  {
    id: 'iso',
    name: 'Изолятор №407',
    subtitle: 'Стартовая палата · Койка пробуждения и Топор',
    floor: 'upper',
    x: 10.5,
    z: 10.5,
  },
  {
    id: 'guard',
    name: 'Пост охраны',
    subtitle: 'Карта корпуса · АКБ генератора · Лаз в Архив',
    floor: 'upper',
    x: 28.5,
    z: 10.5,
  },
  {
    id: 'archive',
    name: 'Архив',
    subtitle: 'Личные дела пациентов · Отвёртка / Кусачки',
    floor: 'upper',
    x: 49.5,
    z: 10.5,
  },
  {
    id: 'switchgear',
    name: 'Электрощитовая',
    subtitle: 'Квестовый щиток · Отвёртка + Кусачки',
    floor: 'upper',
    x: 70.5,
    z: 10.5,
  },
  {
    id: 'lab',
    name: 'Лаборатория',
    subtitle: 'Оптика МК-II · Зелья · Препараты «Глаз»',
    floor: 'upper',
    x: 91.5,
    z: 10.5,
  },
  {
    id: 'morgue',
    name: 'Морг и Секционная',
    subtitle: 'Лом · Витрина с Ключом от сейфа',
    floor: 'upper',
    x: 10.5,
    z: 34.5,
  },
  {
    id: 'treatment',
    name: 'Процедурная',
    subtitle: 'Электротерапия · Мед. припасы и батареи',
    floor: 'upper',
    x: 30.0,
    z: 34.5,
  },
  {
    id: 'surgery',
    name: 'Операционная',
    subtitle: 'Тяжёлый инструмент · Лаз в Хозблок',
    floor: 'upper',
    x: 55.5,
    z: 34.5,
  },
  {
    id: 'util',
    name: 'Хозблок и Склад',
    subtitle: 'Дизель · Заколоченный ящик · Инструменты',
    floor: 'upper',
    x: 70.5,
    z: 34.5,
  },
  {
    id: 'padded',
    name: 'Палата буйных',
    subtitle: 'Заперта цепями (нужен Болторез) · Тайник',
    floor: 'upper',
    x: 91.5,
    z: 34.5,
  },
  {
    id: 'reception',
    name: 'Регистратура',
    subtitle: 'Архивные стойки · Записи персонала и лут',
    floor: 'upper',
    x: 18.0,
    z: 45.0,
  },
  {
    id: 'exit',
    name: 'Южный холл (Выход)',
    subtitle: '380В · Доски · Мастер-ключ для побега',
    floor: 'upper',
    x: EXIT_WORLD_X,
    z: EXIT_WORLD_Z - 3.5,
  },
  {
    id: 'basement_entry',
    name: 'Предбанник и Лестница',
    subtitle: 'Запертая дверь в Подвал (Ключ с Доктора)',
    floor: 'upper',
    x: 82.5,
    z: 45.0,
  },
  {
    id: 'basement_gen',
    name: 'Подвал (-3.4м): Генератор и Сейф',
    subtitle: 'Кнопки А/Б и Сейф с Мастер-ключом',
    floor: 'basement',
    x: 72.0,
    z: 69.0,
  },
  {
    id: 'basement_boiler',
    name: 'Котельная (-3.4м)',
    subtitle: 'Решётка на цепях (Болторез) · Заколоченный ящик',
    floor: 'basement',
    x: 51.0,
    z: 69.0,
  },
];

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  exemptWhenHiding?: boolean;
  crouchPassable?: boolean;
  // Optional OBB support for rotated objects placed in the layout editor
  cx?: number;
  cz?: number;
  halfW?: number;
  halfD?: number;
  yaw?: number;
}

export function isVoidMapCell(col: number, row: number): boolean {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return true;
  return RAW_MAP[row][col] === ' ';
}

export function getFloorHeightAt(x: number, z: number): number {
  if (z <= STAIR_START_Z) return 0;
  if (z >= STAIR_END_Z) return BASEMENT_Y;
  if (x >= STAIR_MIN_X - 1.5 && x <= STAIR_MAX_X + 1.5) {
    const t = Math.max(0, Math.min(1, (z - STAIR_START_Z) / (STAIR_END_Z - STAIR_START_Z)));
    return BASEMENT_Y * t;
  }
  return 0;
}

export function getFloorLevelAt(z: number): FloorLevel {
  if (z < STAIR_START_Z) return 'upper';
  if (z < STAIR_END_Z) return 'stairs';
  return 'basement';
}
