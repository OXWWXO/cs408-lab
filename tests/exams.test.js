const test = require('node:test');
const assert = require('node:assert/strict');
const labs = require('../labs');
const { chapters } = require('../guide');
const runs = require('../exams/runs');
// 题源答案栏的 1–40 题，按试卷顺序保存，便于离线回归。2026-37 的两种口径见题内。
const keys = {
  "2017": "BCABBDBABBDCCADACBADDBDCBDBDBDBBADBADCAC",
  "2018": "BCAAACDBCDADCAABCBADBCCDBACDDADCBCDDDCBD",
  "2019": "BBCACADCBDBCADDDBCBCADBCCBCBCBACCABBBCDB",
  "2020": "CDACBBABCBABADDABACCBCBADDBDBDBCCBCDADCD",
  "2021": "DDBCBDACACBDDACADCCABABBCCDCBACCBABBDBDC",
  "2022": "BDBCDDBDDADABACACBDACCDACBCDADBABCBDBCDB",
  "2023": "DCABABBBCCDCAACBABCDDCDACDCDBCBDDCBCDABD",
  "2024": "DAABDADABCDBBCDDCBCBACAADAABACCCBCDBDDCD",
  "2025": "BDDBDCCCADADDDCBCBAABADCCBDCCACBBCCCBABA",
  "2026": "ADCBDDBDBAACABADACAADCCDDACCCBDDBDBBCACD"
};
const subjects = { ds: require('../exams/ds'), arch: require('../exams/arch'), os: require('../exams/os'), net: require('../exams/net') };
const prompts = { ds: require('../exams/prompts-ds'), arch: require('../exams/prompts-arch'), os: require('../exams/prompts-os'), net: require('../exams/prompts-net') };
const expected = { ds: 130, arch: 130, os: 120, net: 90 };

test('four subjects cover 470 unique questions and every year', () => {
  const ids = [];
  for (const [key, records] of Object.entries(subjects)) {
    assert.equal(Object.keys(records).length, expected[key], `${key} count`);
    for (const id of Object.keys(records)) {
      ids.push(id);
      const [year, number] = id.split('-').map(Number);
      assert.ok(keys[year] && number >= 1 && number <= 47, id);
      assert.equal(prompts[key][id]?.trim(), prompts[key][id], `${id} prompt exists`);
      assert.ok(prompts[key][id].length >= 18, `${id} prompt is specific`);
    }
    for (let year = 2017; year <= 2026; year++) assert.equal(Object.keys(records).filter(id => id.startsWith(`${year}-`)).length, expected[key] / 10, `${key} ${year}`);
  }
  assert.equal(new Set(ids).size, 470);
  assert.equal(ids.length, 470);
});
test('records have concrete steps, valid chapters and labs', () => {
  const labIds = new Set(labs.map(x => x.id));
  for (const [key, records] of Object.entries(subjects)) for (const [id, entry] of Object.entries(records)) {
    assert.match(id, /^20(?:17|18|19|20|21|22|23|24|25|26)-(?:[1-9]|[1-4][0-9])$/);
    assert.ok(Number.isInteger(entry[0]) && entry[0] >= 0 && chapters[entry[0]], `${id} chapter`);
    assert.equal(typeof entry[1], 'string', `${id} lab field`);
    if (entry[1]) assert.ok(labIds.has(entry[1]), `${id} links to existing lab`);
    assert.ok(entry[2]?.trim() && entry.length >= 6, `${id} title and steps`);
    assert.ok(entry.slice(3).every(x => typeof x === 'string' && x.trim()), `${id} nonempty steps`);
    assert.ok(!entry.slice(3).some(x => /待补|TODO|略去|同上/.test(x)), `${id} has no placeholder`);
    const n = Number(id.split('-')[1]);
    if (n <= 40) {
      const expectedAnswer = keys[id.split('-')[0]][n - 1];
      const actual = entry.at(-1).match(/(?:正确答案(?:是|为)?|答案(?:是|为)?|选项|选|本题选择)\s*[:：]?\s*([ABCD])\b/i)?.[1]?.toUpperCase();
      assert.equal(actual, expectedAnswer, `${id} answer`);
    }
  }
});
test('2019 mixed comprehensive question ownership is preserved', () => {
  assert.ok(subjects.os['2019-43'] && subjects.os['2019-44']);
  assert.ok(subjects.arch['2019-45'] && subjects.arch['2019-46']);
  assert.ok(subjects.arch['2017-43'] && subjects.arch['2017-44']);
  assert.ok(subjects.os['2017-45'] && subjects.os['2017-46']);
});

test('真题参数在对应实验中可完整执行', () => {
  const records = Object.assign({}, ...Object.values(subjects));
  for (const [id, values] of Object.entries(runs)) {
    const lab = labs.find(x => x.id === records[id][1]);
    assert.equal(values.length, lab.fields.length, id);
    const frames = lab.run(values.map(String));
    assert.ok(frames.length && frames.every(frame => frame.title && frame.note), id);
  }
});
test('2024-44 左移、访存、累加和加载后使用冒险', () => {
  const pipe = require('../pipeline');
  const input = runs['2024-44'];
  const result = pipe.schedule(...input);
  assert.equal(result.registers[4], 0x13e004);
  assert.equal(result.registers[5], -4900);
  assert.equal(result.registers[1], 14);
  assert.equal(result.stalls, 1);
  for (const n of [-1, 32]) assert.throws(() => pipe.schedule(`SLLI R4,R2,${n}`, ...input.slice(1)), /移位量/);
});


test('真题实验的关键数值与题解一致', () => {
  const all = Object.assign({}, ...Object.values(subjects));
  const run = (id) => labs.find((lab) => lab.id === all[id][1]).run(runs[id].map(String));
  const shannon2017 = run('2017-34').at(-1);
  assert.equal(shannon2017.feasible, true);
  assert.ok(Math.abs(shannon2017.limit - 3000 * Math.log2(1001)) < 0.01);
  assert.match(shannon2017.detail[1], /32 种状态/);
  const noiseless2022 = run('2022-34').at(-1);
  assert.equal(noiseless2022.limit, 800000);
  const channel2026 = run('2026-34').at(-1);
  assert.equal(channel2026.limit, 2000000);
  assert.deepEqual([run('2025-26').at(-1).faults, run('2025-26').at(-1).backs], [6, 0]);
  const bank = run('2022-26').at(-1);
  assert.equal(bank.total, 2);
  const inode2022 = run('2022-45').at(-1);
  assert.deepEqual([inode2022.depth, inode2022.reads, inode2022.digits], [2, 3, [0, 501]]);
  const inode2026 = run('2026-46').at(-1);
  assert.deepEqual([inode2026.k, inode2026.offset, inode2026.reads], [5, 980, 2]);
  assert.match(run('2025-14').at(-1).note, /OF = 1/);
  assert.match(run('2026-14').at(-1).title, /12\.100000381/);
  assert.match(run('2017-38').at(-1).note, /510/);
  assert.match(run('2026-39').at(-1).note, /123\.4\.5\.31/);
});
