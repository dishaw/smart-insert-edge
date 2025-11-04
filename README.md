# smart-insert-edge

浏览器扩展：智能填充（Edge/Chrome）。

功能
- 在可编辑输入（input/textarea/contenteditable）上双击调出智能填充下拉，选中项可插入文本。
- 在扩展选项页管理条目，支持导入/导出 JSON（合并或覆盖）。

本地使用
1. 在 Edge/Chrome 扩展页面启用“开发者模式”。
2. 点击“加载已解压的扩展”，选择本项目根目录 `d:\code\smart-insert-edge`。
3. 打开目标页面并测试双击触发下拉。

上传到 GitHub（手动流程示例）

1. 在 GitHub 上创建一个新仓库（例如 `smart-insert-edge`），不要勾选 README/License（以便直接推送已有仓库）。
2. 在本地仓库中添加远程并推送（将 `<URL>` 替换为你的仓库地址）：

```powershell
# 在项目根目录执行
git remote add origin <URL>
git branch -M main
git push -u origin main
```

自动化（可选）
- 如果你安装并认证了 GitHub CLI（`gh`），可以运行：

```powershell
# 将仓库设为公开并推送当前目录
gh repo create smart-insert-edge --public --source . --remote origin --push
```

后续
- 如果需要，我可以帮你生成 Release、LICENSE 或设置 CI（例如自动化打包为 crx）。
