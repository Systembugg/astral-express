const MAP = [['front', 'loco'], ['front', 'parlor'], ['front', 'dining'], ['mid', 'cabins'], ['mid', 'suite'], ['mid', 'observatory'], ['mid', 'cinema'], ['onsen', 'onsen'], ['library', 'library'], ['club', 'club'], ['garage', 'garage']];
export const roomDef = async i => (await import(`./${MAP[i][0]}.js`))[MAP[i][1]];
