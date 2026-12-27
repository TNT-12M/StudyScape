/**
 * 看板通用 ECharts 配置工厂
 *
 * 管理员看板与用户看板的科目/资料分布饼图此前各写了一份（共 4 处、约 150 行），
 * 统一在此生成；colorReader 由调用方传入 createThemeColorReader(...) 的结果，
 * 以保持 computed 对暗色主题的响应式依赖。
 */

export const QUESTION_PIE_COLORS = [
  '#3C2ECA',
  '#FF7A45',
  '#27D2BF',
  '#F6A623',
  '#6C5CE7',
  '#E8463A',
  '#1DC981',
  '#9B59B6',
  '#3498DB',
  '#E67E22',
]

export const MATERIAL_PIE_COLORS = [
  '#27D2BF',
  '#FF7A45',
  '#3C2ECA',
  '#F6A623',
  '#6C5CE7',
  '#E8463A',
  '#1DC981',
  '#9B59B6',
  '#3498DB',
  '#E67E22',
]

export function buildDistributionPieOption({
  data,
  unit = '题',
  colors = QUESTION_PIE_COLORS,
  colorReader,
}) {
  const read = typeof colorReader === 'function' ? colorReader : (cssVar, fallback) => fallback
  return {
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(23, 23, 23, 0.92)',
      borderWidth: 0,
      textStyle: { color: '#fff', fontSize: 12 },
      padding: [10, 14],
      formatter: `{b}: {c} ${unit} ({d}%)`,
    },
    legend: {
      type: 'scroll',
      orient: 'vertical',
      right: 10,
      top: 'center',
      textStyle: { color: read('--app-text-2', '#333639'), fontSize: 12 },
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 10,
    },
    color: colors,
    series: [{
      type: 'pie',
      radius: ['55%', '78%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderRadius: 4,
        borderColor: read('--n-color', '#ffffff'),
        borderWidth: 2,
      },
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 14, fontWeight: 600 },
        itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.2)' },
      },
      labelLine: { show: false },
      data,
    }],
  }
}
