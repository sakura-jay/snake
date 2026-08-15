# 🐍 贪吃蛇 · NEON SNAKE

一个现代化、带炫酷霓虹特效的贪吃蛇小游戏，纯静态网站，可直接部署到 **GitHub Pages**。

## ✨ 功能

- 🎮 经典贪吃蛇玩法：方向键 / WASD / 手机滑动控制
- 🏆 排行榜：本地保存前 10 名成绩，可填写昵称
- 📊 分数记录：当前分数、最高分、蛇身长度
- ⚙️ 游戏设置：三种难度、四种蛇皮肤、三种地图大小
- ⏸️ 暂停 / 继续 / 重开
- 🔊 音效开关（使用 Web Audio API，无需额外文件）
- ✨ 炫酷特效：霓虹光晕、粒子爆炸、扩散光环、食物呼吸、金色星星食物倒计时、屏幕震动等

## 🚀 部署到 GitHub Pages

### 方式一：GitHub 网页操作（最简单）

1. 新建仓库，例如 `snake-game`
2. 将本目录所有文件上传到仓库默认分支（`main`）
3. 进入仓库 **Settings → Pages**
4. Source 选择 `Deploy from a branch`
5. Branch 选择 `main`，目录选择 `/ (root)`
6. 点击 **Save**，等待 1～2 分钟
7. 访问 `https://你的用户名.github.io/snake-game/`

### 方式二：Git 命令行

```bash
# 初始化仓库
git init
git add .
git commit -m "feat: 贪吃蛇小游戏"

# 关联你的远程仓库
git remote add origin https://github.com/你的用户名/snake-game.git
git branch -M main
git push -u origin main
```

然后同样在 **Settings → Pages** 中把发布分支设置为 `main`。

### 方式三：GitHub Actions（可选）

也可以在仓库中创建 `.github/workflows/pages.yml`，用 Actions 自动发布。对于纯静态页面，方式一已足够。

## 📁 文件结构

```
├── index.html       # 首页
├── assets/
│   └── icon.svg     # 网站图标
├── css/
│   └── style.css    # 样式
└── js/
    └── game.js      # 游戏逻辑
```

## 🕹️ 操作说明

- **移动**：键盘 `↑ ↓ ← →` 或 `W A S D`，手机触摸滑动
- **暂停/继续**：`空格` / `Esc` 或暂停按钮
- **开始/重开**：点击按钮
- **金色食物**：偶尔出现，+50 分，并带倒计时

## 📝 提示

- 排行榜和最高分保存在浏览器 `localStorage` 中，清除浏览器数据会清空。
- 所有资源均为本地静态文件，无外链依赖，可完全离线运行。

Enjoy! 🎉