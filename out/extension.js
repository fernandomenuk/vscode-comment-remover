"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = require("vscode");
const commentPatterns_1 = require("./commentPatterns");
const strip_1 = require("./strip");
function activate(ctx) {
    const removeAll = vscode.commands.registerCommand('commentRemover.removeAll', () => run({ line: true, block: true }));
    const removeLine = vscode.commands.registerCommand('commentRemover.removeLine', () => run({ line: true, block: false }));
    const removeBlock = vscode.commands.registerCommand('commentRemover.removeBlock', () => run({ line: false, block: true }));
    const removeByPattern = vscode.commands.registerCommand('commentRemover.removeByPattern', removeByPatternCommand);
    ctx.subscriptions.push(removeAll, removeLine, removeBlock, removeByPattern);
    // on-save hook
    vscode.workspace.onWillSaveTextDocument(async (e) => {
        const cfg = vscode.workspace.getConfiguration('commentRemover', e.document);
        if (!cfg.get('onSave'))
            return;
        const editor = await vscode.window.showTextDocument(e.document);
        await transformActive(editor, { line: true, block: true });
    });
}
async function removeByPatternCommand() {
    const pattern = await vscode.window.showInputBox({ prompt: 'Regex to match comments to REMOVE (content only, no delimiters). Example: (?i)^(todo|debug):' });
    if (!pattern)
        return;
    const editor = vscode.window.activeTextEditor;
    if (!editor)
        return;
    // Temporarily add to config just for this run
    await transformActive(editor, { line: true, block: true }, undefined, [new RegExp(pattern, 'm')]);
}
async function run(kind) {
    const editor = vscode.window.activeTextEditor;
    if (!editor)
        return;
    await transformActive(editor, kind);
}
async function transformActive(editor, kind, overrideKeep, addKeep) {
    const doc = editor.document;
    const cfg = vscode.workspace.getConfiguration('commentRemover', doc);
    const langId = doc.languageId;
    const keepPatterns = overrideKeep ?? (cfg.get('keepPatterns') || { global: [] });
    const keepRegexes = (addKeep ?? []).concat((0, strip_1.buildKeepRegexes)(langId, keepPatterns));
    const opt = {
        removeLine: kind.line,
        removeBlock: kind.block,
        removeDocComments: !!cfg.get('removeDocComments'),
        preserveShebang: !!cfg.get('preserveShebang'),
        preserveFirstBlock: !!cfg.get('preserveFirstBlock'),
        keepRegexes,
        langId
    };
    const selectionMode = cfg.get('workspaceScope') === 'selection';
    const targetRange = selectionMode && !editor.selection.isEmpty
        ? new vscode.Range(editor.selection.start, editor.selection.end)
        : new vscode.Range(0, 0, doc.lineCount, 0);
    const text = doc.getText(targetRange);
    const style = (0, commentPatterns_1.getStyleForLanguageId)(langId);
    let resText = text, removed = 0;
    switch (style.kind) {
        case 'clike': {
            const r = (0, strip_1.stripClike)(text, opt);
            resText = r.text;
            removed = r.removedCount;
            break;
        }
        case 'hash': {
            const r = (0, strip_1.stripHash)(text, opt);
            resText = r.text;
            removed = r.removedCount;
            break;
        }
        case 'html': {
            const r = (0, strip_1.stripHtml)(text, opt);
            resText = r.text;
            removed = r.removedCount;
            break;
        }
        case 'none': {
            // conservative fallback: do nothing
            removed = 0;
            resText = text;
            break;
        }
    }
    if (resText !== text) {
        await editor.edit(edit => edit.replace(targetRange, resText));
    }
    vscode.window.setStatusBarMessage(`Comment Remover: removed ${removed} comment${removed === 1 ? '' : 's'}`, 2500);
}
function deactivate() { }
//# sourceMappingURL=extension.js.map