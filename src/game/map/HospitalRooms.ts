import type { LevelWallSegmentSummary, RoomGroupId, SceneArchMaterial } from '../../types/editor';
import {
  BASEMENT_COL_START,
  BASEMENT_DOOR_COL,
  BASEMENT_DOOR_ROW,
  BASEMENT_START_ROW,
  BASEMENT_Y,
  CELL_SIZE,
  MAP_COLS,
  MAP_ROWS,
  STAIR_COL_END,
  STAIR_COL_START,
  STAIR_START_ROW,
  WALL_HEIGHT,
} from './MapConstants';

export interface CeilingLampSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  color: number;
  flickerSpeed: number;
  isBasement: boolean;
}

export interface DoorCellInfo {
  id: string;
  col: number;
  row: number;
  x: number;
  z: number;
  label: string;
  isBasementEntry: boolean;
}

export interface DynamicDoorCollider {
  id: string;
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  yaw: number;
  isOpen: boolean;
}

export interface WallSignSpec {
  id: string;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  bgColor: string;
  textColor: string;
}

export const INTERACTABLE_TYPE_SET = new Set<string>([
  'crowbar',
  'master_key',
  'basement_key',
  'safe_key',
  'diesel',
  'gen_battery',
  'weapon',
  'wire_cutters',
  'bolt_cutters',
  'hammer',
  'screwdriver',
  'morgue_glass',
  'basement_door',
  'generator_power',
  'generator_lights',
  'safe_box',
  'electrical_panel',
  'chained_barrier',
  'nailed_crate',
  'vent_grate',
  'cabinet',
  'upgrade',
  'eye',
  'blue_potion',
  'black_potion',
  'battery',
  'locker',
  'door',
  'note',
  'hospital_map',
  'creaking_floor',
  'decor',
  'exit',
]);

export function getDoorLabel(col: number, row: number): string {
  if (row === 6 && col === 3) return 'Дверь: Изолятор №407';
  if (row === 6 && col === 9) return 'Дверь: Пост охраны';
  if (row === 6 && col === 16) return 'Дверь: Архив';
  if (row === 6 && col === 23) return 'Дверь: Электрощитовая';
  if (row === 6 && col === 30) return 'Дверь: Лаборатория';
  if (row === 9 && col === 3) return 'Дверь: Морг и Секционная';
  if (row === 9 && col === 10) return 'Дверь: Процедурная';
  if (row === 9 && col === 18) return 'Дверь: Операционная';
  if (row === 9 && col === 24) return 'Дверь: Хозблок и Склад';
  if (row === 13 && col === 5) return 'Дверь: Морг → Регистратура';
  if (row === 13 && col === 18) return 'Дверь: Операционная → Холл';
  if (row === 15 && col === 11) return 'Дверь: Регистратура → Холл';
  if (row === 15 && col === 22) return 'Дверь: Холл → Предбанник подвала';
  if (row === BASEMENT_DOOR_ROW && col === BASEMENT_DOOR_COL) return 'Дверь в Подвал (Ключ!)';
  return 'Больничная дверь';
}

export function getZoneNameAt(x: number, z: number): string {
  const col = Math.floor(x / CELL_SIZE);
  const row = Math.floor(z / CELL_SIZE);

  if (row >= BASEMENT_START_ROW) {
    return col < 20 ? 'Котельная (-3.4м · Цепной затвор)' : 'Подвал (-3.4м · Генератор и Сейф)';
  }
  if (row >= STAIR_START_ROW && col >= STAIR_COL_START - 1) return 'Лестница в подвал';
  if (row <= 5) {
    if (col <= 6) return 'Изолятор №407';
    if (col <= 13) return 'Пост охраны';
    if (col <= 20) return 'Архив';
    if (col <= 27) return 'Электрощитовая';
    return 'Лаборатория';
  }
  if (row >= 6 && row <= 8) return 'Северный коридор';
  if (row >= 9 && row <= 12) {
    if (col <= 7) return 'Морг и Секционная';
    if (col <= 12) return 'Процедурная';
    if (col <= 15) return 'Центральный коридор';
    if (col <= 21) return 'Операционная';
    if (col <= 25) return 'Хозблок и Склад';
    if (col <= 28) return 'Восточный коридор';
    return 'Палата буйных';
  }
  if (col <= 11) return 'Регистратура';
  if (col <= 22) return 'Южный холл · Главная дверь';
  return 'Предбанник подвала';
}

