import { polityKey } from './polity'
import { periodAt } from './calendar'
// Original visual identities for the atlas, keyed by polity rather than map colour.
export const emblems: Record<string, { file: string; motif: string }> = {
  夏: { file: 'xia', motif: '山川疏流' },
  商: { file: 'shang', motif: '饕餮' },
  西周: { file: 'zhou', motif: '双耳鼎' },
  晋国: { file: 'jin-state', motif: '编钟' },
  齐国: { file: 'qi', motif: '鱼跃东海' },
  秦国: { file: 'qin-state', motif: '玄鸟' },
  楚国: { file: 'chu', motif: '丹凤回首' },
  燕国: { file: 'yan', motif: '剪尾燕' },
  赵国: { file: 'zhao', motif: '乘风轮' },
  魏国: { file: 'wei-state', motif: '河山双阙' },
  韩国: { file: 'han-state', motif: '层台' },
  秦朝: { file: 'qin', motif: '一统玺' },
  西楚: { file: 'xichu', motif: '重瞳' },
  西汉: { file: 'han-west', motif: '云气玉璧' },
  新朝: { file: 'xin', motif: '泉币' },
  东汉: { file: 'han-east', motif: '望阙' },
  曹魏: { file: 'cao', motif: '铜雀台' },
  蜀汉: { file: 'shu', motif: '卧龙羽扇' },
  孙吴: { file: 'wu', motif: '江上帆船' },
  西晋: { file: 'jin-west', motif: '云头如意' },
  东晋: { file: 'jin-east', motif: '竹影' },
  北魏: { file: 'wei-north', motif: '莲华' },
  南梁: { file: 'liang', motif: '梵刹' },
  北齐: { file: 'qi-north', motif: '群峰' },
  北周: { file: 'zhou-north', motif: '日照关山' },
  隋: { file: 'sui', motif: '长桥水月' },
  唐: { file: 'tang', motif: '宝相花' },
  武周: { file: 'wu-zhou', motif: '日月当空' },
  吴越: { file: 'wuyue', motif: '钱塘潮' },
  南唐: { file: 'southern-tang', motif: '残月梧桐' },
  北宋: { file: 'song-north', motif: '汴河画卷' },
  辽: { file: 'liao', motif: '海东青' },
  西夏: { file: 'xia-west', motif: '贺兰高塔' },
  南宋: { file: 'song-south', motif: '疏影梅枝' },
  金: { file: 'jurchen-jin', motif: '双鱼' },
  元: { file: 'yuan', motif: '朔风骏马' },
  明: { file: 'ming', motif: '日月凌云' },
  清: { file: 'qing', motif: '海水江崖' },
  南齐: { file: 'qi-south', motif: '双莲' },
  陈: { file: 'chen', motif: '江陵水纹' },
  前赵: { file: 'zhao-early', motif: '连山弓' },
  刘宋: { file: 'liu-song', motif: '江帆' },
  西魏: { file: 'wei-west', motif: '双翼' },
  东魏: { file: 'wei-east', motif: '朝阳' },
  西梁: { file: 'liang-west', motif: '叠檐' },
  后梁: { file: 'later-liang', motif: '城堞' },
  后唐: { file: 'later-tang', motif: '羽箭' },
  后晋: { file: 'later-jin', motif: '连拱' },
  后汉: { file: 'later-han', motif: '四方星' },
  后周: { file: 'later-zhou', motif: '圜丘' },
  大蒙古国: { file: 'mongol', motif: '长弓' },
  中华民国: { file: 'republic', motif: '梅花朝阳' },
  中华人民共和国: { file: 'prc', motif: '城楼新曙' },
}
export function periodEmblem(y: number) {
  const name = periodAt(y).name
  switch (name) {
    case '春秋':
      return '齐国'
    case '战国':
      return '秦国'
    case '秦':
      return y >= -206 ? '西楚' : '秦朝'
    case '西汉':
      return y >= 9 && y < 24 ? '新朝' : '西汉'
    case '三国':
      return y >= 265 ? '西晋' : '曹魏'
    case '东晋十六国':
      return '东晋'
    case '南北朝':
      return y < 534 ? '北魏' : y < 554 ? '南梁' : y < 557 ? '北齐' : '北周'
    case '唐':
      return y >= 690 && y < 705 ? '武周' : '唐'
    case '五代十国':
      return '吴越'
    case '新中国':
      return '中华人民共和国'
    default:
      return name
  }
}

export function polityEmblem(name: string, period: string) {
  const key = polityKey(name, period)
  return emblems[key] ? key : null
}
export function emblemSrc(name: string) {
  return 'assets/emblems/' + emblems[name].file + '.svg'
}
