<a name="on-the-beat"></a>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/hero-zh-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/hero-zh-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/hero-zh-dark.webp"><img src=".github/images/hero-zh-light.webp" width="880" alt="On The Beat。在演出现场和陌生人搭上话，然后它就退到一边。一个只管一晚、一个场地的手机应用，想戴手环也可以，为昆士兰大学的 DECO3500 课程做的。图里有两个手机界面：等着选中的 SAY HI 卡片，以及表示打招呼的蓝色屏幕，附近还有一个人也在打招呼。"></picture>

<a href="https://onthebeat.lewisdong.com"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-app-zh-dark.webp"><img src=".github/images/btn-app-zh-light.webp" height="44" alt="打开应用"></picture></a> <a href="https://github.com/LewisSwan24/on-the-beat/wiki"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-wiki-zh-dark.webp"><img src=".github/images/btn-wiki-zh-light.webp" height="44" alt="看 Wiki"></picture></a> <a href="README.md"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/btn-lang-zh-dark.webp"><img src=".github/images/btn-lang-zh-light.webp" height="44" alt="English"></picture></a>

https://github.com/user-attachments/assets/4881ab35-b553-4f08-b1fe-21d7e0aba578

<details>
<summary>用手机看？竖屏版（9:16）</summary>

https://github.com/user-attachments/assets/285e91b7-d538-46fe-ac64-047810623006

</details>

视频和应用界面都是英文的。

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/cards-zh-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/cards-zh-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/cards-zh-dark.webp"><img src=".github/images/cards-zh-light.webp" width="880" alt="选一张卡片。两个人都说好，才会看到对方的名字和见面的地方。SAY HI：屏幕变成蓝色，意思是打个招呼。FIRST SONG?：猜开场曲，也可以给别人的猜测点赞。LET&#x27;S DANCE!：跳五秒钟，或者摆一个姿势，放到大家共用的舞池里。LET&#x27;S GUESS!：答完今晚的小测验，再和另一个答完的人组队。"></picture>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/meet-zh-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/meet-zh-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/meet-zh-dark.webp"><img src=".github/images/meet-zh-light.webp" width="880" alt="然后找到对方。配对成功的手机和手环会显示同一个两位数号码。这是两场不同配对里的屏幕。手机上写着：你们都说好了，在门口见，找显示 62 的手环或手机。另一场配对的手环上显示 MEET 45。一次见面最多三四个人，碰面前可以用几个字说自己在哪儿，聊完用 LET&#x27;S FINISH 好好结束。"></picture>

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/promises-zh-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/promises-zh-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/promises-zh-dark.webp"><img src=".github/images/promises-zh-light.webp" width="880" alt="四条承诺，由中继服务器来守。没人知道你在哪儿，最多精确到吧台附近这样的区域。两人都同意前，看不到名字和照片。点一下 NOT NOW 就能隐身。有人拒绝，这一晚两人就互相看不到，而且双方都不会收到通知。"></picture>

## 试一试

在两部手机上打开 https://onthebeat.lewisdong.com，不用注册，也不用密码。中继服务器在 Cloudflare 上，有人打开时就会启动。每晚到场地当地时间 06:00 结束。

## 手环

手环用的是 M5StickC Plus，固件也能编译到 M5StickS3。手环不是必需的，只用手机也能玩完整的一晚。

配对时，在手机上输入手环显示的四个字母，再在手环上核对一个数字。配好以后，手环会亮起你选的那张卡片的颜色，跟着现场的节拍闪，按侧键可以换卡片。有人向你招手，手环会提醒你，按住按键或者抬手挥一挥就能回应。见面的时候，手环和对方的手环或手机显示同一个号码，两个手环碰一下，就表示找到对方了。

