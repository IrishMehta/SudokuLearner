const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {checkProof} = require('../benchmarks/audit-hints.cjs');

const bundle = fs.readFileSync(path.join(__dirname, '../assets/index-BDg-rzyS.js'), 'utf8');
const source = bundle.slice(bundle.indexOf('function In('), bundle.indexOf('const Oo='));
const engine = new Function(source + '\nreturn { hint:qf, candidates:Oa, peers:Ul, solution:vd, advanced:SudoHintAdvanced };')();
const parse = text => text.match(/.{9}/g).map(row => [...row].map(value => Number(value) || null));

const cases = [
  ['Alternating Inference Chain', '050008007408507206090060853860900002124873965079600081900300008080109004002780009'],
  ['ALS-XZ', '000020980409008060850009003000800000008207090070051008080002000000674829294385010'],
  ['Single-Digit Templates', '100007090030020008009600500005300900010080002600004000300000010040000007007000300'],
  ['Forcing Singles', '400300000000000010050000609000000200020000064071002803000920000000048100008001932'],
  ['Nested Forcing', '100007090030020008009600500005300900010080002600004000300000010040000007007000300'],
  ['Nested Forcing', '800000000003600000070090200050007000000045700000100030001000068008500010090000400'],
  ['Deep Nested Forcing', '.......12........3..23..4....18....5.6..7.8.......9.....85.....9...4.5..47...6...']
];

for (const [technique, puzzle] of cases) {
  test(technique + ' helps complete the puzzle starting ' + puzzle.slice(0, 9), () => {
    const grid = parse(puzzle), marks = engine.candidates(grid), solution = engine.solution(grid);
    const techniques = new Set();
    for (let n = 0; n < 730 && grid.flat().includes(null); n++) {
      const hint = engine.hint(grid, marks);
      if (hint.unsupported) break;
      techniques.add(hint.technique);
      if (hint.technique === 'Nested Forcing') {
        assert.match(hint.explanation, /\n\nCase 1\..+\n\nCase 2\..+\n\nBoth cases fail/);
        assert.equal(hint.value, undefined);
      }
      if (hint.technique === 'Deep Nested Forcing') {
        assert.ok(checkProof(hint, grid, marks) >= 2);
        const partial = {...hint, proof:{...hint.proof, cases:hint.proof.cases.slice(1)}};
        assert.throws(() => checkProof(partial, grid, marks), /non-exhaustive split/);
      }
      if (hint.value !== undefined) {
        const [row, col] = hint.targetCells[0];
        assert.equal(grid[row][col], null);
        assert.equal(hint.value, solution[row][col]);
        grid[row][col] = hint.value;
        marks[row][col].clear();
        for (const [r, c] of engine.peers(row, col)) marks[r][c].delete(hint.value);
      } else {
        assert.ok(hint.eliminationCells.length > 0);
        for (const {row, col, digit} of hint.eliminationCells) {
          assert.notEqual(digit, solution[row][col], hint.explanation);
          assert.ok(marks[row][col].delete(digit), hint.description);
        }
      }
    }
    assert.ok(techniques.has(technique));
    assert.deepEqual(grid, solution);
  });
}

test('advanced hints preserve both outcomes of an ambiguous rectangle', () => {
  const grid = parse('497316528286594317153287649364879251829135764571462893715923486932648175648751932');
  // Exchange the 2 and 8 in rows 2 and 5, columns 1 and 2.
  for (const row of [1, 4]) for (const col of [0, 1]) grid[row][col] = null;
  const marks = engine.candidates(grid);
  assert.equal(engine.advanced(grid, marks), null);
});
