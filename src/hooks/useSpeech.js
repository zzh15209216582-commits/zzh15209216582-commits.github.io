/**
 * useSpeech —— 西班牙语发音（浏览器自带语音合成，零成本、不联网）
 *
 * iPhone Safari 的坑，这里一次性处理掉了：
 *   1. 必须在"用户点击"的同一时刻调用 speak()，不能包在 setTimeout / await 后面，
 *      否则 iOS 会静默拒绝播放。所以本文件里没有任何延迟调用。
 *   2. iOS 上连续播放会卡住，每次播放前先 cancel() 掉上一条。
 *   3. iOS 首次查询语音列表可能返回空数组，所以每次播放都重新查询一次，不做缓存。
 *   4. 部分机型的 onend 不回调，这里加了按文本长度估算的超时兜底，避免按钮一直转圈。
 *
 * 音色策略：es-ES（西班牙本土口音）→ es-419（拉美通用）→ es-MX / es-US / es-CO …
 * 一路降级到任意西班牙语，保证只要设备装了西语音色就能出声。
 *
 * 性别策略：语音合成接口不暴露性别字段，只能靠音色名字判断。
 * iOS 的西语音色里，Mónica / Paulina / Helena / Sabina / Marisol / Catalina 是女声，
 * Jorge / Juan / Diego / Enrique 是男声。所以这里用"女声名单优先、男声名单兜底"的方式挑。
 */

import { useCallback, useEffect, useRef, useState } from 'react'

// 语速：1 是正常速度。0.375 = 正常速度的一半稍偏慢（0.75 的一半），适合逐音节跟读。
const SPEECH_RATE = 0.375

// 音色优先级：越靠前越优先
const LANG_PRIORITY = [
  'es-es', // 西班牙本土（卡斯蒂利亚口音）—— 当前首选
  'es-419', // 拉丁美洲通用西语
  'es-mx', // 墨西哥
  'es-us', // 美国西语（拉美口音）
  'es-co', // 哥伦比亚
  'es-ar', // 阿根廷
  'es-cl', // 智利
  'es-pe', // 秘鲁
  'es-ve', // 委内瑞拉
  'es', // 任意西语
]

// 已知的女声音色名（命中即优先）
const FEMALE_NAMES = /m[oó]nica|paulina|helena|sabina|marisol|catalina|luc[ií]a|carmen|soledad|isabel|pen[eé]lope|elena|laura|m[oó]nica|female|mujer/i

// 已知的男声音色名（尽量避免）
const MALE_NAMES = /jorge|juan|diego|carlos|pablo|enrique|javier|and[eé]s|male|hombre/i

/** 把 es_CO / es-co 统一成 es-co */
function normalizeLang(lang) {
  return String(lang || '').replace('_', '-').toLowerCase()
}

/**
 * 从设备已装的语音里挑一个最合适的西语音色。
 * 每次调用都重新读取，避免 iOS 上首次读到空列表后被永久缓存。
 *
 * 规则：先按地区优先级锁定语言，再在同一语言里优先选女声。
 * 这样即使首选语言只有男声，也不会为了"女声"跑到别的口音去。
 */
export function pickSpanishVoice() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null

  let all = []
  try {
    all = window.speechSynthesis.getVoices() || []
  } catch {
    return null
  }
  if (!all.length) return null

  const spanish = all.filter((v) => normalizeLang(v.lang).startsWith('es'))
  if (!spanish.length) return null

  /** 在一组音色里挑女声：女声名单 → 非男声 → 第一个 */
  const preferFemale = (list) => {
    if (!list.length) return null
    const named = list.find((v) => FEMALE_NAMES.test(v.name || ''))
    if (named) return named
    const notMale = list.find((v) => !MALE_NAMES.test(v.name || ''))
    return notMale || list[0]
  }

  // 1) 按地区优先级分组，命中哪一组就在这一组里挑女声
  for (const code of LANG_PRIORITY) {
    const group = spanish.filter((v) => normalizeLang(v.lang) === code)
    const hit = preferFemale(group)
    if (hit) return hit
  }

  // 2) 任意带地区的西语变体（es-XX）
  const withRegion = spanish.filter((v) => normalizeLang(v.lang).includes('-'))
  const regionHit = preferFemale(withRegion)
  if (regionHit) return regionHit

  // 3) 名字里带拉美 / 哥伦比亚字样，或干脆任意西语
  const byName = spanish.filter((v) => /colombia|latino|latam|m[eé]xic|espa[ñn]a|castell/i.test(v.name || ''))
  return preferFemale(byName) || preferFemale(spanish)
}

export function useSpeech() {
  // 一开始就判断设备是否支持语音合成，不在 effect 里改 state（避免多一次渲染）
  const [supported, setSupported] = useState(
    () =>
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function',
  )
  // 正在播放哪一条（存单词 id），用于喇叭图标的播放动画
  const [speakingKey, setSpeakingKey] = useState(null)
  // 每次播放递增，用来判断回调是否属于"当前这次"，防止旧回调清掉新状态
  const tokenRef = useRef(0)
  const timerRef = useRef(null)

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    // 主动触发一次语音列表加载：iOS 上这样后续才能拿到西语音色
    if (supported) {
      try {
        window.speechSynthesis.getVoices()
      } catch {
        /* 忽略：部分浏览器首次调用会抛错，不影响后续播放 */
      }
    }
    return clearTimer
  }, [supported])

  /**
   * 播放一段西语文本。
   * @param {string} text 要读的西语原文
   * @param {string} key  用来标记"谁在播"（一般传单词 id）
   */
  const speak = useCallback(
    (text, key = '__default__') => {
      if (!text) return
      if (typeof window === 'undefined' || !window.speechSynthesis) {
        setSupported(false)
        return
      }

      const synth = window.speechSynthesis
      const token = ++tokenRef.current
      clearTimer()

      try {
        // iOS：先掐掉上一条，否则第二条常常不出声
        synth.cancel()

        const utterance = new window.SpeechSynthesisUtterance(text)
        const voice = pickSpanishVoice()
        if (voice) {
          utterance.voice = voice
          utterance.lang = normalizeLang(voice.lang)
        } else {
          // 没查到音色时，交给系统按语言挑（西班牙本土口音）
          utterance.lang = 'es-ES'
        }
        // 学习场景：语速放到 0.375（正常速度的一半的一半），逐音节跟读
        utterance.rate = SPEECH_RATE
        utterance.pitch = 1
        utterance.volume = 1

        utterance.onstart = () => {
          if (tokenRef.current !== token) return
          setSpeakingKey(key)
          // 兜底：按长度估算最长播放时间，防止 onend 不回调
          clearTimer()
          timerRef.current = setTimeout(
            () => {
              if (tokenRef.current === token) setSpeakingKey(null)
            },
            2200 + text.length * 380,
          )
        }
        utterance.onend = () => {
          if (tokenRef.current !== token) return
          clearTimer()
          setSpeakingKey(null)
        }
        utterance.onerror = () => {
          if (tokenRef.current !== token) return
          clearTimer()
          setSpeakingKey(null)
        }

        synth.speak(utterance)
      } catch {
        clearTimer()
        setSpeakingKey(null)
      }
    },
    [],
  )

  return { speak, speakingKey, supported }
}
