/**
 * 手机预览启动器（给非程序员用的）
 *
 * 做三件事：
 *   1. 启动开发服务器，并允许局域网访问（端口被占时自动换一个）
 *   2. 从服务器输出里读出真实地址，免得你去翻 ipconfig
 *   3. 弹出一个网页，上面有二维码 —— 手机扫码直接打开
 *
 * 用法：双击项目根目录的「启动手机预览.bat」
 * 停止：在这个黑窗口里按 Ctrl + C
 */

import { spawn, exec } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import QRCode from 'qrcode'

const NO_OPEN = process.argv.includes('--no-open')
const root = path.resolve(import.meta.dirname, '..')

/* 去掉终端颜色控制符，方便从输出里读地址 */
const stripAnsi = (s) => s.replace(/\u001b\[[0-9;]*m/g, '')

/* 本机在 Wi-Fi 里的地址（仅在服务器没报出 Network 地址时兜底用） */
function lanAddresses() {
  const list = []
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const net of nets ?? []) {
      if (net.family !== 'IPv4' || net.internal || net.address.startsWith('169.254.')) continue
      list.push(net.address)
    }
  }
  return list.sort((a, b) =>
    (a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : 2) -
    (b.startsWith('192.168.') ? 0 : b.startsWith('10.') ? 1 : 2),
  )
}

function wifiName() {
  return new Promise((resolve) => {
    exec('netsh wlan show interfaces', { windowsHide: true }, (err, stdout) => {
      if (err || !stdout) return resolve('')
      const m = stdout.match(/SSID\s*:\s*(.+)/i)
      resolve(m ? m[1].trim() : '')
    })
  })
}

console.log('')
console.log('  ┌────────────────────────────────────────────┐')
console.log('  │   Mi Español · 手机预览                    │')
console.log('  └────────────────────────────────────────────┘')
console.log('')
console.log('   正在启动服务器，请稍等…')

const vite = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vite', '--host'],
  { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' },
)

/* 等 Vite 把地址打印出来 */
let capturedText = ''
const address = await new Promise((resolve) => {
  let buffer = ''
  const finish = (value) => resolve(value)

  const onData = (chunk) => {
    const text = stripAnsi(chunk.toString())
    buffer += text
    capturedText += text
    // 把 Vite 自己的提示原样转给用户，出错时能看到原因
    process.stdout.write(chunk)
    const m = buffer.match(/Network:\s+(https?:\/\/\S+)/)
    if (m) finish(m[1].replace(/\/+$/, ''))
    else if (/Local:\s+(https?:\/\/\S+)/.test(buffer) && !m) {
      // 只绑到本机的情况（极少见），用本机地址兜底
      finish(buffer.match(/Local:\s+(https?:\/\/\S+)/)[1].replace(/\/+$/, ''))
    }
  }

  vite.stdout.on('data', onData)
  vite.stderr.on('data', onData)
  vite.on('exit', () => finish(''))

  setTimeout(() => finish(''), 30000)
})

if (!address) {
  if (capturedText.includes('another Vite dev process')) {
    console.log('')
    console.log('   ⚠ 已经有一个预览在运行了。')
    console.log('     去找那个还开着的黑色窗口，用完再开新的；')
    console.log('     找不到就把所有黑窗口关掉，重新双击本文件。')
  } else if (/EADDRINUSE/.test(capturedText)) {
    console.log('')
    console.log('   ⚠ 端口被别的程序占用了。等一会儿重试，或重启电脑后再试。')
  } else {
    console.log('')
    console.log('   启动失败或超时。上面如果有红色报错，按提示处理；也可以先跑 npm install。')
  }
  vite.kill()
  process.exit(1)
}

const ssid = await wifiName()
const fallbackIp = lanAddresses()[0]
const shown = address.includes('localhost') && fallbackIp
  ? `http://${fallbackIp}:${new URL(address).port}/`
  : address + '/'

console.log('')
console.log('  ────────────────────────────────────────────')
console.log(`   iPhone 打开： ${shown}`)
if (ssid) console.log(`   手机 Wi-Fi 要连： ${ssid}`)
console.log('  ────────────────────────────────────────────')

/* 生成二维码页面并打开 */
try {
  const qr = await QRCode.toDataURL(shown, {
    width: 420,
    margin: 1,
    color: { dark: '#34231a', light: '#ffffff' },
  })

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>用 iPhone 打开 Mi Español</title>
<style>
  :root { color-scheme: light; }
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
         background:#fbf4e9; color:#34231a;
         font-family:-apple-system,"Segoe UI","Microsoft YaHei",sans-serif; }
  .card { background:#fff; border:1px solid #eddcc6; border-radius:20px; padding:32px 40px 28px;
          box-shadow:0 20px 50px -30px rgba(96,62,34,.5); text-align:center; max-width:520px; }
  h1 { margin:0 0 4px; font-family:Georgia,serif; font-size:26px; color:#c0392b; }
  .sub { margin:0 0 20px; font-size:13px; color:#8f7763; }
  img { width:290px; height:290px; display:block; margin:0 auto; border-radius:12px; }
  .url { margin:18px 0 4px; font-size:18px; font-weight:600; letter-spacing:.02em;
         padding:10px 14px; background:#fff8ed; border:1px dashed #eddcc6; border-radius:10px;
         user-select:all; }
  .tip { margin:16px 0 0; font-size:12.5px; line-height:1.95; color:#6e5748; text-align:left; }
  .tip b { color:#c0392b; }
  code { background:#fbf0e2; padding:1px 5px; border-radius:4px; font-size:12px; }
</style>
</head>
<body>
  <div class="card">
    <h1>Mi Español</h1>
    <p class="sub">用 iPhone 相机扫这个码，直接打开</p>
    <img src="${qr}" alt="二维码">
    <div class="url">${shown}</div>
    <div class="tip">
      <b>1.</b> iPhone 相机对准二维码，点弹出的链接<br>
      <b>2.</b> 手机 Wi-Fi 必须和电脑是同一个${ssid ? `：<code>${ssid}</code>` : ''}<br>
      <b>3.</b> 打不开就先看启动窗口是不是还开着（关了就等于停服）
    </div>
  </div>
</body>
</html>`

  // 放在系统临时目录，不污染项目、也不会被 Vite 热重载
  const file = path.join(os.tmpdir(), 'mi-espanol-手机预览.html')
  await writeFile(file, html, 'utf8')
  console.log(`   已生成二维码页面：${file}`)

  if (!NO_OPEN && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', file], { detached: true, stdio: 'ignore' }).unref()
    console.log('   已在浏览器打开，扫码即可。')
  }
} catch (e) {
  console.log('   二维码生成失败，手动输入上面的地址也行：' + e.message)
}

console.log('')
console.log('   保持这个窗口开着，手机才能访问；用完按 Ctrl + C 停止。')
console.log('')

vite.on('exit', (code) => process.exit(code ?? 0))
process.on('SIGINT', () => {
  vite.kill()
  console.log('\n   已停止。')
  process.exit(0)
})
