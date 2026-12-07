'use strict';
/* 평행우주 계산용 Web Worker — 게임 코어와 봇을 불러와 봇들을 차례로 돌리고 몇 판씩 묶어 돌려보낸다 */
importScripts('../core/dmath.js', '../core/data.js', '../core/world.js', '../core/company.js', '../core/rivals.js', '../core/people.js',
  '../core/events.js', '../core/events2.js', '../core/meeting.js', '../core/cards.js', '../core/nemesis.js', '../core/game.js', 'bot.js');
const K = {newGame, act, scoreNow, EV, PROJECTS, projCost, budgetMax, canRaise, ipoChecks, OFFICES, EXECS, rivalBuyable, rivalValue, MAX_MONTHS};
onmessage = e => {
  const {params, from, to, tag} = e.data;
  let batch = [], t = Date.now();
  for (let i = from; i < to; i++){
    batch.push(FounderBot.run(K, params, i));
    if (batch.length >= 40 || Date.now() - t > 300){ postMessage({tag, bots:batch}); batch = []; t = Date.now(); }
  }
  postMessage({tag, bots:batch, end:true});
};
