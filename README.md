# 万物拆解博物馆（Wanwu Exploded-View Museum）

> 滑动炸开机械键盘、磁带机等藏品，硬核科普与荒诞解构秒切，点选词条还能让 AI 五层拆解万物。

![Version](https://img.shields.io/badge/Version-V1.0.2-38E8FF?style=flat-square&labelColor=08182A)
![Scenes](https://img.shields.io/badge/Scenes-%E6%8E%A8%E8%8D%90%E6%B5%81%20%7C%20%E4%BE%A7%E8%BE%B9%E6%A0%8F%20%7C%20%E6%90%9C%E7%B4%A2-2DE2A0?style=flat-square&labelColor=08182A)
![Status](https://img.shields.io/badge/Status-%E5%B7%B2%E8%BF%87%E5%AE%A1%E4%B8%8A%E7%BA%BF-FFB347?style=flat-square&labelColor=08182A)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square&labelColor=08182A)

<p align="center">
  <img src="docs/assets/poster.png" width="380" alt="万物拆解博物馆海报" />
</p>

---

## 核心亮点

- **4 件精选馆藏 × 19 枚透明物理分件**：内置客制化机械键盘、1984 磁带随身听、近地轨道宇航头盔、打工人冰美式反应堆 4 件精密藏品；拖动「爆破度」滑块（`0%–100%`），各层零部件沿爆炸轴线与径向轨迹实时物理分离悬浮。
- **全五层 `L1–L5` X-Ray 透视 × 双视角秒切**：点击层标芯片 `L1–L5`、舞台引脚或直接点触展品透明分件，即可单层高亮上浮并激活其余层半透 X-Ray 透视；一键在「硬核科普」与「荒诞解构」双视角间切换。
- **90%+ 隐藏彩蛋 × 馆长探索收集**：将爆破度拉至 `90%` 以上点亮琥珀金隐藏彩蛋信标，累计馆藏探索进度（`★ X/4`）并在落地页持续解锁馆长职级与实验档案。
- **兴趣卡落地页 AI 万物拆解实验室**：轻点精选灵感词条或「随机一物」，由 AI 蓝图引擎实时推演五层立体拆解堆栈（覆盖橘猫、早八大学生、机械手表、深夜烧烤摊、周末的两天、胶片相机、游戏手柄、黑胶唱片机等 8 组多图层实物模型）、工程配重比例条与多视角 3D 全息切换。

---

## 效果预览与演示视频

- **完整互动演示视频（77 秒带配音字幕版）**：[`docs/assets/demo-video.mp4`](docs/assets/demo-video.mp4)
- **完整项目介绍文档**：[`docs/PROJECT_INTRO.md`](docs/PROJECT_INTRO.md)
- **视觉与交互设计规范**：[`DESIGN.md`](DESIGN.md)

### 兴趣卡卡面预览

| 默认半层透视（卡面） | 100% 全层炸开（卡面） | 推荐流卡片展示 |
| :---: | :---: | :---: |
| <img src="docs/assets/card-default.png" width="240" alt="兴趣卡卡面默认态" /> | <img src="docs/assets/card-exploded.png" width="240" alt="兴趣卡卡面全爆破" /> | <img src="docs/assets/card-feed.png" width="240" alt="信息流卡片展示" /> |

### 兴趣卡落地页 AI 五层拆解预览

| AI 拆解：机械腕表 | AI 拆解：一只橘猫 | AI 拆解：深夜烧烤摊 |
| :---: | :---: | :---: |
| <img src="docs/assets/landing-watch.png" width="240" alt="落地页机械腕表拆解" /> | <img src="docs/assets/landing-cat.png" width="240" alt="落地页橘猫拆解" /> | <img src="docs/assets/landing-bbq.png" width="240" alt="落地页烧烤摊拆解" /> |

---

## 项目目录结构

```text
wanwu-chaijie-museum/
├── opencard/                  # 抖音 AI 兴趣卡卡面端（工业蓝图爆炸展台与双视角交互）
├── src/                       # 兴趣卡落地页端（AI 万物五层拆解实验室、多图层模型与馆藏图鉴）
├── server/                    # 后端服务（AI 蓝图推演接口与展品数据聚合）
├── closed-domain-server/      # 闭域只读运行时代理服务
├── feed/                      # 信息流投放卡片配置与背景/音频资源定义
├── config/                    # 前端编译构建配置
├── scripts/                   # 本地开发与辅助脚本
├── patches/                   # 依赖构建补丁
├── docs/                      # 整理后的项目介绍文档、海报、截图与演示视频
│   ├── PROJECT_INTRO.md
│   └── assets/
├── DESIGN.md                  # 视觉与交互设计规范
├── LICENSE                    # MIT 开源协议
└── README.md
```

---

## 快速开始与常用命令

> 本项目采用 `pnpm` workspace + Turborepo 管理多端源码（Node.js 18+ / pnpm 10+）。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动本地开发联调
pnpm dev

# 3. 代码规范检查
pnpm lint

# 4. 全端构建
pnpm build

# 5. 全量验证（构建 + 运行时与路由校验）
pnpm verify
```

---

## License

[MIT](LICENSE) © 2026 Potato-WU
