import {
    ArrowUp,
    ArrowLeft,
    ArrowRight,
    ArrowUpLeft,
    ArrowUpRight,
    Undo2,
    Redo2,
    Check,
    Merge,
    ParkingCircle,
    Flag,
    RotateCcw,
    ChevronLeft,
    ChevronRight,
    MoreHorizontal,
    LucideIcon
  } from 'lucide-react';
  import type { Maneuver } from './types';
  
  type ManeuverMap = {
    [key: string]: LucideIcon;
  };
  
  const maneuverMap: ManeuverMap = {
    turn: ArrowUp,
    'new name': ArrowUp,
    depart: Flag,
    arrive: Check,
    merge: Merge,
    ramp: ArrowUpRight,
    'on ramp': ArrowUpRight,
    'off ramp': ArrowUpLeft,
    fork: Merge,
    'end of road': ArrowUp,
    use: ArrowUp,
    notification: MoreHorizontal,
    'rotary': RotateCcw,
    'roundabout': RotateCcw,
    'roundabout turn': RotateCcw,
    'exit rotary': Redo2,
    'exit roundabout': Redo2,
    'continue': ArrowUp,
    'pass-by': ArrowUp,
  };
  
  const modifierMap: ManeuverMap = {
    'uturn': Undo2,
    'sharp right': Redo2,
    'right': ArrowRight,
    'slight right': ArrowUpRight,
    'straight': ArrowUp,
    'slight left': ArrowUpLeft,
    'left': ArrowLeft,
    'sharp left': Undo2,
  };
  
  export function getManeuverIcon(maneuver: Maneuver): LucideIcon {
    const { type, modifier } = maneuver;
  
    if (modifier && modifier in modifierMap) {
      return modifierMap[modifier];
    }
  
    const mainType = type.split(' ')[0]; // e.g., 'turn' from 'turn lane'
    if (mainType in maneuverMap) {
      return maneuverMap[mainType];
    }

    if (type in maneuverMap) {
        return maneuverMap[type];
    }
  
    return MoreHorizontal; // Default icon
  }
  