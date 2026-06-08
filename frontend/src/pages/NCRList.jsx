import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search, Eye } from 'lucide-react'
import { useQuality } from '../context/QualityContext'
import moment from 'moment'

const severities = ['轻微', '一般', '严重', '致命']
const defectTypes = ['外观', '尺寸', '性能', '材质', '包装', '其他']
const approvalStatuses = ['无需审批', '待提交', '待审批', '已批准', '已驳回']

const approvalStatusText = (s) => {
  if (s === '待提交') return '待提交方案'
  if (s === '待审批') return '待审批'
  if (s === '已批准') return '已批准'
  if (s === '已驳回') return '已驳回'
  return '无需审批'
}

export default function NCRList() {
  const navigate = useNavigate()
  const { ncrs, loading, fetchNCRs } = useQuality()
  const [filters, setFilters] = useState({ keyword: '', severity: '', defectType: '', approvalStatus: '' })

  const handleFilter = (key, value) => {
    const next = { ...filters, [key]: value }
    setFilters(next)
    fetchNCRs(next)
  }

  const reset = () => {
    const empty = { keyword: '', severity: '', defectType: '', approvalStatus: '' }
    setFilters(empty)
    fetchNCRs(empty)
  }

  const severityStyle = (s) => {
    if (s === '致命') return 'bg-red-100 text-red-700 border-red-200'
    if (s === '严重') return 'bg-orange-100 text-orange-700 border-orange-200'
    if (s === '一般') return 'bg-yellow-100 text-yellow-700 border-yellow-200'
    return 'bg-gray-100 text-gray-600 border-gray-200'
  }

  const statusStyle = (s) => {
    if (s === '已关闭') return 'bg-green-100 text-green-700'
    if (s === '处理中') return 'bg-blue-100 text-blue-700'
    return 'bg-red-100 text-red-700'
  }

  const approvalStyle = (s) => {
    if (s === '已批准') return 'bg-green-100 text-green-700 border-green-200'
    if (s === '待审批') return 'bg-yellow-100 text-yellow-700 border-yellow-200'
    if (s === '已驳回') return 'bg-red-100 text-red-700 border-red-200'
    if (s === '待提交') return 'bg-purple-100 text-purple-700 border-purple-200'
    return 'bg-gray-100 text-gray-600 border-gray-200'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">不合格品报告 NCR</h1>
        <Link to="/ncr/new" className="btn-primary"><Plus size={18} />新增 NCR</Link>
      </div>

      <div className="card p-4 grid grid-cols-5 gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input placeholder="搜索NCR编号/产品" className="form-input pl-9" value={filters.keyword} onChange={e => handleFilter('keyword', e.target.value)} />
        </div>
        <select className="form-input" value={filters.severity} onChange={e => handleFilter('severity', e.target.value)}>
          <option value="">全部严重度</option>
          {severities.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="form-input" value={filters.defectType} onChange={e => handleFilter('defectType', e.target.value)}>
          <option value="">全部缺陷类型</option>
          {defectTypes.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="form-input" value={filters.approvalStatus} onChange={e => handleFilter('approvalStatus', e.target.value)}>
          <option value="">全部审批状态</option>
          {approvalStatuses.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <button onClick={reset} className="btn-secondary">重置</button>
      </div>

      {loading ? <div className="text-center py-12 text-gray-400">加载中...</div> : (
        <div className="space-y-3">
          {ncrs.length === 0 && <div className="card text-center py-12 text-gray-400">暂无NCR记录</div>}
          {ncrs.map(ncr => (
            <div key={ncr._id} className="card py-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-mono text-gray-400">{ncr.ncrNo}</span>
                  <span className="text-sm font-semibold">{ncr.productName}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${severityStyle(ncr.severity)}`}>{ncr.severity}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{ncr.defectType}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statusStyle(ncr.status)}`}>{ncr.status}</span>
                  {(ncr.severity === '严重' || ncr.severity === '致命') && (
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${approvalStyle(ncr.approvalStatus)}`}>
                      审批: {approvalStatusText(ncr.approvalStatus)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">{moment(ncr.reportedAt).format('YYYY-MM-DD')}</span>
                  <button onClick={() => navigate(`/ncr/${ncr._id}`)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                    <Eye size={18} />
                  </button>
                </div>
              </div>
              <div className="mt-2 text-sm text-gray-600">{ncr.problemDescription}</div>
              <div className="mt-2 text-xs text-gray-400 flex gap-4 flex-wrap">
                <span>批次: {ncr.batchNo}</span>
                <span>发现环节: {ncr.foundAt}</span>
                <span>报告人: {ncr.reportedBy}</span>
                <span>处理方案: {ncr.disposition}</span>
                {ncr.rejectReason && <span className="text-red-500">驳回原因: {ncr.rejectReason}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
