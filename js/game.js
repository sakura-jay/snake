/* ============ 贪吃蛇 · NEON SNAKE ============ */
(() => {
  "use strict";

  // ---------- DOM ----------
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");
  const clearScoresBtn = document.getElementById("clearScoresBtn");
  const scoreEl = document.getElementById("score");
  const bestScoreEl = document.getElementById("bestScore");
  const lengthEl = document.getElementById("length");
  const statusBadge = document.getElementById("statusBadge");
  const leaderboardEl = document.getElementById("leaderboard");
  const difficultyEl = document.getElementById("difficulty");
  const themeEl = document.getElementById("theme");
  const gridSizeEl = document.getElementById("gridSize");
  const soundBtn = document.getElementById("soundBtn");
  const helpBtn = document.getElementById("helpBtn");
  const helpModal = document.getElementById("helpModal");
  const submitModal = document.getElementById("submitModal");
  const finalScoreText = document.getElementById("finalScoreText");
  const playerName = document.getElementById("playerName");
  const submitScoreBtn = document.getElementById("submitScoreBtn");
  const skipScoreBtn = document.getElementById("skipScoreBtn");

  // ---------- 常量 ----------
  const CANVAS_SIZE = 520;
  const SPEED = { easy: 190, normal: 130, hard: 85 };
  const GOLD_LIFETIME = 6000; // 金色食物存活毫秒
  const GOLD_CHANCE = 0.12;   // 每次吃普通食物后生成金色食物的概率
  const TOP_N = 10;
  const STORAGE_KEY = "neon-snake-leaderboard";
  const BEST_KEY = "neon-snake-best";

  // ---------- 状态 ----------
  let boardSize = Number(gridSizeEl.value) || 20;
  let cell = CANVAS_SIZE / boardSize;
  let status = "ready"; // ready | playing | paused | over
  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = null;
  let goldenFood = null;
  let goldenFoodBornAt = 0;
  let score = 0;
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
  let particles = [];
  let rings = [];
  let shake = 0;
  let lastTime = 0;
  let accumulator = 0;
  let moveInterval = SPEED.normal;
  let rafId = null;
  let soundOn = localStorage.getItem("neon-snake-sound") !== "off";
  let audioCtx = null;

  // ---------- 主题 ----------
  const THEMES = {
    neon: { body1: "#00f5a0", body2: "#00d9f5", head: "#b7fff0", glow: "rgba(0,245,160,0.55)", eye: "#0b1b18" },
    fire: { body1: "#ff6b35", body2: "#ffb347", head: "#ffe08a", glow: "rgba(255,107,53,0.55)", eye: "#2a1206" },
    ice:  { body1: "#36e0ff", body2: "#b18cff", head: "#eaf7ff", glow: "rgba(54,224,255,0.55)", eye: "#0a1830" },
    gold: { body1: "#ffd166", body2: "#ff9e2c", head: "#fff4c2", glow: "rgba(255,209,102,0.55)", eye: "#2a1a06" }
  };

  // ---------- 初始化 ----------
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  bestScoreEl.textContent = bestScore;
  setBodyTheme(themeEl.value);
  initGame();

  // ---------- 工具函数 ----------
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function cloneVec(v) {
    return { x: v.x, y: v.y };
  }

  function equal(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  function currentTheme() {
    return THEMES[themeEl.value] || THEMES.neon;
  }

  function setBodyTheme(value) {
    document.body.setAttribute("data-theme", value);
  }

  function statusText(state) {
    return {
      ready: "READY",
      playing: "PLAYING",
      paused: "PAUSED",
      over: "GAME OVER"
    }[state] || state;
  }

  function updateStatusBadge() {
    statusBadge.textContent = statusText(status);
    statusBadge.dataset.state = status;
    pauseBtn.textContent = status === "paused" ? "继续" : "暂停";
    pauseBtn.disabled = status !== "playing" && status !== "paused";
  }

  // ---------- 初始化 / 重置 ----------
  function initGame() {
    boardSize = Number(gridSizeEl.value) || 20;
    moveInterval = SPEED[difficultyEl.value] || SPEED.normal;
    cell = CANVAS_SIZE / boardSize;

    const cx = Math.floor(boardSize / 2);
    const cy = Math.floor(boardSize / 2);
    snake = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
      { x: cx - 3, y: cy }
    ];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    particles = [];
    rings = [];
    shake = 0;
    accumulator = 0;
    food = null;
    goldenFood = null;
    spawnFood();
    updateHUD();
    updateStatusBadge();
  }

  function resetToReady() {
    initGame();
    status = "ready";
    showOverlay("贪吃蛇", "准备好后点击「开始游戏」", "开始游戏");
    updateStatusBadge();
  }

  function startGame() {
    if (status === "playing") return;
    ensureAudio();
    initGame();
    status = "playing";
    hideOverlay();
    updateStatusBadge();
    lastTime = performance.now();
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function pauseGame() {
    if (status !== "playing") return;
    status = "paused";
    showOverlay("已暂停", "按空格键或点击继续", "继续游戏");
    updateStatusBadge();
  }

  function resumeGame() {
    if (status !== "paused") return;
    status = "playing";
    hideOverlay();
    lastTime = performance.now();
    accumulator = 0;
    updateStatusBadge();
  }

  function togglePause() {
    if (status === "playing") pauseGame();
    else if (status === "paused") resumeGame();
  }

  function gameOver() {
    status = "over";
    shake = 12;
    updateStatusBadge();
    playSound("over");

    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(BEST_KEY, String(bestScore));
      bestScoreEl.textContent = bestScore;
    }

    showOverlay("游戏结束", `本次得分 ${score} 分`, "再来一局");

    // 有成绩时弹出排行榜提交界面
    if (score > 0) {
      setTimeout(() => {
        if (status === "over") openSubmitModal(score);
      }, 650);
    }
  }

  // ---------- 食物 ----------
  function emptyCells() {
    const occupied = new Set(snake.map((s) => `${s.x},${s.y}`));
    if (food) occupied.add(`${food.x},${food.y}`);
    if (goldenFood) occupied.add(`${goldenFood.x},${goldenFood.y}`);
    const cells = [];
    for (let y = 0; y < boardSize; y++) {
      for (let x = 0; x < boardSize; x++) {
        if (!occupied.has(`${x},${y}`)) cells.push({ x, y });
      }
    }
    return cells;
  }

  function spawnFood() {
    const cells = emptyCells();
    if (cells.length === 0) {
      food = null;
      return;
    }
    food = cells[randInt(0, cells.length - 1)];
  }

  function spawnGoldenFood() {
    const cells = emptyCells();
    if (cells.length === 0) return;
    goldenFood = cells[randInt(0, cells.length - 1)];
    goldenFoodBornAt = performance.now();
  }

  function clearGoldenFood() {
    goldenFood = null;
  }

  // ---------- 移动 ----------
  function moveSnake() {
    dir = cloneVec(nextDir);
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // 撞墙
    if (head.x < 0 || head.x >= boardSize || head.y < 0 || head.y >= boardSize) {
      gameOver();
      return;
    }

    // 撞自己（注意移动时尾巴会离开，这里检查时排除尾部）
    const tail = snake[snake.length - 1];
    const willEat = food && equal(head, food);
    const willEatGold = goldenFood && equal(head, goldenFood);
    const bodyToCheck = willEat || willEatGold ? snake : snake.slice(0, -1);
    if (bodyToCheck.some((seg) => equal(seg, head))) {
      gameOver();
      return;
    }

    snake.unshift(head);

    if (willEatGold && goldenFood) {
      score += 50;
      goldenFood = null;
      lengthEl.textContent = snake.length;
      createEatEffect(head, 50, "gold");
      playSound("gold");
    } else if (willEat) {
      score += 10;
      lengthEl.textContent = snake.length;
      createEatEffect(head, 10, "normal");
      playSound("eat");
    } else {
      snake.pop();
    }

    // 得分后重新放食物
    if (food && snake[0] && food.x === snake[0].x && food.y === snake[0].y) {
      spawnFood();
      if (Math.random() < GOLD_CHANCE) spawnGoldenFood();
    }

    // 金色食物过期消失
    if (goldenFood && performance.now() - goldenFoodBornAt > GOLD_LIFETIME) {
      clearGoldenFood();
      createFadeRing(goldenFood, "rgba(255,209,102,0.4)");
      goldenFood = null;
    }

    updateHUD();
  }

  function updateHUD() {
    scoreEl.textContent = score;
    lengthEl.textContent = snake.length;
  }

  // ---------- 特效 ----------
  function createEatEffect(pos, amount, type) {
    const cx = pos.x * cell + cell / 2;
    const cy = pos.y * cell + cell / 2;
    const colors = type === "gold"
      ? ["#ffd166", "#ff9e2c", "#fff2b2", "#ffb347"]
      : [currentTheme().body1, currentTheme().body2, "#ffffff"];
    const count = type === "gold" ? 42 : 24;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4.5;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.025,
        size: 1.5 + Math.random() * 3.5,
        color: colors[randInt(0, colors.length - 1)]
      });
    }

    rings.push({
      x: cx,
      y: cy,
      r: cell * 0.3,
      maxR: cell * (type === "gold" ? 4 : 3),
      alpha: 0.9,
      color: colors[0]
    });

    // 分数飘字
    const floatText = {
      x: cx,
      y: cy - cell,
      text: `+${amount}`,
      life: 1,
      color: type === "gold" ? "#ffd166" : "#ffffff"
    };
    particles.push({ ...floatText, isText: true, vy: -0.6, decay: 0.02, size: type === "gold" ? 22 : 18 });
  }

  function createFadeRing(pos, color) {
    rings.push({
      x: pos.x * cell + cell / 2,
      y: pos.y * cell + cell / 2,
      r: cell * 0.2,
      maxR: cell * 1.8,
      alpha: 0.6,
      color
    });
  }

  function updateEffects() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += (r.maxR - r.r) * 0.14;
      r.alpha *= 0.94;
      if (r.alpha < 0.02) rings.splice(i, 1);
    }

    if (shake > 0) shake *= 0.88;
    if (shake < 0.3) shake = 0;
  }

  // ---------- 绘制 ----------
  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // 清空并覆盖整个画布（留出震动边缘）
    ctx.clearRect(-20, -20, CANVAS_SIZE + 40, CANVAS_SIZE + 40);

    // 背景
    const bg = ctx.createLinearGradient(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    bg.addColorStop(0, "#07070f");
    bg.addColorStop(1, "#0b1020");
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, CANVAS_SIZE + 40, CANVAS_SIZE + 40);

    drawGrid();
    drawFood();
    drawGoldenFood();
    drawSnake();
    drawEffects();

    ctx.restore();
  }

  function drawGrid() {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;

    for (let i = 1; i < boardSize; i++) {
      const p = Math.round(i * cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(CANVAS_SIZE, p);
      ctx.stroke();
    }

    // 外框荧光
    ctx.strokeStyle = currentTheme().body1;
    ctx.globalAlpha = 0.3;
    ctx.shadowColor = currentTheme().glow;
    ctx.shadowBlur = 14;
    ctx.strokeRect(1, 1, CANVAS_SIZE - 2, CANVAS_SIZE - 2);
    ctx.restore();
  }

  function drawFood() {
    if (!food) return;
    const t = performance.now() / 1000;
    const cx = food.x * cell + cell / 2;
    const cy = food.y * cell + cell / 2;
    const pulse = 1 + Math.sin(t * 5) * 0.15;

    ctx.save();
    ctx.shadowColor = currentTheme().body1;
    ctx.shadowBlur = 22;

    const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.55);
    rad.addColorStop(0, "#ffffff");
    rad.addColorStop(0.35, currentTheme().body2);
    rad.addColorStop(1, currentTheme().body1);
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 光晕外圈
    ctx.shadowBlur = 30;
    ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.18;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.62 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawGoldenFood() {
    if (!goldenFood) return;
    const cx = goldenFood.x * cell + cell / 2;
    const cy = goldenFood.y * cell + cell / 2;
    const t = performance.now() / 1000;
    const remaining = Math.max(0, 1 - (performance.now() - goldenFoodBornAt) / GOLD_LIFETIME);

    ctx.save();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 30;

    // 闪烁星形
    ctx.translate(cx, cy);
    ctx.rotate(t * 2);
    const outer = cell * 0.42;
    const inner = outer * 0.5;
    ctx.fillStyle = "rgba(255,209,102,0.9)";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();

    ctx.rotate(-t * 2);
    ctx.shadowBlur = 40;
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // 倒计时光圈
    ctx.strokeStyle = "rgba(255,209,102,0.7)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.65, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining);
    ctx.stroke();
    ctx.restore();
  }

  function drawSnake() {
    const theme = currentTheme();
    const t = performance.now() / 1000;

    // 蛇身路径光晕
    ctx.save();
    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 18;

    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const x = seg.x * cell;
      const y = seg.y * cell;
      const ratio = i / Math.max(1, snake.length - 1);
      const wobble = Math.sin(t * 6 + i * 0.8) * 0.06 + 1;
      const inset = 2 + ratio * 1.5;
      const radius = Math.min(cell * 0.32 * wobble, cell * 0.36);

      // 渐变色（保证 stop 顺序合法）
      const g = ctx.createLinearGradient(x, y, x + cell, y + cell);
      g.addColorStop(0, theme.body1);
      g.addColorStop(Math.max(0.0001, 1 - ratio), theme.body2);
      ctx.fillStyle = g;

      roundRect(ctx, x + inset / 2, y + inset / 2, cell - inset, cell - inset, radius);
      ctx.fill();
    }
    ctx.restore();

    // 头部
    const head = snake[0];
    if (!head) return;
    const hx = head.x * cell + cell / 2;
    const hy = head.y * cell + cell / 2;

    ctx.save();
    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 26;
    const headGrad = ctx.createRadialGradient(hx, hy, 0, hx, hy, cell * 0.6);
    headGrad.addColorStop(0, "#ffffff");
    headGrad.addColorStop(0.45, theme.head);
    headGrad.addColorStop(1, theme.body1);
    ctx.fillStyle = headGrad;
    roundRect(ctx, head.x * cell + 1.5, head.y * cell + 1.5, cell - 3, cell - 3, cell * 0.32);
    ctx.fill();
    ctx.restore();

    // 眼睛（朝向决定）
    const r = cell * 0.13;
    const offX = dir.x !== 0 ? cell * 0.28 : 0;
    const offY = dir.y !== 0 ? cell * 0.28 : 0;
    const lateralX = dir.x === 0 ? cell * 0.22 : 0;
    const lateralY = dir.y === 0 ? cell * 0.22 : 0;

    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(hx + offX + lateralX, hy + offY + lateralY, r * 1.15, 0, Math.PI * 2);
    ctx.arc(hx + offX - lateralX, hy + offY - lateralY, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.eye;
    ctx.beginPath();
    ctx.arc(hx + offX + lateralX + dir.x * r * 0.35, hy + offY + lateralY + dir.y * r * 0.35, r * 0.6, 0, Math.PI * 2);
    ctx.arc(hx + offX - lateralX + dir.x * r * 0.35, hy + offY - lateralY + dir.y * r * 0.35, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.isText) {
        ctx.font = `800 ${p.size}px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.fillText(p.text, p.x, p.y);
      } else {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const ring of rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ring.alpha);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5 * Math.max(0.2, ring.alpha);
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 漂浮霓虹粒子
    const t = performance.now() / 1000;
    for (let i = 0; i < 10; i++) {
      const x = (Math.sin(t * 0.7 + i * 3.7) * 0.5 + 0.5) * CANVAS_SIZE;
      const y = (Math.cos(t * 0.9 + i * 2.3) * 0.5 + 0.5) * CANVAS_SIZE;
      ctx.save();
      ctx.globalAlpha = 0.15 + Math.sin(t * 2 + i) * 0.08;
      ctx.fillStyle = i % 2 === 0 ? currentTheme().body1 : currentTheme().body2;
      ctx.shadowColor = currentTheme().glow;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- 主循环 ----------
  function loop(timestamp) {
    rafId = requestAnimationFrame(loop);

    if (status === "playing") {
      if (!lastTime) lastTime = timestamp;
      const delta = Math.min(timestamp - lastTime, 100);
      lastTime = timestamp;
      accumulator += delta;

      while (accumulator >= moveInterval) {
        moveSnake();
        accumulator -= moveInterval;
        if (status !== "playing") break;
      }
    } else {
      lastTime = timestamp;
    }

    updateEffects();
    draw();
  }

  // ---------- 排行榜 ----------
  function getLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function addScore(name, scoreValue) {
    const list = getLeaderboard();
    list.push({
      name: name || "神秘玩家",
      score: scoreValue,
      date: new Date().toISOString()
    });
    list.sort((a, b) => b.score - a.score || new Date(a.date) - new Date(b.date));
    const top = list.slice(0, TOP_N);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(top));
    } catch (e) {
      console.warn("无法保存排行榜", e);
    }
    renderLeaderboard();
  }

  function clearLeaderboard() {
    if (!confirm("确定要清空排行榜吗？")) return;
    localStorage.removeItem(STORAGE_KEY);
    renderLeaderboard();
  }

  function renderLeaderboard() {
    const list = getLeaderboard();
    if (list.length === 0) {
      leaderboardEl.innerHTML = '<li class="empty">还没有记录，快来成为第一名吧！</li>';
      return;
    }
    leaderboardEl.innerHTML = list
      .map((item, index) => `
        <li>
          <span class="rank-name">${escapeHtml(item.name || "神秘玩家")}</span>
          <span class="rank-score">${Number(item.score) || 0}</span>
        </li>
      `)
      .join("");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // ---------- 弹窗 ----------
  function showOverlay(title, desc, btnText) {
    overlayTitle.textContent = title;
    overlayDesc.textContent = desc;
    startBtn.textContent = btnText;
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function openSubmitModal(scoreValue) {
    finalScoreText.textContent = scoreValue;
    playerName.value = localStorage.getItem("neon-snake-player") || "";
    submitModal.classList.remove("hidden");
    setTimeout(() => playerName.focus(), 60);
  }

  function closeSubmitModal() {
    submitModal.classList.add("hidden");
  }

  // ---------- 音频 ----------
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function playSound(type) {
    if (!soundOn) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "eat") {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "gold") {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.09);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (type === "over") {
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.5);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.55);
    }
  }

  function updateSoundBtn() {
    document.getElementById("soundOnIcon").style.display = soundOn ? "" : "none";
    document.getElementById("soundOffIcon").style.display = soundOn ? "none" : "";
    soundBtn.classList.toggle("muted", !soundOn);
  }

  // ---------- 事件 ----------
  function onKeyDown(e) {
    const key = e.key;

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "w", "W", "a", "A", "s", "S", "d", "D"].includes(key)) {
      if (!["playing", "paused"].includes(status)) {
        // 游戏过程中才阻止滚动；不在 playing/paused 时放行
        if (status === "playing" || status === "paused") e.preventDefault();
        return;
      }
      e.preventDefault();
    }

    // 暂停 / 继续
    if (key === " " || key === "Escape") {
      if (status === "playing" || status === "paused") {
        togglePause();
      }
      return;
    }

    // 方向控制
    const map = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      d: { x: 1, y: 0 }
    };
    const v = map[key];
    if (!v || status !== "playing") return;

    // 禁止直接反向
    if (v.x === -dir.x && v.y === -dir.y) return;
    nextDir = v;
  }

  function onTouchStart(e) {
    touchStart = e.touches[0] ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }

  function onTouchMove(e) {
    if (status !== "playing" || !touchStart) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

    let v = null;
    if (Math.abs(dx) > Math.abs(dy)) v = dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 };
    else v = dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 };

    if (v.x === -dir.x && v.y === -dir.y) return;
    nextDir = v;
    touchStart = { x: touch.clientX, y: touch.clientY };
    e.preventDefault();
  }

  let touchStart = null;

  // ---------- 设置 ----------
  function handleSettingChange(keepPlaying = false) {
    if (status === "playing" || status === "paused") {
      if (!keepPlaying) {
        resetToReady();
      }
    } else if (status === "ready" || status === "over") {
      initGame();
      if (status === "over") {
        status = "ready";
        showOverlay("贪吃蛇", "准备好后点击「开始游戏」", "开始游戏");
        updateStatusBadge();
      }
    }
  }

  // ---------- 绑定 ----------
  startBtn.addEventListener("click", () => {
    if (status === "paused") resumeGame();
    else startGame();
  });

  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", () => {
    if (status === "playing" || status === "paused") {
      resetToReady();
    } else {
      initGame();
      status = "ready";
      showOverlay("贪吃蛇", "准备好后点击「开始游戏」", "开始游戏");
      updateStatusBadge();
    }
  });

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    localStorage.setItem("neon-snake-sound", soundOn ? "on" : "off");
    updateSoundBtn();
    if (soundOn) playSound("eat");
  });

  difficultyEl.addEventListener("change", () => {
    moveInterval = SPEED[difficultyEl.value] || SPEED.normal;
    if (status === "playing" || status === "paused") resetToReady();
    else if (status === "ready" || status === "over") {
      initGame();
      if (status === "over") {
        status = "ready";
        showOverlay("贪吃蛇", "准备好后点击「开始游戏」", "开始游戏");
        updateStatusBadge();
      }
    }
  });

  themeEl.addEventListener("change", () => {
    setBodyTheme(themeEl.value);
  });

  gridSizeEl.addEventListener("change", () => {
    if (status === "playing" || status === "paused") resetToReady();
    else if (status === "ready" || status === "over") {
      initGame();
      if (status === "over") {
        status = "ready";
        showOverlay("贪吃蛇", "准备好后点击「开始游戏」", "开始游戏");
        updateStatusBadge();
      }
    }
  });

  helpBtn.addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("closeHelpBtn").addEventListener("click", () => helpModal.classList.add("hidden"));
  document.getElementById("closeHelpBtn2").addEventListener("click", () => helpModal.classList.add("hidden"));
  helpModal.addEventListener("click", (e) => { if (e.target === helpModal) helpModal.classList.add("hidden"); });

  clearScoresBtn.addEventListener("click", clearLeaderboard);

  submitScoreBtn.addEventListener("click", () => {
    const name = playerName.value.trim();
    if (name) localStorage.setItem("neon-snake-player", name);
    addScore(name, score);
    closeSubmitModal();
  });

  skipScoreBtn.addEventListener("click", closeSubmitModal);
  submitModal.addEventListener("click", (e) => { if (e.target === submitModal) closeSubmitModal(); });
  playerName.addEventListener("keydown", (e) => { if (e.key === "Enter") submitScoreBtn.click(); });

  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("touchstart", onTouchStart, { passive: true });
  canvas.addEventListener("touchmove", onTouchMove, { passive: false });

  // 初始化 UI
  updateSoundBtn();
  renderLeaderboard();

  // 启动渲染循环
  rafId = requestAnimationFrame(loop);
})();