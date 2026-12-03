import React from 'react';
import {
  Archive,
  BedDouble,
  Box,
  Crosshair,
  DoorOpen,
  Flower2,
  KeyRound,
  LampDesk,
  Package,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { DecorCategory, ObjectTemplateSpec } from '../../types/editor';

export interface TreeBranch {
  id: string;
  label: string;
  accent: string;
  icon: React.ReactNode;
  items: ObjectTemplateSpec[];
  subBranches?: {
    id: string;
    label: string;
    decorCategory: DecorCategory;
    accent: string;
    icon: React.ReactNode;
    items: ObjectTemplateSpec[];
  }[];
}

export function getTemplateIcon(tpl: ObjectTemplateSpec): React.ReactNode {
  if (tpl.type === 'bed') return <BedDouble className="h-3.5 w-3.5 text-amber-300 shrink-0" />;
  if (tpl.type === 'cabinet') return <Archive className="h-3.5 w-3.5 text-cyan-300 shrink-0" />;
  if (tpl.type === 'decor') {
    if (tpl.decorCategory === 'flora') {
      return <Flower2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />;
    }
    if (tpl.decorCategory === 'medtech') {
      return <Stethoscope className="h-3.5 w-3.5 text-sky-300 shrink-0" />;
    }
    return <LampDesk className="h-3.5 w-3.5 text-amber-200 shrink-0" />;
  }
  if (tpl.type === 'door') return <DoorOpen className="h-3.5 w-3.5 text-orange-300 shrink-0" />;
  if (tpl.type === 'patrol_point') {
    return <Crosshair className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
  }
  if (
    tpl.type === 'basement_key' ||
    tpl.type === 'safe_key' ||
    tpl.type === 'master_key'
  ) {
    return <KeyRound className="h-3.5 w-3.5 text-yellow-300 shrink-0" />;
  }
  if (tpl.category === 'loot') {
    return <Sparkles className="h-3.5 w-3.5 text-emerald-300 shrink-0" />;
  }
  return <Box className="h-3.5 w-3.5 text-zinc-300 shrink-0" />;
}

export function getTemplateSpecs(tpl: ObjectTemplateSpec): {
  collider: string;
  trigger: string;
  animation: string;
} {
  if (tpl.type === 'cabinet') {
    const style = tpl.defaultVariant?.cabinetStyle;
    const isWall = style === 'wall_med';
    const isAnim =
      style === 'drawer' || style === 'chest_drawer'
        ? 'Выдвижной ящик'
        : style === 'double_door'
          ? '2 распашные створки'
          : 'Распашная дверца';
    return {
      collider: isWall ? 'Откл. (настенный)' : 'Встроен (OBB)',
      trigger: '[E] Обыск + Лут',
      animation: isAnim,
    };
  }
  if (tpl.type === 'bed') {
    return {
      collider: 'Встроен (OBB)',
      trigger: 'Только физ. опора',
      animation: 'Статичный проп',
    };
  }
  if (tpl.type === 'decor') {
    const style = tpl.defaultVariant?.decorStyle;
    const anim =
      style === 'potted_ficus'
        ? 'Покачивание листвы'
        : style === 'ecg_monitor'
          ? 'Живой пульс ЭКГ'
          : style === 'desk_lamp'
            ? 'Мерцание плафона'
            : 'Статичный декор';
    return {
      collider: 'Встроен (OBB)',
      trigger: tpl.defaultVariant?.inspectText ? '[E] Осмотр' : 'Опц. (если есть текст)',
      animation: anim,
    };
  }
  if (tpl.type === 'door') {
    return {
      collider: 'Динамический OBB',
      trigger: '[E] Открыть / Засов',
      animation: 'Поворот на петлях',
    };
  }
  if (tpl.type === 'locker' || tpl.type === 'safe_box' || tpl.type === 'morgue_glass') {
    return {
      collider: 'Встроен (OBB)',
      trigger: '[E] Взаимодействие',
      animation: 'Дверца / Стекло',
    };
  }
  if (tpl.type === 'creaking_floor') {
    return {
      collider: 'Проходимый триггер',
      trigger: 'Аудио-шум для ИИ',
      animation: 'Нет',
    };
  }
  if (tpl.type === 'patrol_point') {
    return {
      collider: 'Нет',
      trigger: 'Маркер маршрута Врача',
      animation: 'Маркер ИИ',
    };
  }
  if (tpl.category === 'loot') {
    return {
      collider: 'Нет (проходимый)',
      trigger: '[E] Подобрать',
      animation: 'Плавное вращение',
    };
  }
  return {
    collider: 'Встроен (OBB)',
    trigger: 'Нет',
    animation: 'Статичный проп',
  };
}

export function buildGodotTreeBranches(filteredTemplates: ObjectTemplateSpec[]): TreeBranch[] {
  const byCat = (cat: ObjectTemplateSpec['category']) =>
    filteredTemplates.filter((t) => t.category === cat);
  const decorAll = byCat('decor');
  return [
    {
      id: 'furniture',
      label: 'Мебель и Койки',
      accent: 'text-amber-300',
      icon: <BedDouble className="h-3.5 w-3.5 text-amber-300" />,
      items: byCat('furniture'),
    },
    {
      id: 'cabinets',
      label: 'Шкафы и Контейнеры',
      accent: 'text-cyan-300',
      icon: <Archive className="h-3.5 w-3.5 text-cyan-300" />,
      items: byCat('cabinets'),
    },
    {
      id: 'decor',
      label: 'Декор и Наполнение',
      accent: 'text-emerald-300',
      icon: <Flower2 className="h-3.5 w-3.5 text-emerald-300" />,
      items: [],
      subBranches: [
        {
          id: 'decor_flora',
          label: 'Флора (горшки)',
          decorCategory: 'flora',
          accent: 'text-emerald-300',
          icon: <Flower2 className="h-3 w-3 text-emerald-300" />,
          items: decorAll.filter((t) => t.decorCategory === 'flora'),
        },
        {
          id: 'decor_medtech',
          label: 'Медтехника',
          decorCategory: 'medtech',
          accent: 'text-sky-300',
          icon: <Stethoscope className="h-3 w-3 text-sky-300" />,
          items: decorAll.filter((t) => t.decorCategory === 'medtech'),
        },
        {
          id: 'decor_everyday',
          label: 'Быт и Хлам',
          decorCategory: 'everyday',
          accent: 'text-amber-200',
          icon: <LampDesk className="h-3 w-3 text-amber-200" />,
          items: decorAll.filter((t) => t.decorCategory === 'everyday'),
        },
      ],
    },
    {
      id: 'doors',
      label: 'Двери и Проходы',
      accent: 'text-orange-300',
      icon: <DoorOpen className="h-3.5 w-3.5 text-orange-300" />,
      items: byCat('doors'),
    },
    {
      id: 'loot',
      label: 'Предметы и Записки',
      accent: 'text-lime-300',
      icon: <Package className="h-3.5 w-3.5 text-lime-300" />,
      items: byCat('loot'),
    },
    {
      id: 'ai',
      label: 'Навигация ИИ',
      accent: 'text-rose-300',
      icon: <Crosshair className="h-3.5 w-3.5 text-rose-300" />,
      items: byCat('ai'),
    },
  ];
}
