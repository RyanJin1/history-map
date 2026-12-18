import { clamp } from '../domain/types'
import { icon } from '../features/icons'

export function description(a, phase) {
  const details = {
    曹魏: '曹丕于 220 年称帝，定都洛阳。265 年，司马炎代魏建晋。',
    蜀汉: '221 年刘备在成都称帝，国号汉。263 年魏军入蜀，刘禅降魏。',
    孙吴: '孙权先受封吴王，229 年称帝。280 年晋军攻入建业，孙皓降晋。',
  }

  return (phase.key === 'sanguo' && details[a.name]) || phase.desc
}
export function showInfo(popup, { title, lines }, x, y, clearPopup, footer, canvas) {
  const width = canvas.clientWidth
  popup.innerHTML = '<button aria-label="关闭">' + icon('close', 17) + '</button><strong></strong><p></p>'
  popup.querySelector('strong').textContent = title
  const p = popup.querySelector('p')
  lines.forEach((line, i) => {
    if (i) p.append(document.createElement('br'))
    p.append(line)
  })
  popup.hidden = false
  popup.querySelector('button').onclick = clearPopup
  const maxY =
    footer.getBoundingClientRect().top - canvas.getBoundingClientRect().top - popup.offsetHeight - 14
  let left = x + 16,
    top = y - popup.offsetHeight / 2
  if (left + popup.offsetWidth > width - 10) {
    if (x >= popup.offsetWidth + 26) left = x - popup.offsetWidth - 16
    else top = y + 26 <= maxY ? y + 26 : y - popup.offsetHeight - 26
  }
  popup.style.left = clamp(left, 10, width - popup.offsetWidth - 10) + 'px'
  popup.style.top = clamp(top, 10, maxY) + 'px'
}
