import type { Translate } from '../../i18n/locale'
import type { Advice } from './advisor'
import { profiles, type Sensitivity } from './rules/profiles'
import type { Finding } from './types'

// Format the same rule evidence for the UI and exported report without rerunning any rules.
export function findingText(f: Finding, sensitivity: Sensitivity, tr?: Translate): Finding {
  if (tr?.language !== 'zh-CN') return f
  const b = profiles[sensitivity]
  const title = tr.label(f.title)
  function text(label: string, explanation: string, recommendation: string): Finding {
    return { ...f, title, impact: { ...f.impact, label }, explanation, recommendation }
  }
  switch (f.id) {
    case 'high-ttfb':
      return text(
        '超过 ' + b.waitMs + ' ms 阈值的累计等待时间',
        '请求发出后，等待首字节超过 ' +
          b.waitMs +
          ' ms。DNS、TCP 和 TLS 分开计算，网络延迟也可能影响等待时间。',
        '从服务器日志追踪最慢的接口，检查数据库查询。对于可共享的响应，再评估是否适合缓存。',
      )
    case 'missing-compression':
      return text(
        '预计可减少的传输量',
        '超过 1 KB 的文本响应未使用 gzip、Brotli 或 Zstandard。估算假设编码后的正文可缩小 60%。',
        '在源站或 CDN 开启 Brotli 或 gzip。发布后检查 Content-Encoding 和 Vary: Accept-Encoding。',
      )
    case 'oversized':
      return text(
        '超出资源预算的传输量',
        '图片传输量超过 ' + b.imageKiB + ' KiB，或 JS、CSS 资源超过 ' + b.bundleKiB + ' KiB。',
        '按实际显示尺寸缩放大图并转换为 WebP 或 AVIF。将特定路由的代码从首屏包中拆出。',
      )
    case 'static-caching':
      return text(
        '缓存策略偏弱的资源体积',
        '资源要求重新验证、未明确缓存时长，或文件名带构建哈希但缓存时间短于 ' +
          b.hashedTtlSeconds / 3600 +
          ' 小时。私有资源可能需要这样的策略。',
        '带内容哈希的公共资源可设置 Cache-Control: public, max-age=31536000, immutable。未版本化的资源应保持较短的缓存时间。',
      )
    case 'duplicate':
      return text(
        '重复传输量',
        '这些成功的 GET 或 HEAD 请求与之前的请求方法和 URL 相同。这里只列出重复项。参数脱敏、轮询和主动刷新都可能造成误判。',
        '检查请求发起方。返回内容完全相同时，复用进行中的 Promise 或仍然有效的响应。',
      )
    case 'errors':
      return text(
        '失败',
        '请求返回了 4xx、5xx 或没有 HTTP 状态码。状态码 0 也可能表示请求被取消。',
        '核对资源路径和服务器日志。在添加重试逻辑之前，先确认是否为主动取消。',
      )
    case 'render-blocking':
      return text(
        '累计请求耗时',
        '录制工具将这些脚本或样式标为阻塞渲染。各请求可以重叠，累计时间无法直接预测渲染延迟。',
        '延后执行非关键脚本，只内联首屏需要的 CSS。使用浏览器性能录制验证结果。',
      )
    case 'overhead':
      return text(
        '需要检查',
        '握手超过 ' +
          b.handshakeMs +
          ' ms、跨域请求重复执行 DNS 解析或 TLS 握手，或 HTTP/1.1 请求至少有 6 条且占比达到 25%。',
        '检查服务端是否支持 HTTP/2 或 HTTP/3。复用连接，只预连接首屏必需的第三方来源。',
      )
    default:
      return f
  }
}

function context(advice: Advice) {
  const { assetPath, cdn, hero, waitMs, setupMs } = advice.evidence ?? {}
  const edge = cdn === 'a caching edge' ? '边缘节点' : cdn
  switch (advice.action) {
    case 'Compress text responses':
      return (
        (assetPath ? '先检查 ' + assetPath + '。' : '') +
        (edge ? '核对 ' + edge + ' 上的压缩和缓存键配置。' : '') +
        '仅压缩公开文本。包含密钥的响应请单独处理。'
      )
    case 'Review static cache boundaries':
      return '私有或带签名的资源需单独检查。请保持共享缓存关闭。'
    case 'Cache versioned files':
    case 'Revalidate mutable assets':
      return (
        (edge ? '检查 ' + edge + ' 的缓存有效期。' : '') +
        (advice.action === 'Cache versioned files'
          ? '使用 immutable 之前，先确认每次内容变化时文件名哈希也会改变。'
          : '') +
        '示例仅适用于公开文件，保留现有路由和安全响应头。'
      )
    case 'Resize and encode large images':
      return (
        '先生成 AVIF 和 WebP 图片，填写有意义的替代文字和实际尺寸。' +
        (hero
          ? '这可能是首屏主图，应立即加载，仅在屏幕外的图片上启用懒加载。'
          : '只对首屏以外的图片使用懒加载，确保 LCP 图片立即加载。')
      )
    case 'Reduce the largest transfer':
      return '在浏览器的 Coverage 面板查看代码利用率，对比冷启动传输量。'
    case 'Reuse connections':
      return '确认客户端与源站协商的 HTTP 协议版本。'
    case 'Warm up slow origins':
      return '仅预连接可信、首屏必需的来源。凭据模式应与实际请求保持一致。'
    case 'Trace the slowest API':
    case 'Trace server wait':
      return waitMs === undefined
        ? '检查服务器链路追踪。'
        : '最慢的请求在建立连接时花了 ' +
            setupMs +
            ' ms，随后等待响应 ' +
            waitMs +
            ' ms。变更缓存策略前请先检查后端链路。'
    case 'Defer noncritical scripts':
      return '修改原有的普通脚本标签，保留完整性校验、nonce 和执行顺序，避免重复加载。'
    case 'Trim critical CSS':
      return '用浏览器的渲染记录验证关键路径。'
    case 'Share concurrent reads':
      return '每个用户会话单独维护一份映射，只合并完全相同的 GET 请求。区分轮询、身份认证和请求选项。'
    case 'Investigate failed requests':
      return '重试之前，先确认哪些失败影响了用户。'
    default:
      return advice.context
  }
}

export function adviceText(advice: Advice, tr?: Translate): Advice {
  if (tr?.language !== 'zh-CN') return advice
  return { ...advice, action: tr.label(advice.action), context: context(advice) }
}
