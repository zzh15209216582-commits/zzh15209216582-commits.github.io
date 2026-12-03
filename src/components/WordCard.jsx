/**
 * WordCard —— 一张单词卡
 *
 * 收起状态：西语单词 + 中文释义 + 右侧喇叭按钮
 * 展开状态：额外显示词性、学习说明、例句（西语原文 + 中文翻译）+ 重播按钮
 *
 * 交互约定：
 *   点卡片主体 → 播放发音并展开（已展开则收起，收起时不发音，避免噪音）
 *   点喇叭按钮 → 只发音，不改变展开状态
 */

import { useId } from 'react'
import SpeakerIcon from './SpeakerIcon.jsx'

export default function WordCard({ item, open, playing, onToggle, onSpeak }) {
  const detailId = useId()

  return (
    <article className={`card${open ? ' is-open' : ''}`}>
      <div className="card-row">
        <button
          type="button"
          className="card-main"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={detailId}
        >
          <span className="word">{item.word}</span>
          <span className="meaning">{item.meaning}</span>
        </button>

        <button
          type="button"
          className={`speaker${playing ? ' is-playing' : ''}`}
          onClick={onSpeak}
          aria-label={`播放 ${item.word} 的发音`}
        >
          <span className="speaker-icon">
            <SpeakerIcon size={19} />
          </span>
        </button>
      </div>

      {/* 这里不用 hidden 属性，否则展开动画会被 display:none 打断；
          收起状态由 CSS 控制高度，并屏蔽点击与阅读器 */}
      <div className="card-body" id={detailId} aria-hidden={!open}>
        <div className="card-body-inner">
          <div className="card-detail">
            <span className="pos-chip">{item.pos}</span>

            <section className="detail-block">
              <h3 className="detail-label">
                说明<span className="detail-label-es">Explicación</span>
              </h3>
              <p className="detail-note">{item.note}</p>
            </section>

            <section className="detail-block">
              <h3 className="detail-label">
                例句<span className="detail-label-es">Ejemplo</span>
              </h3>
              <div className="example">
                <p className="example-es">{item.example.es}</p>
                <p className="example-zh">{item.example.zh}</p>
              </div>
            </section>

            <button
              type="button"
              className={`replay${playing ? ' is-playing' : ''}`}
              onClick={onSpeak}
            >
              <SpeakerIcon size={16} />
              再听一次发音
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
