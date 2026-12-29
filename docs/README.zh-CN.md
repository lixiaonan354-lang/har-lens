# HAR Lens 中文使用指南

HAR Lens 帮你看清一次网页加载中，每个请求的时间花在哪里。你可以打开自己的网络记录，也可以直接试用内置示例。所有分析都在当前浏览器完成。

**[在线打开 HAR Lens](https://lixiaonan354-lang.github.io/har-lens/)** · [新手图解](https://lixiaonan354-lang.github.io/har-lens/?guide=1) · [四步导览](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [请求对比](https://lixiaonan354-lang.github.io/har-lens/?demo=compare) · [版本对比](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)

[返回项目首页](../README.md) · [下载离线版和演示录像](https://github.com/lixiaonan354-lang/har-lens/releases) · [查看对比报告](examples/comparison.md)

[49 秒手机手势演示](media/HAR-Lens-mobile.mp4) · [60 秒中文演示](media/har-lens-demo.mp4) · [练习文件参考答案](examples/practice.zh-CN.md)

## 第一次用，先试这 3 步

1. 打开 [HAR Lens](https://lixiaonan354-lang.github.io/har-lens/)。如果需要离线使用，可在电脑浏览器里打开下载好的 `HAR-Lens.html`。点右上角的地球图标，选择「简体中文」。
2. 点「新手图解」→「下载练习文件」。浏览器会保存一个名为 `har-lens-practice.har` 的小文件。它只含 6 条模拟请求。
3. 在图解里选「已有文件」，按提示找到刚才的文件。点「下一步」→「浏览文件」，选中它。看到概览显示 **6 条请求**，就说明导入成功。

打开「瀑布图」，点 `products`。这条请求等待响应花了 **840 毫秒**。每一行对应一个请求，点开能看到排队、连接、等待和下载分别用了多久。

想练习比较两个版本，可以下载并解压 `HAR-Lens-Starter.zip`。在「版本对比」里，基准版本选 `har-lens-practice.har`，目标版本选 `har-lens-practice-slower.har`。找出哪个请求变慢了 200 毫秒，再对照压缩包里的 Markdown 报告核对。

<p>
  <img src="images/zh-find.png" width="31%" alt="在下载项里搜索 .har，找到练习文件" />
  <img src="images/zh-open.png" width="31%" alt="轻触浏览文件，打开录制记录" />
  <img src="images/zh-practice.png" width="31%" alt="products 等待响应 840 毫秒，占总时间的 96%" />
</p>

## 从哪里得到自己的 .har 文件

HAR 是浏览器保存的一份网络活动记录。它可以包含网址、请求头和网页内容。请只录制有权调试的页面。

1. 在电脑上打开要检查的网页。Chrome 或 Edge 按 F12，Mac 按 ⌥⌘I，再选「网络 / Network」。看不到该标签时，点工具栏末尾的双箭头。
2. 保持面板打开，刷新网页，重做一次感觉慢的操作。等请求列表稳定后，点网络工具栏的[向下箭头](images/zh-export.png)。有选项时，选「导出 HAR（已清理）」。保存到「下载」。
3. 回到 HAR Lens，点「浏览文件」或把该文件拖进页面。打开文件后可以看到请求数、传输量和时间分布。页面不会把文件上传到服务器。

使用 Firefox 或 Mac 版 Safari 时，在「新手图解」中更换浏览器，对照图中标出的控件操作。

**找不到文件时**，在 Windows 文件资源管理器或 Mac 访达的「下载」里搜 `.har`。iPhone 或 iPad 打开「文件」→「浏览」，在 iCloud 云盘或「我的 iPhone / iPad」里的「下载项」查找。安卓手机可在文件管理器的「下载」中搜索。手机浏览器通常无法直接导出 HAR，可以先在电脑录制，再通过受信任的方式传到手机。

## 想直接看项目能做什么

- **[功能导览](https://lixiaonan354-lang.github.io/har-lens/?tour=1)**带你看解析、瀑布图、诊断和版本对比。退出时会回到你刚刚在看的数据。
- **诊断**里选择 v1 示例和「标准」，再点「应用全部快速优化」。当前 36 分，模拟后 57 分，预计少传输 2.03 MB。这是按规则推算的结果，实际效果要改完配置再录一次。
- **[对比 v1 和 v2](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)** 能看到整个页面的请求跨度从 4.71 秒缩短到 2.25 秒。点开红色的 `reviews`，可以看到等待首字节增加了 184 毫秒，排队减少了 12 毫秒，所以这个接口总共慢了 172 毫秒。下一步可以去检查服务端耗时和缓存命中率。

## 比较同一份录制里的两条请求

打开[请求对比示例](https://lixiaonan354-lang.github.io/har-lens/?demo=compare)。大图用了 3.81 秒，推荐接口用了 2.05 秒。看「下载」这一行，接口省下 2.99 秒。再看 TTFB，也就是等到第一个字节的时间，接口反而多等了 1.22 秒。两个请求的慢点不同。

[![同一份录制中，图片与推荐接口的各阶段耗时和差值](images/zh-compare.png)](https://lixiaonan354-lang.github.io/har-lens/?demo=compare)

用自己的文件时，在「瀑布图」点一条请求，点「对比」固定为 A。再点另一行选 B，也可以按路径、域名或 `#编号` 搜索。点交换按钮可对调 A 和 B。点 B 的名称可以重选。差值按 B 减 A 计算。复制对比结果只会带上指标名称和数值。

## 手势与离线使用

从屏幕左边缘向右拖动可展开侧栏，也可以点左上角菜单。长按标签后拖动可调整顺序。双指缩放瀑布图，双击复位。在设置里可以减少动态效果。

竖屏下点开请求，详情上方仍可滚动列表。向上拖动短横条查看全部指标。向下拖一次回到半屏，再拖一次关闭。也可以直接点「展开」「收起」或关闭按钮。对比时在上方列表点另一行，就能换掉 B。

在 iPhone 或 iPad 上，用 Safari 打开 [HAR Lens](https://lixiaonan354-lang.github.io/har-lens/)，点「分享」→「添加到主屏幕」。首次从图标启动时保持联网，打开「离线使用」并按提示保存。iOS 的文件预览器可能不执行本地 HTML 中的脚本，推荐使用网页。桌面端可以直接用离线 HTML。

## 一万条请求的实测结果

桌面 Chromium 在 1440 × 900、DPR 1 的窗口中，用内置的 10,000 条请求预热一次，再测五轮。虚拟列表最多挂载 35 行，抽查的 900 帧均覆盖可见区域，滚动帧率中位数为 58.38 fps。Worker 解析与索引的中位耗时为 556.8 毫秒。设备和录制内容不同，结果会变化。

[查看原始记录](benchmarks.json) · [测试方法和复现命令](BENCHMARKS.md) · [设计取舍](DECISIONS.md)

## 分享前请检查

优先使用浏览器提供的脱敏导出。隐私保护会隐藏常见凭据和敏感参数，无法识别所有自定义字段。原始 HAR 可能仍有登录信息和响应正文，请勿提交到公开仓库。只分享你检查过的报告。报告会去掉请求头、查询参数和正文，仍可能包含域名、路径和业务编号。

离线使用只缓存程序文件。历史记录需要单独开启，最多保留 5 份脱敏快照。清除浏览器站点数据可能同时删除这两类本地数据。
