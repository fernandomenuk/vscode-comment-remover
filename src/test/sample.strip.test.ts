import { stripClike, stripHash } from '../strip';
import { strict as assert } from 'assert';

const baseOpt = {
  removeLine: true,
  removeBlock: true,
  removeDocComments: false,
  preserveShebang: true,
  preserveFirstBlock: true,
  keepRegexes: [],
  langId: 'javascript'
};

it('does not remove // inside strings', () => {
  const src = `const url = "http://x"; // comment\n`;
  const { text, removedCount } = stripClike(src, baseOpt);
  assert.equal(text.includes(`"http://x"`), true);
  assert.equal(removedCount, 1);
});

it('keeps TODO by default', () => {
  const opt = { ...baseOpt, keepRegexes: [/\bTODO\b/i] };
  const src = `// TODO: fix\nconst x=1; // done\n`;
  const { text, removedCount } = stripClike(src, opt);
  assert.equal(text.includes('TODO'), true);
  assert.equal(removedCount, 1);
});

it('python shebang preserved', () => {
  const src = `#!/usr/bin/env python3\n# comment\nprint(1)\n`;
  const { text, removedCount } = stripHash(src, { ...baseOpt, langId:'python' });
  if (!text.startsWith('#!')) throw new Error('Shebang lost');
});
