# IGCS0478 · IGCSE Computer Science

[课程首页](https://wenatnyu.github.io/IGCS0478/) · [学习室](https://wenatnyu.github.io/IGCS0478/study.html) · [题目检索](https://wenatnyu.github.io/IGCS0478/question-index.html) · [资料库](https://wenatnyu.github.io/IGCS0478/resource-library.html)

面向 Cambridge IGCSE Computer Science 0478 的双语课程，覆盖 Topic 1–10 和 36 节课。

## 课堂使用

首页、章节目录和公开课件可直接访问。打开课堂页面或从站内进入资料时，按提示输入课堂密码。浏览器记住 8 小时，点击 **Lock resources** 可提前锁定。共用设备时请另行关闭已打开的文件、删除下载副本，并按需在学习室清除进度。

GitHub Pages 使用简单的前端密码提示。仓库、网页源码和文件直链公开可读。请勿在此存放保密试卷、教师专用解答或真实账号凭据。课堂密码仅用于本站，请勿复用于其他服务。

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html`、`topic-*/` | 课程首页、章节、课件与练习 |
| `assets/` | 共用样式、交互和课堂入口 `classroom-access.js` |
| `resources/` | 教材、讲义、试题、题库索引和学生资料包 |
| `scripts/` | 内容生成、检查、预览与回归测试 |
| `analytics/` | 独立的[访问统计](ANALYTICS.md) |

## 维护

在仓库根目录运行 `python3 -B scripts/preview.py`，设置本次预览的临时密码，打开[本地课程](http://127.0.0.1:8047/)。本地预览由 Python 校验密码。线上版本由 GitHub Pages 从 `main` 根目录直接发布，无需加密、上传密钥或部署其他服务。

- 新增课堂页面时，在 `scripts/site-policy.json` 登记，并在页面头部按相对路径引入带 `data-protected` 的 `assets/classroom-access.js`。
- 更新文件路径时，同步维护 `scripts/legacy-paths.json`。旧书签通过 `404.html` 返回对应资料。
- 发布前运行 `python3 -B scripts/check_site.py` 和[浏览器测试](scripts/tests/README.md)，检查 Git 暂存清单及学生下载包。详见[课程维护说明](PAPER2.md)。
- `resources/teacher/` 仅保留在本机。旧 Git 提交和其他分支可能含早期解答，已公开的题目只用于练习。
