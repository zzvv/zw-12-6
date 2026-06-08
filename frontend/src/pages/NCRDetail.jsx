import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle, XCircle, Send, X, AlertTriangle, UserCheck } from 'lucide-react'
import { useQuality } from '../context/QualityContext'
import moment from 'moment'

const severities = ['轻微', '一般', '严重', '致命']
const defectTypes = ['外观', '尺寸', '性能', '材质', '包装', '其他']
const foundAts = ['来料检验', '过程检验', '成品检验', '客户投诉', '内部审核']
const dispositions = ['让步接收', '返工', '返修', '报废', '退货', '待处理']

const QUALITY_MANAGERS = ['张质量', '李经理', '王质控', 'QualityManager']

const approvalStatusText = (s) => {
  if (s === '待提交') return '待提交处理方案'
  if (s === '待审批') return '等待质量经理审批'
  if (s === '已批准') return '已批准'
  if (s === '已驳回') return '已驳回'
  return '无需审批'
}

export default function NCRDetail() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { fetchNCR, submitApproval, approveNCR, rejectNCR, closeNCR } = useQuality()

  const [ncr, setNcr] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null)

  const [form, setForm] = useState({
    disposition: '待处理',
    dispositionReason: '',
    rootCause: '',
    responsibleDept: ''
  })
  const [operator, setOperator] = useState('')
  const [role, setRole] = useState('user')
  const [approveRemark, setApproveRemark] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectModal, setShowRejectModal] = useState(false)

  const loadNCR = async () => {
    setLoading(true)
    const res = await fetchNCR(id)
    if (res.success) {
      setNcr(res.data)
      setForm({
        disposition: res.data.disposition || '待处理',
        dispositionReason: res.data.dispositionReason || '',
        rootCause: res.data.rootCause || '',
        responsibleDept: res.data.responsibleDept || ''
      })
    } else {
      setMessage({ type: 'error', text: res.message || '加载失败' })
    }
    setLoading(false)
  }

  useEffect(() => {
    loadNCR()
  }, [id])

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

  const showMessage = (type, text) => {
    setMessage({ type, text })
    setTimeout(() => setMessage(null), 4000)
  }

  const isHighSeverity = ncr && (ncr.severity === '严重' || ncr.severity === '致命')
  const isQualityManager = role === 'quality_manager'
  const canSubmitApproval = ncr && isHighSeverity && (ncr.approvalStatus === '待提交' || ncr.approvalStatus === '已驳回') && ncr.status !== '已关闭'
  const canApprove = ncr && isHighSeverity && ncr.approvalStatus === '待审批' && ncr.status !== '已关闭' && isQualityManager
  const canClose = ncr && ncr.status !== '已关闭' && form.disposition !== '待处理' &&
    (!isHighSeverity || ncr.approvalStatus === '已批准')
  const canEditForm = ncr && ncr.status !== '已关闭' && ncr.approvalStatus !== '待审批' && ncr.approvalStatus !== '已批准'

  const handleSubmitApproval = async () => {
    if (!operator.trim()) {
      showMessage('error', '请填写提交人姓名')
      return
    }
    if (!form.disposition || form.disposition === '待处理') {
      showMessage('error', '请选择处理方案')
      return
    }
    if (!form.rootCause || !form.rootCause.trim()) {
      showMessage('error', '请填写原因分析')
      return
    }
    const res = await submitApproval(id, {
      submittedBy: operator.trim(),
      disposition: form.disposition,
      dispositionReason: form.dispositionReason,
      rootCause: form.rootCause,
      responsibleDept: form.responsibleDept
    })
    if (res.success) {
      setNcr(res.data)
      showMessage('success', '处理方案已提交，等待质量经理审批')
    } else {
      showMessage('error', res.message || '提交失败')
    }
  }

  const handleApprove = async () => {
    if (!operator.trim()) {
      showMessage('error', '请填写审批人姓名')
      return
    }
    if (!QUALITY_MANAGERS.includes(operator.trim())) {
      showMessage('error', `「${operator.trim()}」不是质量经理，无权审批。可用：${QUALITY_MANAGERS.join('、')}`)
      return
    }
    const res = await approveNCR(id, {
      approvedBy: operator.trim(),
      remark: approveRemark
    })
    if (res.success) {
      setNcr(res.data)
      showMessage('success', '审批通过')
    } else {
      showMessage('error', res.message || '审批失败')
    }
  }

  const handleReject = async () => {
    if (!operator.trim()) {
      showMessage('error', '请填写审批人姓名')
      return
    }
    if (!QUALITY_MANAGERS.includes(operator.trim())) {
      showMessage('error', `「${operator.trim()}」不是质量经理，无权审批。可用：${QUALITY_MANAGERS.join('、')}`)
      return
    }
    if (!rejectReason.trim()) {
      showMessage('error', '请填写驳回原因')
      return
    }
    const res = await rejectNCR(id, {
      rejectedBy: operator.trim(),
      rejectReason: rejectReason.trim()
    })
    if (res.success) {
      setNcr(res.data)
      setShowRejectModal(false)
      setRejectReason('')
      showMessage('success', '已驳回，NCR退回待处理状态')
    } else {
      showMessage('error', res.message || '驳回失败')
    }
  }

  const handleClose = async () => {
    const res = await closeNCR(id, {})
    if (res.success) {
      setNcr(res.data)
      showMessage('success', 'NCR已关闭')
    } else {
      showMessage('error', res.message || '关闭失败')
    }
  }

  if (loading) {
    return <div className="text-center py-12 text-gray-400">加载中...</div>
  }

  if (!ncr) {
    return (
      <div className="space-y-6">
        <button onClick={() => navigate(-1)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"><ArrowLeft size={20} /></button>
        <div className="card text-center py-12 text-gray-400">NCR不存在</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"><ArrowLeft size={20} /></button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">NCR详情 - {ncr.ncrNo}</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-sm px-3 py-1 rounded-full border ${severityStyle(ncr.severity)}`}>{ncr.severity}</span>
          <span className={`text-sm px-3 py-1 rounded-full ${statusStyle(ncr.status)}`}>{ncr.status}</span>
          {isHighSeverity && (
            <span className={`text-sm px-3 py-1 rounded-full border ${approvalStyle(ncr.approvalStatus)}`}>
              {approvalStatusText(ncr.approvalStatus)}
            </span>
          )}
        </div>
      </div>

      {message && (
        <div className={`card py-3 px-4 ${message.type === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
          {message.text}
        </div>
      )}

      {ncr.status !== '已关闭' && (
        <div className="card py-3 px-4 bg-blue-50 border-blue-200">
          <div className="flex items-center gap-3">
            <UserCheck size={20} className="text-blue-600 flex-shrink-0" />
            <div className="flex items-center gap-4 flex-wrap">
              <span className="text-sm text-blue-700 font-medium">当前操作角色：</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setRole('user')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${role === 'user' ? 'bg-blue-600 text-white' : 'bg-white text-blue-700 border border-blue-300 hover:bg-blue-100'}`}
                >
                  普通用户
                </button>
                <button
                  onClick={() => setRole('quality_manager')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${role === 'quality_manager' ? 'bg-blue-600 text-white' : 'bg-white text-blue-700 border border-blue-300 hover:bg-blue-100'}`}
                >
                  质量经理
                </button>
              </div>
              {isQualityManager && (
                <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded">
                  可用姓名：{QUALITY_MANAGERS.join('、')}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {isHighSeverity && ncr.status !== '已关闭' && (
        <div className="card py-3 px-4 bg-orange-50 border-orange-200 flex items-start gap-3">
          <AlertTriangle size={20} className="text-orange-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-orange-700">
            此NCR为<span className="font-semibold">{ncr.severity}</span>级别，须按以下流程处理：
            <ol className="list-decimal ml-5 mt-1 space-y-0.5">
              <li>填写处理方案（处理方案、原因分析、责任部门等）</li>
              <li>提交审批，等待质量经理审核</li>
              <li>质量经理审批通过后方可关闭；如被驳回需修改后重新提交</li>
            </ol>
          </div>
        </div>
      )}

      {ncr.rejectReason && (
        <div className="card py-3 px-4 bg-red-50 border-red-200">
          <div className="text-sm text-red-700">
            <span className="font-semibold">上次驳回原因：</span>{ncr.rejectReason}
            {ncr.rejectedBy && <span className="text-xs text-red-500 ml-2">（{ncr.rejectedBy} {moment(ncr.rejectedAt).format('YYYY-MM-DD HH:mm')}）</span>}
          </div>
        </div>
      )}

      <div className="card space-y-4">
        <h3 className="text-sm font-semibold text-gray-700">基本信息</h3>
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div><span className="text-gray-500">NCR编号：</span><span className="font-mono">{ncr.ncrNo}</span></div>
          <div><span className="text-gray-500">产品名称：</span>{ncr.productName}</div>
          <div><span className="text-gray-500">产品编号：</span>{ncr.productCode}</div>
          <div><span className="text-gray-500">批次号：</span>{ncr.batchNo}</div>
          <div><span className="text-gray-500">严重度：</span>{ncr.severity}</div>
          <div><span className="text-gray-500">缺陷类型：</span>{ncr.defectType}</div>
          <div><span className="text-gray-500">发现环节：</span>{ncr.foundAt}</div>
          <div><span className="text-gray-500">报告人：</span>{ncr.reportedBy}</div>
          <div><span className="text-gray-500">报告日期：</span>{moment(ncr.reportedAt).format('YYYY-MM-DD')}</div>
          {ncr.closedAt && <div><span className="text-gray-500">关闭日期：</span>{moment(ncr.closedAt).format('YYYY-MM-DD HH:mm')}</div>}
        </div>
        <div>
          <div className="text-gray-500 text-sm mb-1">问题描述：</div>
          <div className="text-sm text-gray-800 p-3 bg-gray-50 rounded-lg">{ncr.problemDescription}</div>
        </div>
      </div>

      {ncr.status !== '已关闭' && (
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-gray-700">处理方案</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label">处理方案 {isHighSeverity && '*'}</label>
              <select
                className="form-input"
                value={form.disposition}
                onChange={e => setForm({ ...form, disposition: e.target.value })}
                disabled={!canEditForm}
              >
                {dispositions.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">责任部门</label>
              <input
                className="form-input"
                value={form.responsibleDept}
                onChange={e => setForm({ ...form, responsibleDept: e.target.value })}
                disabled={!canEditForm}
                placeholder="请填写责任部门"
              />
            </div>
          </div>
          <div>
            <label className="form-label">原因分析 {isHighSeverity && '*'}</label>
            <textarea
              rows={2}
              className="form-input"
              value={form.rootCause}
              onChange={e => setForm({ ...form, rootCause: e.target.value })}
              disabled={!canEditForm}
              placeholder="请详细分析问题产生的根本原因"
            />
          </div>
          <div>
            <label className="form-label">处理方案说明</label>
            <textarea
              rows={2}
              className="form-input"
              value={form.dispositionReason}
              onChange={e => setForm({ ...form, dispositionReason: e.target.value })}
              disabled={!canEditForm}
              placeholder="请说明处理方案的具体内容"
            />
          </div>

          {isHighSeverity && (
            <>
              <div className="border-t pt-4">
                <label className="form-label">操作人姓名 *</label>
                <input
                  className="form-input max-w-xs"
                  placeholder={canApprove ? '请输入质量经理姓名' : '请输入您的姓名'}
                  value={operator}
                  onChange={e => setOperator(e.target.value)}
                />
              </div>

              {canSubmitApproval && (
                <div className="flex justify-end">
                  <button onClick={handleSubmitApproval} className="btn-primary">
                    <Send size={18} />提交处理方案审批
                  </button>
                </div>
              )}

              {ncr.approvalStatus === '待审批' && !isQualityManager && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-700">
                  处理方案已提交，正在等待质量经理审批。请切换到「质量经理」角色进行审批操作。
                </div>
              )}

              {canApprove && (
                <div className="border-t pt-4 space-y-4">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-700">
                    请质量经理审核以下处理方案，确认无误后可通过，或填写原因驳回。
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm bg-gray-50 p-3 rounded-lg">
                    <div><span className="text-gray-500">处理方案：</span><span className="font-medium">{form.disposition}</span></div>
                    <div><span className="text-gray-500">责任部门：</span>{form.responsibleDept || '-'}</div>
                    <div className="col-span-2"><span className="text-gray-500">原因分析：</span>{form.rootCause || '-'}</div>
                    {form.dispositionReason && <div className="col-span-2"><span className="text-gray-500">方案说明：</span>{form.dispositionReason}</div>}
                  </div>
                  <div>
                    <label className="form-label">审批意见（可选）</label>
                    <textarea
                      rows={2}
                      className="form-input"
                      placeholder="请输入审批意见"
                      value={approveRemark}
                      onChange={e => setApproveRemark(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <button onClick={() => setShowRejectModal(true)} className="btn-danger">
                      <XCircle size={18} />驳回
                    </button>
                    <button onClick={handleApprove} className="btn-success">
                      <CheckCircle size={18} />审批通过
                    </button>
                  </div>
                </div>
              )}

              {ncr.approvalStatus === '已批准' && (
                <div className="border-t pt-4">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">
                    处理方案已由 <span className="font-semibold">{ncr.approvedBy}</span> 于 {moment(ncr.approvedAt).format('YYYY-MM-DD HH:mm')} 审批通过，可执行关闭。
                    {ncr.approvalHistory?.find(h => h.action === '审批通过')?.remark && (
                      <div className="mt-1">审批意见：{ncr.approvalHistory.find(h => h.action === '审批通过').remark}</div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {canClose && (
            <div className="flex justify-end">
              <button onClick={handleClose} className="btn-success">
                <CheckCircle size={18} />关闭 NCR
              </button>
            </div>
          )}

          {!canClose && isHighSeverity && ncr.status !== '已关闭' && ncr.approvalStatus !== '已批准' && (
            <div className="text-sm text-gray-500 text-right">
              {ncr.approvalStatus === '待审批' ? '等待质量经理审批中，审批通过后方可关闭' :
                ncr.approvalStatus === '已驳回' ? '方案已被驳回，请修改后重新提交审批' :
                '请先填写处理方案并提交审批'}
            </div>
          )}
        </div>
      )}

      {ncr.status === '已关闭' && (
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-gray-700">处理方案</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-gray-500">处理方案：</span><span className="font-medium">{ncr.disposition}</span></div>
            <div><span className="text-gray-500">责任部门：</span>{ncr.responsibleDept || '-'}</div>
            {ncr.rootCause && <div className="col-span-2"><span className="text-gray-500">原因分析：</span>{ncr.rootCause}</div>}
            {ncr.dispositionReason && <div className="col-span-2"><span className="text-gray-500">方案说明：</span>{ncr.dispositionReason}</div>}
          </div>
        </div>
      )}

      {ncr.approvalHistory && ncr.approvalHistory.length > 0 && (
        <div className="card space-y-4">
          <h3 className="text-sm font-semibold text-gray-700">审批历史</h3>
          <div className="space-y-3">
            {ncr.approvalHistory.map((h, idx) => (
              <div key={idx} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <div className={`w-2 h-2 mt-2 rounded-full ${h.action === '审批通过' ? 'bg-green-500' : h.action === '审批驳回' ? 'bg-red-500' : 'bg-yellow-500'}`} />
                <div className="flex-1">
                  <div className="text-sm">
                    <span className="font-semibold">{h.operator}</span>
                    <span className="mx-2 text-gray-400">·</span>
                    <span className={h.action === '审批通过' ? 'text-green-600' : h.action === '审批驳回' ? 'text-red-600' : 'text-yellow-600'}>{h.action}</span>
                    <span className="mx-2 text-gray-400">·</span>
                    <span className="text-xs text-gray-400">{moment(h.operatedAt).format('YYYY-MM-DD HH:mm')}</span>
                  </div>
                  {h.remark && <div className="text-sm text-gray-600 mt-1">{h.remark}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="card w-full max-w-lg mx-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">审批驳回</h3>
              <button onClick={() => setShowRejectModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <div className="text-sm text-gray-600">请填写驳回原因，以便申请人修改处理方案后重新提交。</div>
            <div>
              <label className="form-label">驳回原因 *</label>
              <textarea
                rows={4}
                className="form-input"
                placeholder="请详细说明驳回原因"
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowRejectModal(false)} className="btn-secondary">取消</button>
              <button onClick={handleReject} className="btn-danger">确认驳回</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