export function populatePatrolLampsAndSigns(
  patrolPoints: { x: number; z: number }[],
  ceilingLamps: CeilingLampSpot[],
  wallSigns: WallSignSpec[],
): void {
  const c = CELL_SIZE;
  patrolPoints.push(
    { x: 26.5 * c, z: 7.5 * c },
    { x: 18.5 * c, z: 7.5 * c },
    { x: 10.5 * c, z: 7.5 * c },
    { x: 3.5 * c, z: 7.5 * c },
    { x: 13.5 * c, z: 11.5 * c },
    { x: 16.5 * c, z: 14.8 * c },
    { x: 6.5 * c, z: 14.8 * c },
    { x: 26.5 * c, z: 11.5 * c },
    { x: 25.5 * c, z: 15.0 * c },
    { x: 30.5 * c, z: 3.5 * c },
    { x: 17.0 * c, z: 3.5 * c },
    { x: 9.5 * c, z: 3.5 * c },
    { x: 4.5 * c, z: 11.0 * c },
    { x: 18.5 * c, z: 11.0 * c },
  );

  ceilingLamps.push(
    { id: 'lamp_iso', x: 3.5 * c, y: 3.2, z: 3.0 * c, color: 0x9bb8ad, flickerSpeed: 6.4, isBasement: false },
    { id: 'lamp_guard', x: 9.5 * c, y: 3.2, z: 3.0 * c, color: 0xd9a75f, flickerSpeed: 8.8, isBasement: false },
    { id: 'lamp_archive', x: 16.5 * c, y: 3.2, z: 3.0 * c, color: 0xc2b280, flickerSpeed: 7.1, isBasement: false },
    { id: 'lamp_switchgear', x: 23.5 * c, y: 3.2, z: 3.0 * c, color: 0x93c5fd, flickerSpeed: 10.2, isBasement: false },
    { id: 'lamp_lab', x: 30.0 * c, y: 3.2, z: 3.0 * c, color: 0xa7d6d1, flickerSpeed: 12.2, isBasement: false },
    { id: 'lamp_corr_w', x: 4.5 * c, y: 3.2, z: 7.5 * c, color: 0xb91c1c, flickerSpeed: 10.5, isBasement: false },
    { id: 'lamp_corr_c1', x: 13.5 * c, y: 3.2, z: 7.5 * c, color: 0x9eb8ae, flickerSpeed: 13.4, isBasement: false },
    { id: 'lamp_corr_c2', x: 21.5 * c, y: 3.2, z: 7.5 * c, color: 0x9eb8ae, flickerSpeed: 8.9, isBasement: false },
    { id: 'lamp_corr_e', x: 29.5 * c, y: 3.2, z: 7.5 * c, color: 0x9eb8ae, flickerSpeed: 7.3, isBasement: false },
    { id: 'lamp_morgue', x: 3.5 * c, y: 3.2, z: 11.0 * c, color: 0x89b3b8, flickerSpeed: 9.1, isBasement: false },
    { id: 'lamp_treatment', x: 9.8 * c, y: 3.2, z: 11.0 * c, color: 0x99d1c6, flickerSpeed: 11.4, isBasement: false },
    { id: 'lamp_surgery', x: 18.0 * c, y: 3.2, z: 11.0 * c, color: 0xa5f3fc, flickerSpeed: 13.2, isBasement: false },
    { id: 'lamp_util', x: 23.2 * c, y: 3.2, z: 11.0 * c, color: 0xd49a4c, flickerSpeed: 6.2, isBasement: false },
    { id: 'lamp_east_hall', x: 26.8 * c, y: 3.2, z: 11.5 * c, color: 0xd49a4c, flickerSpeed: 8.1, isBasement: false },
    { id: 'lamp_padded', x: 30.5 * c, y: 3.2, z: 11.0 * c, color: 0xfca5a5, flickerSpeed: 5.1, isBasement: false },
    { id: 'lamp_reception', x: 6.0 * c, y: 3.2, z: 14.8 * c, color: 0xd4b483, flickerSpeed: 7.5, isBasement: false },
    { id: 'lamp_hall', x: 16.5 * c, y: 3.2, z: 14.8 * c, color: 0xc93a3a, flickerSpeed: 5.4, isBasement: false },
    { id: 'lamp_stairs_top', x: 25.8 * c, y: 3.1, z: 14.8 * c, color: 0xd49a4c, flickerSpeed: 11.0, isBasement: false },
    { id: 'lamp_basement_1', x: 25.0 * c, y: BASEMENT_Y + 3.1, z: 21.8 * c, color: 0x4ade80, flickerSpeed: 4.8, isBasement: true },
    { id: 'lamp_basement_2', x: 23.0 * c, y: BASEMENT_Y + 3.1, z: 24.0 * c, color: 0xd97706, flickerSpeed: 7.6, isBasement: true },
    { id: 'lamp_boiler', x: 16.5 * c, y: BASEMENT_Y + 3.1, z: 22.5 * c, color: 0xfb923c, flickerSpeed: 6.3, isBasement: true },
  );

  wallSigns.push(
    { id: 'sign_iso_exit', text: 'ВЫХОД В КОРИДОР', subtext: 'Осмотрите палату · Нажмите [E]', x: 3.5 * c, y: 2.74, z: 5.95 * c, rotY: Math.PI, bgColor: '#11211b', textColor: '#d1fae5' },
    { id: 'sign_guard', text: 'ПОСТ ОХРАНЫ', subtext: 'Карта корпуса · Лаз в Архив (в приседе)', x: 9.5 * c, y: 2.74, z: 6.05 * c, rotY: 0, bgColor: '#13261f', textColor: '#fde68a' },
    { id: 'sign_archive', text: 'АРХИВ', subtext: 'Досье пациентов · Полезный инструмент', x: 16.5 * c, y: 2.74, z: 6.05 * c, rotY: 0, bgColor: '#251e12', textColor: '#fef08a' },
    { id: 'sign_switchgear', text: 'ЭЛЕКТРОЩИТОВАЯ', subtext: 'Отвёртка + Кусачки для обхода реле', x: 23.5 * c, y: 2.74, z: 6.05 * c, rotY: 0, bgColor: '#172554', textColor: '#bfdbfe' },
    { id: 'sign_lab', text: 'ЛАБОРАТОРИЯ ↑', subtext: 'Оптика МК-II · Препараты «Глаз»', x: 30.5 * c, y: 2.74, z: 6.05 * c, rotY: 0, bgColor: '#0e2433', textColor: '#bae6fd' },
    { id: 'sign_morgue', text: 'МОРГ И СЕКЦИОННАЯ ↓', subtext: 'Лом · Витрина с Ключом от сейфа', x: 3.5 * c, y: 2.74, z: 8.95 * c, rotY: Math.PI, bgColor: '#2c1113', textColor: '#fecaca' },
    { id: 'sign_treatment', text: 'ПРОЦЕДУРНАЯ ↓', subtext: 'Электротерапия · Мед. припасы', x: 10.5 * c, y: 2.74, z: 8.95 * c, rotY: Math.PI, bgColor: '#112a27', textColor: '#99f6e4' },
    { id: 'sign_surgery', text: 'ОПЕРАЦИОННАЯ ↓', subtext: 'Лаз в Хозблок · Хирургический блок', x: 18.5 * c, y: 2.74, z: 8.95 * c, rotY: Math.PI, bgColor: '#0f2836', textColor: '#bae6fd' },
    { id: 'sign_utility', text: 'ХОЗБЛОК И СКЛАД ↓', subtext: 'Дизель · Ящики и инструменты', x: 24.5 * c, y: 2.74, z: 8.95 * c, rotY: Math.PI, bgColor: '#2b200a', textColor: '#fde68a' },
    { id: 'sign_padded', text: 'ПАЛАТА БУЙНЫХ ➔', subtext: 'Цепной затвор (нужен Болторез)', x: 27.9 * c, y: 2.55, z: 11.5 * c, rotY: -Math.PI / 2, bgColor: '#450a0a', textColor: '#fca5a5' },
    { id: 'sign_basement_entry', text: '⬇ СПУСК В ПОДВАЛ (-3.4м) ⬇', subtext: 'Требуется Ключ от подвала (с Врача)', x: 27.5 * c, y: 2.74, z: 15.95 * c, rotY: Math.PI, bgColor: '#123826', textColor: '#bbf7d0' },
    { id: 'sign_generator', text: 'ГЕНЕРАТОР · КНОПКИ А / Б', subtext: 'А: 380В Двери · Б: Блэкаут', x: 24.5 * c, y: BASEMENT_Y + 2.45, z: 24.8 * c, rotY: Math.PI, bgColor: '#2c1f09', textColor: '#fef08a' },
    { id: 'sign_boiler', text: '⬅ КОТЕЛЬНАЯ (-3.4м)', subtext: 'Решётка на цепях · Заколоченный ящик', x: 20.5 * c, y: BASEMENT_Y + 2.4, z: 22.5 * c, rotY: Math.PI / 2, bgColor: '#3a1a09', textColor: '#fdba74' },
    { id: 'sign_main_exit', text: 'ГЛАВНАЯ ДВЕРЬ · ВЫХОД', subtext: 'Обесточить в Подвале и Щитовой · Доски · Мастер-ключ', x: 16.5 * c, y: 2.95, z: 15.92 * c, rotY: Math.PI, bgColor: '#450a0a', textColor: '#fecaca' },
  );
}

