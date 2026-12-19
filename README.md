# 冬日照相馆 · 圣诞帽头像

**[打开网页版，直接试戴](https://runxiw5-crypto.github.io/santa-hat-skill/)**　·　[查看 Codex Skill](skills/santa-hat/SKILL.md)

给照片、动漫头像和宠物插画戴一顶红白绒帽，保留原画幅，导出不带水印的 PNG。

## 发给朋友

把上面的网页链接发给朋友就能用。选一张 JPG、PNG 或 WebP，也可以在电脑上拖入或粘贴。网页会在设备上检测正脸并试戴。没检测到时会在右上角斜戴一顶，侧脸、插画和宠物可能需要自己拖到头顶。可调大小、角度和镜像，合照可以加帽或移除多余的帽子。

- 电脑点击「保存头像」下载。触屏设备可在弹出的成图上长按保存，内置浏览器不支持时可换系统浏览器。
- 网页一次处理一张静态图片，最多 16,777,216 像素，最长边 8192 像素。浏览器解码和色彩管理可能带来轻微差异。
- 网页在浏览器中合成。页面资源来自此仓库，不上传所选照片，不将照片写入本地存储。「分享工具」仅分享网址。

## 在 Codex 中用

把这句话发给装有技能安装器的 Codex。

> 请使用 $skill-installer 从 https://github.com/runxiw5-crypto/santa-hat-skill/tree/main/skills/santa-hat 安装 santa-hat。

也可以下载仓库，将完整的 `skills/santa-hat` 文件夹复制到 `$CODEX_HOME/skills/`，未设置时放到 `~/.codex/skills/`。重启 Codex 后新开对话，选中 **圣诞帽头像** 或输入 `$santa-hat`，附上照片。当前任务内继续发图片即可。新对话中只上传图片时，请先选中技能，避免与其他图片任务混淆。

Codex 会通过视觉判断每张图的帽子位置，调用本地脚本合成并返回成图。可一次附多张，也可以说「毛球朝左」「再小一点」「每个人都戴一顶」。上传到 Codex 的附件由当前 Codex 服务处理，合成脚本不发送照片。

## 在本地开发

网页无需构建。从仓库根目录执行 `python -m http.server 8000 --bind 127.0.0.1`，打开 http://127.0.0.1:8000/ 。

脚本需要 Node.js 22.12+ 和 sharp。自带 sharp 的 Codex 环境可直接运行。其他环境在仓库根目录执行以下命令。

```sh
npm ci --prefix skills/santa-hat
node --test tests/compose.test.cjs
node skills/santa-hat/scripts/compose.cjs kitten.webp preview.png "0.565,0.31,0.469,15,0"
```

每组参数依次表示帽檐中心横坐标占图宽比例、纵坐标占图高比例、帽檐宽占图宽比例、顺时针角度和镜像开关。多顶帽子可追加多组参数。命令行工具按坐标合成，不自行分析图片，拒绝覆盖已有文件。支持不超过 5000 万像素的静态图片。

## 素材与组件

- 帽子贴图和示例小猫由 OpenAI 图像生成工具生成。示例不含用户照片。
- 网页使用 [pico.js](https://github.com/tehnokv/picojs) 和 [facefinder](https://github.com/nenadmarkus/pico/tree/master/bench/cascades) 在浏览器中定位正脸，见 [MIT 许可](vendor/pico-LICENSE.txt)。
- 网页嵌入 [Lucide](https://lucide.dev/) 图标和 Tailwind CSS 工具类，见 [Lucide 许可](vendor/lucide-LICENSE.txt) 和 [Tailwind 许可](vendor/tailwind-LICENSE.txt)。
