// 게임 코어(js/core/*.js)를 Node(또는 VS Code Electron)에서 불러오는 도우미.
// 브라우저와 똑같이 파일들을 한 스코프에 이어 붙여 실행합니다.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CORE_FILES = ['dmath.js', 'data.js', 'world.js', 'company.js', 'rivals.js', 'people.js', 'events.js', 'events2.js', 'meeting.js', 'cards.js', 'nemesis.js', 'game.js', 'fates.js'];
const CORE_DIR = path.join(__dirname, '..', 'js', 'core');

function coreSource(){
  return CORE_FILES.map(f => `// ---- ${f} ----\n` + fs.readFileSync(path.join(CORE_DIR, f), 'utf8').replace(/^'use strict';\s*/, '')).join('\n');
}
function loadCore(){
  const src = '"use strict";\n' + coreSource() + `
;globalThis.__core = {newGame, act, replay, replayStep, Company, scoreNow, dailySpec, IND, IND_KEYS, ROLES, ROLE_KEYS, PROJECTS, PROJ, CHANNELS, ROUNDS,
  OFFICES, EXECS, BACKGROUNDS, COFOUNDERS, DIFFS, LOANS, EV, EVENTS, canRaise, ipoChecks, budgetMax, projCost, rivalBuyable, rivalValue, GAME_VERSION, MAX_MONTHS, FATE_N, FATES, fateSpec, fateRow, fatePct, buildWorld, startMeeting, MTG, MTG_COUNTER, pushEvent, CARDS, CARD_KEYS, COMBOS, cardSlots, cardFx, offerCards, NEM_ARCH, nemComeback};`;
  const ctx = {console};
  vm.createContext(ctx);
  vm.runInContext(src, ctx, {filename:'core.js'});
  return ctx.__core;
}
module.exports = {loadCore, coreSource, CORE_FILES};
