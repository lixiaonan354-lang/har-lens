export const browsers = ['Chrome / Edge', 'Safari (Mac)', 'Firefox'] as const
export const devices = ['Windows', 'Mac', 'iPhone / iPad', 'Android'] as const
export type CaptureBrowser = (typeof browsers)[number]
export type Device = (typeof devices)[number]
export type GuideStep = 'tools' | 'record' | 'export' | 'find' | 'open'
export const captureSteps: readonly GuideStep[] = ['tools', 'record', 'export', 'find', 'open']
export const openSteps: readonly GuideStep[] = ['find', 'open']

export function likelyDevice(ua: string, platform: string, touches: number): Device {
  if (/iPad|iPhone|iPod/i.test(ua) || (/Mac/.test(platform) && touches > 1)) return 'iPhone / iPad'
  if (/Android/i.test(ua)) return 'Android'
  return /Mac/.test(platform) ? 'Mac' : 'Windows'
}
export function likelyBrowser(ua: string): CaptureBrowser {
  if (/Firefox|FxiOS/i.test(ua)) return 'Firefox'
  if (/Safari/i.test(ua) && !/Chrome|CriOS|Edg|Android/i.test(ua)) return 'Safari (Mac)'
  return 'Chrome / Edge'
}

export type Bilingual = (english: string, chinese: string) => string
export interface Lesson {
  title: string
  instruction: string
  tip: string
  figure: string
}

