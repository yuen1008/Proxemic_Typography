# Proxemic Typography — Reading Room

**A hands-free reading prototype that experiments with personal comfort while reading dense digital text.**
**一个以“个人舒适阅读”为实验对象的免手操作阅读器原型。**

[English](#english) · [中文](#中文)

---

## English

### Why this project

Long articles, library PDFs, and newsletters can quietly pull a reader forward: closer to the screen, deeper into concentration, and sometimes into a breath-holding posture. *Proxemic Typography* treats this as an interaction-design question rather than a problem to be corrected with alerts.

Reading Room is a local prototype for students reading long course material. It explores whether typography, gesture, gaze, and a reader-defined comfort range can make a digital reading environment feel more supportive. The system does not diagnose posture or prescribe one “correct” viewing distance.

### What it does

- Opens public article, essay, newsletter, and PDF links in a dedicated reading space.
- Imports `.txt`, `.md`, `.html`, `.pdf`, `.doc`, and `.docx` files, or accepts pasted text.
- Reflows Markdown and text into readable HTML; renders PDFs locally in the browser with selectable text.
- Offers manual controls for font, text size, line spacing, and paper contrast.
- Supports typed notes, selected quotes, highlights with search, and freehand sketches.
- Exports notes as a styled HTML work log with timestamps and reading-source context.
- Lets readers work across multiple open reading tabs.

### Hands-free interaction

The opening walkthrough introduces four gestures one at a time: **Scroll Down**, **Scroll Up**, **Point Left**, and **OK**. Buttons always remain available as a manual alternative.

| Context | Gesture | Result |
| --- | --- | --- |
| Opening walkthrough | Scroll Down or OK | Next gesture / next page |
| Opening walkthrough | Scroll Up or Point Left | Previous gesture / previous page |
| Reading | Upward sweep | Move forward through the reading viewport |
| Reading | Downward sweep | Move back through the reading viewport |
| Reading | Pinch, then move vertically | Adjust type scale |
| Reader guides | OK | Continue or close the guide |
| Reader guides | Point Left | Previous guide step |

Distance sensing pauses whenever a hand is actively detected, so gestures do not accidentally resize the text.

### Personal comfort range

Camera sensing is optional. If enabled, MediaPipe face detection compares temporary face-size signals during three self-defined positions:

1. **Supported-backrest position** — comfortably leaning into the chair.
2. **Upright reading position** — a natural, supported reading posture.
3. **Closest readable position** — the nearest position that still feels comfortable.

These positions form a personal interaction range. Face-box size is only a proximity proxy, not a centimetre measurement or medical evaluation. Distance sensing can be turned off at any time; manual controls always work.

### Gaze reading

Gaze reading is opt-in and uses WebGazer.js. It asks the reader to complete a five-point screen calibration before starting. After calibration, a sustained gaze near the lower edge of a reading panel scrolls it slowly. When proximity zoom is active, press `Esc` to leave magnification.

Gaze estimates depend on lighting, camera placement, glasses, and individual movement. It is an experimental alternative input, never the only way to read.

### Run locally

1. Double-click `Start Local Server.command`.
2. On first launch, the script installs the required Node packages.
3. The reader opens at `http://127.0.0.1:4173`.
4. Keep the Terminal window open while using the reader. Press `Control-C` in that window to stop it.

The Express server binds only to `127.0.0.1`; it is not deployed or exposed to the local network.

### Privacy and content handling

- Webcam frames are processed in the browser. This project does not save or upload camera images.
- Calibration values, notes, and highlights stay in browser storage on the current device.
- A public web link is fetched by the local server only to extract a readable copy for the current session. Private, login-protected, or paywalled sources may fail; download an authorised copy and import it instead.
- Local DOC/DOCX conversion happens through the local server. Uploaded files are held only for the conversion request.
- PDFs are rendered in the browser; no separate PDF archive is created by the project.

### Technology

- HTML, CSS, and vanilla JavaScript
- Node.js + Express local server
- [Mozilla Readability](https://github.com/mozilla/readability) for public web-article extraction
- [Mammoth](https://github.com/mwilliamson/mammoth.js) for DOCX and [Word Extractor](https://www.npmjs.com/package/word-extractor) for DOC
- [PDF.js](https://mozilla.github.io/pdf.js/) for browser PDF rendering
- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) for face and hand landmarks
- [WebGazer.js](https://webgazer.cs.brown.edu/) for experimental gaze interaction

### Research framing and limits

The project is informed by proxemic interaction, calm technology, and embodied cognition. It does not assume a universal “best” screen distance: viewing comfort changes with the reader, text size, screen configuration, and posture. The calibration asks people to define their own range instead.

- [OSHA computer-workstation monitor guidance](https://www.osha.gov/etools/computer-workstations/components/monitors)
- [Rempel et al. (2007), *Human Factors*](https://pubmed.ncbi.nlm.nih.gov/17915601/)
- [Jaschinski (2002), preferred display distance](https://pubmed.ncbi.nlm.nih.gov/11913842/)

This is a course prototype, not a clinical ergonomic tool. Camera, hand, and gaze recognition can vary across devices and lighting conditions. Use the visible controls whenever recognition is unavailable, inaccurate, or unwanted. Review third-party licences—especially WebGazer’s GPLv3 licence—before distributing beyond coursework.

---

## 中文

### 项目缘起

长篇文章、图书馆 PDF 和电子通讯往往会悄悄把人拉向屏幕：身体前倾、过度靠近、在专注中不自觉屏住呼吸。*Proxemic Typography* 不把它视为需要警报纠正的错误，而是把它当作一个交互设计问题。

Reading Room 是面向学生长篇阅读场景的本地原型。它尝试通过排版、手势、目光与由读者自己定义的舒适范围，让数字阅读空间更能支持身体。它不会诊断姿势，也不会替任何人规定唯一的“正确”观看距离。

### 主要功能

- 打开公开文章、研究文本、newsletter 和 PDF 链接，并进入独立阅读空间。
- 导入 `.txt`、`.md`、`.html`、`.pdf`、`.doc`、`.docx`，或直接粘贴文字。
- 将 Markdown 与纯文本排版成适合阅读的 HTML；PDF 在浏览器中本地渲染并保留可选文字。
- 手动调整字体、字号、行距和纸张对比度。
- 记录文字笔记、选中文段引用、文本高亮和手绘草图；可检索高亮。
- 导出带创建时间与阅读来源信息的复古工作日志式 HTML 笔记。
- 同时打开多个阅读文本标签页。

### 免手操作

开场会依次演示四个手势：**Scroll Down、Scroll Up、Point Left、OK**。所有手势均保留按钮作为手动替代方式。

| 使用场景 | 手势 | 作用 |
| --- | --- | --- |
| 开场引导 | Scroll Down 或 OK | 下一张手势卡 / 下一页 |
| 开场引导 | Scroll Up 或 Point Left | 上一张手势卡 / 上一页 |
| 阅读中 | 向上扫动 | 向下阅读下一段 |
| 阅读中 | 向下扫动 | 返回上一段 |
| 阅读中 | 捏合后上下移动 | 调整文字大小 |
| 功能导览 | OK | 继续或关闭导览 |
| 功能导览 | Point Left | 返回上一条导览 |

检测到手时，距离感应会暂时暂停，避免手势误触发字号变化。

### 个人舒适范围

摄像头感应完全可选。启用后，MediaPipe 会在三个由读者自行定义的位置记录临时的人脸大小信号：

1. **靠椅背的位置**：身体被椅背舒适支撑。
2. **自然直坐阅读的位置**：放松、稳定的阅读姿势。
3. **最近但仍可读的位置**：文字仍然舒适清晰的最近距离。

这三点形成的是个人交互范围。人脸框大小只是接近程度的代理值，不是以厘米计的测距，也不是医学评估。距离感应随时可以关闭；手动控制始终可用。

### 目光阅读

目光阅读为自愿启用功能，使用 WebGazer.js。开始前需完成五点屏幕校准。完成后，当视线持续停留在阅读区下缘时，阅读区会缓慢向下滚动；若进入基于距离的局部放大，可按 `Esc` 退出。

目光预测会受光线、摄像头位置、眼镜和个体动作影响。因此它是一种实验性的非常规输入，而不是唯一阅读方式。

### 本地运行

1. 双击 `Start Local Server.command`。
2. 第一次运行会自动安装 Node 所需组件。
3. 浏览器会打开 `http://127.0.0.1:4173`。
4. 使用期间请保持 Terminal 窗口开启；在该窗口按 `Control-C` 即可停止服务。

服务器仅绑定到 `127.0.0.1`，不会发布到互联网，也不会开放给同一网络中的其他设备。

### 隐私与内容处理

- 摄像头画面只在浏览器内处理；项目不会保存或上传任何图像。
- 校准结果、笔记和高亮保存在当前设备的浏览器储存中。
- 公开网页链接仅由本地服务器为当前会话抓取、提取可读内容。需登录、受版权保护或有付费墙的内容可能无法读取；请下载有权使用的文件后再导入。
- DOC/DOCX 仅在本地服务器的转换请求中处理，不会建立文件存档。
- PDF 在浏览器中渲染；项目不会另行创建 PDF 数据库。

### 技术栈

- HTML、CSS、原生 JavaScript
- Node.js + Express 本地服务器
- [Mozilla Readability](https://github.com/mozilla/readability)：公开网页正文提取
- [Mammoth](https://github.com/mwilliamson/mammoth.js)：DOCX；[Word Extractor](https://www.npmjs.com/package/word-extractor)：DOC
- [PDF.js](https://mozilla.github.io/pdf.js/)：浏览器 PDF 渲染
- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision)：人脸与手部关键点
- [WebGazer.js](https://webgazer.cs.brown.edu/)：实验性目光交互

### 研究语境与限制

本项目参考了空间距离交互（proxemic interaction）、平静技术（calm technology）和具身认知（embodied cognition）。它不假设存在适用于所有人的最佳屏幕距离：舒适度会随读者、文字大小、屏幕设置与姿势而变化。因此，校准的核心是让读者定义自己的范围。

- [OSHA 电脑工作站显示器建议](https://www.osha.gov/etools/computer-workstations/components/monitors)
- [Rempel 等人（2007）](https://pubmed.ncbi.nlm.nih.gov/17915601/)
- [Jaschinski（2002）](https://pubmed.ncbi.nlm.nih.gov/11913842/)

这是一个课程原型，并非临床人体工学工具。摄像头、手势与目光识别会受设备和光线条件影响；当识别不稳定、不准确或不想使用时，请直接使用页面上的手动控制。若在课程项目之外发布，请先确认第三方组件的许可，尤其是 WebGazer 的 GPLv3 许可。
