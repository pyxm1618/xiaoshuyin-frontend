import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const output = process.argv[2];
if (!output || !path.isAbsolute(output)) throw new Error('Supply an absolute output HTML path.');
const bundle = await Bun.build({
  entrypoints: ['tests/family-entry/replay.mjs'],
  target: 'browser',
  loader: { '.wxml': 'text' },
});
if (!bundle.success || bundle.outputs.length !== 1) throw new Error('Family-entry replay bundle failed: ' + bundle.logs.join('\n'));
const script = (await bundle.outputs[0].text()).replaceAll('</script', '<\\/script');
const styles = await readFile('apps/miniprogram/pages/family-entry/index.wxss', 'utf8');
await writeFile(output, `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>小树荫助手 · 家长入口演练</title>
<style>${styles.replace(/(\d+)rpx/g, (_, size) => Number(size) / 2 + 'px')}
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 520px; padding: 24px; color: #22352a; background: #f4f6f1; font: 1rem/1.55 system-ui, sans-serif; }
aside { padding: 16px 20px; background: #e5ece1; border-radius: 12px; }
aside p { margin: 0 0 10px; }
select, button { font: inherit; padding: .55em .8em; color: inherit; }
select { max-width: 100%; margin-top: 6px; }
main { margin-top: 18px; background: #fff; border: 1px solid #dae3d8; border-radius: 16px; }
</style></head><body>
<aside><p><strong>本地合成演练</strong>。仅使用测试数据，无真实账号和服务请求。</p>
<label>演练场景<br><select>
<option value="public">公开入口 · 未开放</option>
<option value="current">已获准读取 · 有当前问题</option>
<option value="no-current">已获准读取 · 无当前问题</option>
<option value="assessment">已获准读取 · 核对评估</option>
<option value="hidden-detail">已获准读取 · 详情已不可见</option>
</select></label></aside>
<main aria-live="polite"></main>
<script type="module">${script}</script>
</body></html>\n`);
