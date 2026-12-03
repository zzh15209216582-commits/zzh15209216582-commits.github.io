/**
 * Mi Español —— 首页
 *
 * 结构：顶部品牌栏 → 提示 → 按分组排列的单词卡 → 页脚
 * 交互：点卡片播放发音并展开；点喇叭只发音；展开后详情里可再次播放
 */

import { useMemo, useState } from 'react'
import { groups, words } from './data/words.js'
import WordCard from './components/WordCard.jsx'
import { useSpeech } from './hooks/useSpeech.js'

export default function App() {
  // 当前展开的单词 id，同时只展开一张卡，避免页面过长
  const [openId, setOpenId] = useState(null)
  const { speak, speakingKey, supported } = useSpeech()

  // 把单词按分组排好；空分组会自动跳过
  const sections = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          items: words.filter((word) => word.group === group.id),
        }))
        .filter((group) => group.items.length > 0),
    [],
  )

  /**
   * 点卡片主体：先发音，再展开。
   * 注意 speak 必须在这里"同步"调用 —— 它处在用户点击的调用栈里，
   * iPhone 只认这种播放请求；放到定时器或渲染回调里就会被拒绝。
   */
  function handleToggle(item) {
    if (openId === item.id) {
      setOpenId(null) // 已经展开 → 收起，不重复发音
      return
    }
    speak(item.word, item.id)
    setOpenId(item.id)
  }

  // 点喇叭：只读一遍，不改变展开状态
  function handleSpeak(item) {
    speak(item.word, item.id)
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <div>
            <h1 className="brand-title">Mi Español</h1>
            <p className="brand-sub">西班牙语 · 每天记一点</p>
          </div>
          <div className="brand-stat" aria-label={`共 ${words.length} 个单词`}>
            <strong>{words.length}</strong>
            <span>palabras</span>
          </div>
        </div>
      </header>

      <main className="app-main">
        <p className="hint">点单词听发音并展开，点喇叭只播放</p>

        {!supported && (
          <p className="notice">
            当前浏览器不支持语音合成，听不到发音。请用 iPhone 的 Safari，或新版 Chrome / Edge 打开。
          </p>
        )}

        {sections.map((section) => (
          <section className="group" key={section.id}>
            <div className="group-head">
              <h2 className="group-title">{section.title}</h2>
              <span className="group-sub">{section.titleEs}</span>
              <span className="group-count">{section.items.length}</span>
            </div>

            <div className="group-list">
              {section.items.map((item) => (
                <WordCard
                  key={item.id}
                  item={item}
                  open={openId === item.id}
                  playing={speakingKey === item.id}
                  onToggle={() => handleToggle(item)}
                  onSpeak={() => handleSpeak(item)}
                />
              ))}
            </div>
          </section>
        ))}
      </main>

      <footer className="app-footer">
        <p>{groups.length} 个分组 · 语速 0.375× · 数据存本机</p>
        <p className="footer-es">Un poco cada día.</p>
      </footer>
    </div>
  )
}