const WALL_SLAB_THICK = 0.24;

export function getRoomGroupForCell(col: number, r: number): RoomGroupId {
  if (r >= BASEMENT_START_ROW) {
    return col < 20 ? 'boiler' : 'basement';
  }
  if (r >= STAIR_START_ROW && col >= STAIR_COL_START - 1) return 'stairs';
  if (r <= 5) {
    if (col <= 6) return 'iso';
    if (col <= 13) return 'guard';
    if (col <= 20) return 'archive';
    if (col <= 27) return 'switchgear';
    return 'lab';
  }
  if (r >= 6 && r <= 8) return 'corridor';
  if (r >= 9 && r <= 12) {
    if (col <= 7) return 'morgue';
    if (col <= 12) return 'treatment';
    if (col <= 15) return 'corridor';
    if (col <= 21) return 'surgery';
    if (col <= 25) return 'util';
    if (col <= 28) return 'corridor';
    return 'padded';
  }
  if (col <= 11) return 'reception';
  if (col <= 22) return 'hall';
  return 'stairs';
}

export function getRoomGroupForWorldPos(
  x: number,
  y: number,
  z: number,
  material?: SceneArchMaterial,
): RoomGroupId {
  const col = Math.max(0, Math.min(MAP_COLS - 1, Math.floor(x / CELL_SIZE)));
  if (y < -1.2 || material === 'basement_wall' || material === 'basement_floor') {
    return col < 20 ? 'boiler' : 'basement';
  }
  const r = Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(z / CELL_SIZE)));
  return getRoomGroupForCell(col, r);
}

