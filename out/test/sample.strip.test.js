"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const strip_1 = require("../strip");
const assert_1 = require("assert");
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
    const { text, removedCount } = (0, strip_1.stripClike)(src, baseOpt);
    assert_1.strict.equal(text.includes(`"http://x"`), true);
    assert_1.strict.equal(removedCount, 1);
});
it('keeps TODO by default', () => {
    const opt = { ...baseOpt, keepRegexes: [/\bTODO\b/i] };
    const src = `// TODO: fix\nconst x=1; // done\n`;
    const { text, removedCount } = (0, strip_1.stripClike)(src, opt);
    assert_1.strict.equal(text.includes('TODO'), true);
    assert_1.strict.equal(removedCount, 1);
});
it('python shebang preserved', () => {
    const src = `#!/usr/bin/env python3\n# comment\nprint(1)\n`;
    const { text, removedCount } = (0, strip_1.stripHash)(src, { ...baseOpt, langId: 'python' });
    if (!text.startsWith('#!'))
        throw new Error('Shebang lost');
});
//# sourceMappingURL=sample.strip.test.js.map