如果手环附近没有它认识的 Wi-Fi，按住侧键，就能用任意一部手机给它设置网络。要刷的固件都在[发布页](https://github.com/LewisSwan24/on-the-beat/releases)，手环的完整说明见 Wiki 的[手环](https://github.com/LewisSwan24/on-the-beat/wiki/Wristband-zh)一页。

## 给场地用的

- **工作人员页面** `/staff` 给场地自己的员工用，可以收现场的反馈，给每部手机发通知，改演出时间，公布开场曲。
- **海报页面** `/poster/<场地>` 放在墙上或门口的屏幕上，说明这是什么、怎么玩，附一个能进入应用的码，还会实时显示今晚的情况。

一台中继服务器按每个场地约 100 人来规划，这个数字是怎么测出来的，见 [What is not done](docs/not-done.md)（英文）。

<picture><source media="(max-width: 767px) and (prefers-color-scheme: dark)" srcset=".github/images/parts-zh-phone-dark.webp"><source media="(max-width: 767px)" srcset=".github/images/parts-zh-phone-light.webp"><source media="(prefers-color-scheme: dark)" srcset=".github/images/parts-zh-dark.webp"><img src=".github/images/parts-zh-light.webp" width="880" alt="三个部分。手机应用是在浏览器里运行的 React，不用安装。中继服务器是一个 Node 进程，走 WebSocket，保存整晚的数据，守住四条承诺。手环是 M5StickC Plus，显示你的卡片，有人招手时提醒你，还会显示见面号码。"></picture>

## 自己运行

需要 Node 22 或更新版本。

```
npm install
npm start            # 构建，然后在 http://localhost:8790/ 启动中继和应用
npm test             # 构建，然后跑全部测试
npm run dev          # 在 :5178 启动 Vite，用来改应用（旁边再开一个 npm run relay）
npm run tunnel       # 给真手机一个 https 地址（需要先装 cloudflared）
```

手机必须用 https 打开，因为在普通 http 下，浏览器不让用摄像头、屏幕常亮和离线缓存。真手机要用 `npm run tunnel`。场地的时区用 `NIGHT_TZ=Australia/Brisbane` 设置。其余命令、CI、部署和工作人员密码，都在 [docs/running.md](docs/running.md)（英文）。

<details>
<summary><b>全部文档（英文）</b></summary>
<br>

| 文档 | 内容 |
|---|---|
| [docs/how-it-works.md](docs/how-it-works.md) | 四条承诺分别在哪里守住，中继和应用是怎么搭的 |
| [docs/running.md](docs/running.md) | 所有命令、CI、部署和密码 |
| [docs/staff-page.md](docs/staff-page.md) | 工作人员页面、登录和通知 |
| [docs/wristband.md](docs/wristband.md) | 手环固件：配对、招手、见面、定位标记和电源 |
| [docs/wristband-guide.md](docs/wristband-guide.md) | 手环一步步怎么用：开机、Wi-Fi、配对、每个按键、出问题怎么办 |
| [docs/canvas.md](docs/canvas.md) | 这个版本和设计画布有意不同的地方 |
| [docs/abuse-resistance.md](docs/abuse-resistance.md) | 每一项防滥用措施，以及对应的测试 |
| [docs/not-done.md](docs/not-done.md) | 已知的限制和容量数据 |
| [docs/show-night.md](docs/show-night.md)、[docs/rehearsal-night.md](docs/rehearsal-night.md) | 怎么办一场真正的活动，以及事先的彩排 |
| [docs/a2-poster.png](docs/a2-poster.png) | 小组的 A2 海报：调研、两轮测试和设计背后的理论 |

</details>

<details>
<summary><b>代码放在哪里</b></summary>
<br>

这个仓库是能运行的版本和它的全部历史，照着 Claude Design 画布 `On The Beat.dc.html` 做出来，画布本身不在这里。DECO3500 小组仓库（`cimi2232/DECO3500`）的 `prototype/` 下有一份代码副本，用来交课程作业。开发在这里做，再复制过去，从不从这里推送。`pre-push` 钩子会拒绝推到小组账号下的任何远端。Git 不会克隆钩子，所以重新克隆以后，要用 `cp tools/hooks/pre-push .git/hooks/pre-push` 装回去。

| 文件夹 | 里面是什么 |
|---|---|
| `app/` | 手机应用、工作人员页面和海报（React，用 Vite 构建） |
| `relay/` | Node 中继：提供页面，每个场地一个房间，走 WebSocket |
| `firmware/` | 手环固件（PlatformIO） |
| `tests/` | `npm test` 跑的测试 |
| `scripts/`、`tools/` | 密码、活动前的检查、压力测试和 git 钩子 |

</details>

设计过程和伦理考量在 Wiki 里：[Design Process Overview](https://github.com/LewisSwan24/on-the-beat/wiki/Design-Process-Overview) 和 [Ethical Considerations](https://github.com/LewisSwan24/on-the-beat/wiki/Ethical-Considerations)（英文）。发现安全问题，请按 [SECURITY.md](SECURITY.md) 报告。

## 许可证

代码和文档按 [MIT 许可证](LICENSE)开放。来自别处的东西沿用各自的许可证：`app/fonts/` 里的两款字体（说明在 `app/fonts/LICENSE.md`），以及 `vendor/` 里的 `jsqr` 压缩包（Apache-2.0，许可证在压缩包里）。