export function getWallVerticalBoundsForCell(
  r: number,
  col: number,
): { bottomY: number; topY: number; isBasementMat: boolean; tier: 'upper' | 'basement' | 'shared' } {
  const isStairShaftWall =
    r >= STAIR_START_ROW - 1 &&
    r <= STAIR_START_ROW + 2 &&
    col >= STAIR_COL_START - 1 &&
    col <= STAIR_COL_END;
  if (isStairShaftWall) {
    return { bottomY: BASEMENT_Y, topY: WALL_HEIGHT, isBasementMat: true, tier: 'shared' };
  }

  const isBasementRetainingNorth =
    r === BASEMENT_START_ROW - 1 && col >= BASEMENT_COL_START && col < STAIR_COL_START;
  if (r >= BASEMENT_START_ROW || isBasementRetainingNorth) {
    return {
      bottomY: BASEMENT_Y,
      topY: BASEMENT_Y + WALL_HEIGHT + WALL_SLAB_THICK,
      isBasementMat: true,
      tier: 'basement',
    };
  }

  return { bottomY: 0, topY: WALL_HEIGHT + WALL_SLAB_THICK, isBasementMat: false, tier: 'upper' };
}

export function buildLevelWallSegments(grid: number[][]): LevelWallSegmentSummary[] {
  const segments: LevelWallSegmentSummary[] = [];
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  const hasOpen8 = (r: number, col: number): boolean => {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        if (grid[nr][nc] !== 1) return true;
      }
    }
    return false;
  };

  for (let r = 0; r < rows; r++) {
    let col = 0;
    while (col < cols) {
      if (grid[r][col] !== 1 || !hasOpen8(r, col)) {
        col++;
        continue;
      }
      const startBounds = getWallVerticalBoundsForCell(r, col);
      const baseRoom = getRoomGroupForCell(col, r);
      const room: RoomGroupId = startBounds.isBasementMat
        ? baseRoom === 'boiler'
          ? 'boiler'
          : 'basement'
        : baseRoom;
      const tier = startBounds.tier;

      let endCol = col;
      while (endCol + 1 < cols && grid[r][endCol + 1] === 1 && hasOpen8(r, endCol + 1)) {
        const nb = getWallVerticalBoundsForCell(r, endCol + 1);
        const nBaseRoom = getRoomGroupForCell(endCol + 1, r);
        const nRoom: RoomGroupId = nb.isBasementMat
          ? nBaseRoom === 'boiler'
            ? 'boiler'
            : 'basement'
          : nBaseRoom;
        if (nRoom !== room || nb.tier !== tier) break;
        endCol++;
      }

      const cellsCount = endCol - col + 1;
      const sizeX = cellsCount * CELL_SIZE;
      const sizeY = Math.max(0.4, startBounds.topY - startBounds.bottomY);
      const sizeZ = CELL_SIZE;
      const cx = ((col + endCol + 1) * 0.5) * CELL_SIZE;
      const cy = startBounds.bottomY + sizeY * 0.5;
      const cz = (r + 0.5) * CELL_SIZE;

      const tierPrefix = tier === 'basement' ? 'Подвал' : tier === 'shared' ? 'Шахта' : 'Этаж';
      const colText = col === endCol ? `К${col + 1}` : `К${col + 1}–${endCol + 1}`;
      segments.push({
        id: `lvlwall_${room}_${tier}_r${r}_c${col}_${endCol}`,
        room,
        tier,
        label: `${tierPrefix} · Ряд ${r + 1}, ${colText} (${sizeX.toFixed(1)}м)`,
        x: cx,
        y: cy,
        z: cz,
        sizeX,
        sizeY,
        sizeZ,
        row: r,
        colStart: col,
        colEnd: endCol,
        cellsCount,
      });

      col = endCol + 1;
    }
  }

  return segments;
}
