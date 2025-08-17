import * as vscode from 'vscode';
import { getStyleForLanguageId } from './commentPatterns';
import { buildKeepRegexes, stripClike, stripHash, stripHtml, StripOptions } from './strip';

export function activate(ctx: vscode.ExtensionContext) {
  const removeAll = vscode.commands.registerCommand('commentRemover.removeAll', () => run({ line: true, block: true }));
  const removeLine = vscode.commands.registerCommand('commentRemover.removeLine', () => run({ line: true, block: false }));
  const removeBlock = vscode.commands.registerCommand('commentRemover.removeBlock', () => run({ line: false, block: true }));
  const removeByPattern = vscode.commands.registerCommand('commentRemover.removeByPattern', removeByPatternCommand);

  ctx.subscriptions.push(removeAll, removeLine, removeBlock, removeByPattern);

  // on-save hook
  vscode.workspace.onWillSaveTextDocument(async (e) => {
    const cfg = vscode.workspace.getConfiguration('commentRemover', e.document);
    if (!cfg.get<boolean>('onSave')) return;

    const editor = await vscode.window.showTextDocument(e.document);
    await transformActive(editor, { line: true, block: true });
  });
}

async function removeByPatternCommand() {
  const pattern = await vscode.window.showInputBox({ prompt: 'Regex to match comments to REMOVE (content only, no delimiters). Example: (?i)^(todo|debug):' });
  if (!pattern) return;
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;

  // Temporarily add to config just for this run
  await transformActive(editor, { line: true, block: true }, undefined, [new RegExp(pattern, 'm')]);
}

async function run(kind: { line: boolean; block: boolean }) {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;
  await transformActive(editor, kind);
}

async function transformActive(
  editor: vscode.TextEditor,
  kind: { line: boolean; block: boolean },
  overrideKeep?: Record<string,string[]>,
  addKeep?: RegExp[]
) {
  const doc = editor.document;
  const cfg = vscode.workspace.getConfiguration('commentRemover', doc);
  const langId = doc.languageId;

  const keepPatterns = overrideKeep ?? (cfg.get<Record<string,string[]>>('keepPatterns') || { global: [] });
  const keepRegexes = (addKeep ?? []).concat( buildKeepRegexes(langId, keepPatterns) );

  const opt: StripOptions = {
    removeLine: kind.line,
    removeBlock: kind.block,
    removeDocComments: !!cfg.get<boolean>('removeDocComments'),
    preserveShebang: !!cfg.get<boolean>('preserveShebang'),
    preserveFirstBlock: !!cfg.get<boolean>('preserveFirstBlock'),
    keepRegexes,
    langId
  };

  const selectionMode = cfg.get<string>('workspaceScope') === 'selection';
  const targetRange = selectionMode && !editor.selection.isEmpty
    ? new vscode.Range(editor.selection.start, editor.selection.end)
    : new vscode.Range(0, 0, doc.lineCount, 0);

  const text = doc.getText(targetRange);
  const style = getStyleForLanguageId(langId);

  let resText = text, removed = 0;
  switch (style.kind) {
    case 'clike': {
      const r = stripClike(text, opt); resText = r.text; removed = r.removedCount; break;
    }
    case 'hash': {
      const r = stripHash(text, opt); resText = r.text; removed = r.removedCount; break;
    }
    case 'html': {
      const r = stripHtml(text, opt); resText = r.text; removed = r.removedCount; break;
    }
    case 'none': {
      // conservative fallback: do nothing
      removed = 0; resText = text;
      break;
    }
  }

  if (resText !== text) {
    await editor.edit(edit => edit.replace(targetRange, resText));
  }
  vscode.window.setStatusBarMessage(`Comment Remover: removed ${removed} comment${removed===1?'':'s'}`, 2500);
}

export function deactivate() {}
