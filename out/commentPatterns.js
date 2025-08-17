"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStyleForLanguageId = getStyleForLanguageId;
function getStyleForLanguageId(langId) {
    const id = langId.toLowerCase();
    if (['javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'kotlin', 'scala', 'rust', 'swift', 'php'].includes(id)) {
        return { kind: 'clike', supportsBlock: true, supportsLine: true };
    }
    if (['python', 'ruby'].includes(id)) {
        return { kind: 'hash', tripleDoc: true };
    }
    if (['shellscript', 'bash', 'sh', 'ini', 'toml', 'yaml', 'makefile', 'dockerfile'].includes(id)) {
        return { kind: 'hash' };
    }
    if (['html', 'xml', 'markdown'].includes(id)) {
        return { kind: 'html' };
    }
    if (['css', 'scss', 'less'].includes(id)) {
        return { kind: 'clike', supportsBlock: true, supportsLine: false }; // CSS block only
    }
    return { kind: 'none' };
}
//# sourceMappingURL=commentPatterns.js.map