export function lesson(
  step: GuideStep,
  browser: CaptureBrowser,
  device: Device,
  t: Bilingual,
): Lesson {
  const safari = browser === 'Safari (Mac)'
  const firefox = browser === 'Firefox'
  const phone = device === 'iPhone / iPad' || device === 'Android'
  switch (step) {
    case 'tools':
      return {
        title: t('Open the Network panel', '打开网页的「网络」面板'),
        instruction: safari
          ? t(
              'Open the page in Safari on a Mac. Press ⌥ ⌘ I, then choose Network.',
              '在 Mac 的 Safari 中打开要分析的网页，按 ⌥ ⌘ I，再点「网络」（Network）。',
            )
          : t(
              'On a computer, open the page you want to check. Press F12 (⌥ ⌘ I on Mac), then click Network.',
              '在电脑上打开要分析的网页，按 F12（Mac 按 ⌥ ⌘ I），在弹出的面板中点「网络」（Network）。',
            ),
        tip: safari
          ? t(
              'No Develop menu? In Safari Settings → Advanced, turn on features for web developers.',
              '若没有「开发」菜单，请到 Safari 设置 → 高级，启用网页开发者功能。',
            )
          : t(
              'If F12 does nothing, try Ctrl + Shift + I. Look under » for hidden tabs.',
              '按 F12 没反应时试试 Ctrl + Shift + I。看不到「网络」时点 » 展开隐藏的标签。',
            ),
        figure: t(
          'The Network tab is highlighted in a desktop browser’s developer tools.',
          '电脑浏览器的开发者工具中，蓝框标出了「网络」标签。',
        ),
      }
    case 'record':
      return {
        title: t('Reload the page to start a recording', '刷新一次，记录网页请求'),
        instruction: t(
          'Keep Network open. Refresh the webpage, do the action that feels slow, then wait until the rows stop changing.',
          '保持「网络」面板打开，刷新网页，再做一次感觉卡顿的操作。等列表里的请求加载完。',
        ),
        tip:
          safari || firefox
            ? t(
                'No rows? Clear any filters, then reload the page again.',
                '列表为空时，先清空筛选条件，再刷新一次。',
              )
            : t(
                'The record dot should be red. If it’s gray, click it before refreshing.',
                '左侧的录制圆点应为红色。若是灰色，先点一下，再刷新网页。',
              ),
        figure: t(
          'The browser reload icon is highlighted. Rows of requests now appear below Network.',
          '蓝框标出浏览器刷新按钮。刷新后，「网络」下方会出现多条请求。',
        ),
      }
    case 'export':
      return {
        title: t('Save the recording as a .har file', '导出并保存 .har 文件'),
        instruction: firefox
          ? t(
              'Right-click a row, choose Save All As HAR and save it to Downloads.',
              '右键点击任意一行，选「全部另存为 HAR」（Save All As HAR），保存到「下载」文件夹。',
            )
          : safari
            ? t(
                'Click Export in the Network toolbar. Save the .har file to Downloads.',
                '点击「网络」工具栏上的「导出」（Export），把 .har 文件存到「下载」文件夹。',
              )
            : t(
                'Click the down arrow in the Network toolbar. Choose Export HAR (sanitized) if prompted. Save to Downloads.',
                '点击「网络」工具栏的向下箭头。如有选项，选择「导出 HAR（已清理）」，保存到「下载」文件夹。',
              ),
        tip: t(
          'A HAR can include cookies, addresses and private content. Review it before sharing.',
          '即使已清理，HAR 仍可能包含 Cookie、网址和个人信息。分享前请检查。',
        ),
        figure: firefox
          ? t(
              'The row menu highlights Save All As HAR.',
              '请求行的右键菜单中标出了「全部另存为 HAR」。',
            )
          : t(
              'The export control is highlighted in the Network toolbar.',
              '蓝框标出了「网络」工具栏中的导出按钮。',
            ),
      }
    case 'find': {
      const locations: Record<Device, string> = {
        Windows: t(
          'Press Windows + E. Open Downloads in File Explorer, then search for .har and sort by Date modified.',
          '按 Windows + E 打开文件资源管理器，点左侧「下载」。搜索 .har，按修改日期找最新的文件。',
        ),
        Mac: t(
          'Open Finder → Downloads. Search for .har and check the most recent files.',
          '打开「访达」→「下载」。搜索 .har，查看最近保存的文件。',
        ),
        'iPhone / iPad': t(
          'Open Files → Browse. Look in iCloud Drive or On My iPhone/iPad for Downloads. You can also search for .har in Recents.',
          '打开「文件」→「浏览」，在 iCloud 云盘或「我的 iPhone / iPad」中找「下载项」。也可以在「最近项目」中搜索 .har。',
        ),
        Android: t(
          'Open Files or My Files → Downloads. Search for .har or check the most recent items.',
          '打开「文件」或「文件管理」→「下载」。搜索 .har 或查看最近保存的文件。',
        ),
      }
      return {
        title: t('Find your .har file', '找到保存的 .har 文件'),
        instruction: locations[device],
        tip: phone
          ? t(
              'Phone browsers usually cannot export HAR. Save a recording from your computer to Files, or try the practice file below.',
              '手机浏览器通常无法直接导出 HAR。可把电脑录制的文件传到手机并存入「文件」，也可下载下方的练习文件。',
            )
          : t(
              'Can’t find it? Check the browser’s Downloads list and choose Show in folder or Show in Finder.',
              '没找到时，打开浏览器的下载记录，点「在文件夹中显示」或「在访达中显示」。',
            ),
        figure: t(
          'An example search for .har in Downloads with the practice file highlighted.',
          '在下载目录搜索 .har，示例中选中了练习文件。',
        ),
      }
    }
    case 'open':
      return {
        title: t('Open the file in HAR Lens', '在 HAR Lens 中打开文件'),
        instruction: t(
          'Click Browse files below. Choose your .har file and open it. When the file name and request count appear, you’re done.',
          '点下方「浏览文件」，选中刚才的 .har 文件，按提示打开。看到文件名和请求总数，就导入成功了。',
        ),
        tip: t(
          'The file is read on this device. Nothing is uploaded. The practice file contains six requests.',
          '文件只在本机读取，不会上传。练习文件导入后会显示 6 条请求。',
        ),
        figure: t(
          'A file picker points to the imported recording name and a total of six requests.',
          '选中文件后，页面会显示文件名，练习文件的请求总数为 6。',
        ),
      }
  }
}
