// Reused short names and changes in the source labels need explicit identities.
export function polityKey(name: string, period: string) {
  if (period === '秦' && name === '秦') return '秦朝'
  if (period === '西汉' && name === '汉') return '西汉'
  if ((period === '三国' || period === '西晋') && name === '晋') return '西晋'
  if (period === '南北朝' && name === '梁') return '南梁'
  if (period === '北宋' && name === '宋') return '北宋'
  if (name === '南宋（闽广行朝）') return '南宋'
  if (period === '春秋' || period === '战国') return name + '国'
  if (period === '南北朝') return { 齐: '南齐', 宋: '刘宋' }[name] || name
  if (period === '五代十国') return { 吴: '杨吴', 晋: '河东晋' }[name] || name
  if (period === '秦') return { 齐: '秦末齐', 燕: '秦末燕' }[name] || name
  return name
}
