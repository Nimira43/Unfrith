// Tile types for the overhead world. TILE size lives in core/display.js (16 px).

export const T = {
  ROAD: 0,
  PAVEMENT: 1,
  BUILDING: 2, // solid
  CITY_WALL: 3, // solid
  BARRICADE: 4, // solid, never moves
  GATE: 5, // shifting wall: solid only while closed
  DOORWAY: 6, // passable; a hiding place
  EXIT: 7, // passable; leaving the level
  PROP: 8, // solid furniture and fittings (drawn from a prop list)
  FOREST: 9, // passable, slow; gives cover (harder to see you)
  TREE: 10, // solid trunk; blocks sight
  WATER: 11, // solid (the river)
  FORD: 12, // passable, slow: shallow water
  HEDGE: 13, // solid; blocks sight
  BRIDGE: 14, // passable road over water
  DOOR: 15, // a door: guards pass freely; the player may need clearance; blocks sight while closed
  SEA: 16, // open water: a wall on foot, the only way by boat; never blocks sight
}

export const SOLID = new Set([
  T.BUILDING,
  T.CITY_WALL,
  T.BARRICADE,
  T.PROP,
  T.TREE,
  T.WATER,
  T.HEDGE,
])
export const HIDING = new Set([T.DOORWAY])
