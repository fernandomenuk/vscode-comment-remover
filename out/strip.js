"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildKeepRegexes = buildKeepRegexes;
exports.shouldKeep = shouldKeep;
exports.stripClike = stripClike;
exports.stripHash = stripHash;
exports.stripHtml = stripHtml;
const isShebang = (s) => s.startsWith('#!');
function buildKeepRegexes(langId, keepPatterns) {
    const merged = [...(keepPatterns.global ?? []), ...(keepPatterns[langId] ?? [])];
    return merged.map((raw) => {
        if (!raw)
            return /$^/; // never matches
        // Support /pattern/flags form
        const m = raw.match(/^\/(.+)\/([a-z]*)$/i);
        if (m) {
            const [, pat, flags] = m;
            return new RegExp(pat, flags || 'm');
        }
        // Support (?i) prefix → add 'i' flag
        let flags = 'm';
        let pat = raw;
        if (pat.startsWith('(?i)')) {
            pat = pat.slice(4);
            flags += 'i';
        }
        return new RegExp(pat, flags);
    });
}
function shouldKeep(commentBody, keep) {
    return keep.some(r => r.test(commentBody));
}
function stripClike(source, opt) {
    let out = '';
    let i = 0, removed = 0;
    let inStr = null;
    let escape = false;
    let inBlock = false;
    let inLine = false;
    let templateNest = 0;
    let firstBlockSeen = false;
    const n = source.length;
    // Preserve shebang if present on first line (rare in C-like, but harmless)
    let shebangPreserved = false;
    while (i < n) {
        const c = source[i];
        const nxt = i + 1 < n ? source[i + 1] : '';
        // Shebang check at start of file
        if (i === 0 && opt.preserveShebang) {
            const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
            if (isShebang(firstLine)) {
                out += firstLine;
                shebangPreserved = true;
                i = firstLine.length;
                continue;
            }
        }
        // Handle line comment
        if (!inStr && !inBlock && opt.removeLine && c === '/' && nxt === '/') {
            // consume till newline
            let j = i + 2;
            while (j < n && source[j] !== '\n')
                j++;
            const body = source.slice(i + 2, j);
            if (shouldKeep(body, opt.keepRegexes)) {
                out += source.slice(i, j);
            }
            else {
                removed++;
            }
            i = j;
            continue;
        }
        // Handle block comment
        if (!inStr && !inBlock && opt.removeBlock && c === '/' && nxt === '*') {
            // detect doc comment /** ... */
            const isDoc = (source[i + 2] === '*'); // /***
            let j = i + 2;
            while (j < n && !(source[j] === '*' && source[j + 1] === '/'))
                j++;
            j = Math.min(j + 2, n);
            const body = source.slice(i + 2, j - 2);
            const keep = shouldKeep(body, opt.keepRegexes)
                || (opt.preserveFirstBlock && !firstBlockSeen && isAtTop(i, out));
            const removeDoc = opt.removeDocComments || !isDoc;
            if (keep || !removeDoc) {
                out += source.slice(i, j);
            }
            else {
                removed++;
                // remove trailing newline when comment alone on line
                // drop surrounding whitespace elegantly
                if (out.endsWith('\n') && source[j] === '\n') {
                    // collapse double blank
                }
            }
            if (!firstBlockSeen)
                firstBlockSeen = true;
            i = j;
            continue;
        }
        // String handling
        if (!inBlock && !inLine) {
            if (!inStr && (c === '"' || c === '\'' || c === '`')) {
                inStr = c;
                out += c;
                i++;
                continue;
            }
            else if (inStr) {
                if (escape) {
                    out += c;
                    escape = false;
                    i++;
                    continue;
                }
                if (c === '\\') {
                    out += c;
                    escape = true;
                    i++;
                    continue;
                }
                if (inStr === '`' && c === '$' && nxt === '{') {
                    // template literal interpolation
                    templateNest++;
                    out += '${';
                    i += 2;
                    continue;
                }
                if (inStr === '`' && c === '}' && templateNest > 0) {
                    templateNest--;
                    out += c;
                    i++;
                    continue;
                }
                if (c === inStr && templateNest === 0) {
                    inStr = null;
                    out += c;
                    i++;
                    continue;
                }
                out += c;
                i++;
                continue;
            }
        }
        // default: copy char
        out += c;
        i++;
    }
    return { text: tidyBlankLines(out), removedCount: removed };
}
function isAtTop(index, outSoFar) {
    // consider "top" if we've only seen whitespace/newlines so far
    return outSoFar.trim().length === 0 && index < 1024; // cheap heuristic
}
function tidyBlankLines(s) {
    return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}
function stripHash(source, opt) {
    const lines = source.split(/\r?\n/);
    let removed = 0;
    // Shebang
    if (opt.preserveShebang && lines[0] && isShebang(lines[0])) {
        // keep line[0]
    }
    // triple docstrings (only if removeDocComments)
    let res = lines.join('\n');
    if (opt.removeDocComments && /('''|""")/.test(res)) {
        // remove top-level docstrings only (common, safe heuristic)
        res = res.replace(/(^|\n)[ \t]*("""|''')[\s\S]*?\2[ \t]*\n/g, (m) => {
            const body = m.replace(/(^|\n)[ \t]*("""|''')|("""|''')[ \t]*\n$/g, '');
            return shouldKeep(body, opt.keepRegexes) ? m : (() => { removed++; return '\n'; })();
        });
    }
    // line comments
    const newLines = res.split('\n').map((line, idx) => {
        // preserve shebang
        if (idx === 0 && opt.preserveShebang && isShebang(line))
            return line;
        const hashIdx = findUnquotedHash(line);
        if (hashIdx === -1)
            return line;
        const body = line.slice(hashIdx + 1);
        if (shouldKeep(body, opt.keepRegexes))
            return line;
        removed++;
        const left = line.slice(0, hashIdx).replace(/[ \t]+$/, '');
        return left;
    });
    const text = tidyBlankLines(newLines.join('\n'));
    return { text, removedCount: removed };
}
function findUnquotedHash(line) {
    let inS = null;
    let esc = false;
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inS) {
            if (esc) {
                esc = false;
                continue;
            }
            if (c === '\\') {
                esc = true;
                continue;
            }
            if (c === inS)
                inS = null;
            continue;
        }
        else {
            if (c === '\'' || c === '"') {
                inS = c;
                continue;
            }
            if (c === '#')
                return i;
        }
    }
    return -1;
}
function stripHtml(source, opt) {
    if (!opt.removeBlock)
        return { text: source, removedCount: 0 };
    let removed = 0;
    const text = source.replace(/<!--([\s\S]*?)-->/g, (m, body) => {
        if (shouldKeep(String(body), opt.keepRegexes))
            return m;
        removed++;
        return '';
    });
    return { text: tidyBlankLines(text), removedCount: removed };
}
//# sourceMappingURL=strip.js.map