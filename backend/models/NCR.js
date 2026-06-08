const mongoose = require('mongoose');

const approvalHistorySchema = new mongoose.Schema({
  action: { type: String, enum: ['提交审批', '审批通过', '审批驳回'], required: true },
  operator: { type: String, required: true },
  operatedAt: { type: Date, default: Date.now },
  remark: { type: String }
});

const ncrSchema = new mongoose.Schema({
  ncrNo: { type: String, required: true, unique: true },
  inspectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Inspection', required: true },
  productName: { type: String, required: true },
  productCode: { type: String, required: true },
  batchNo: { type: String, required: true },
  problemDescription: { type: String, required: true },
  severity: { type: String, enum: ['轻微', '一般', '严重', '致命'], required: true },
  defectType: { type: String, enum: ['外观', '尺寸', '性能', '材质', '包装', '其他'], required: true },
  foundAt: { type: String, enum: ['来料检验', '过程检验', '成品检验', '客户投诉', '内部审核'], required: true },
  rootCause: { type: String },
  disposition: { type: String, enum: ['让步接收', '返工', '返修', '报废', '退货', '待处理'], default: '待处理' },
  dispositionReason: { type: String },
  responsibleDept: { type: String },
  reportedBy: { type: String, required: true },
  reportedAt: { type: Date, default: Date.now },
  closedAt: { type: Date },
  status: { type: String, enum: ['待处理', '处理中', '已关闭'], default: '待处理' },
  approvalStatus: { type: String, enum: ['无需审批', '待提交', '待审批', '已批准', '已驳回'], default: '无需审批' },
  approvalHistory: [approvalHistorySchema],
  submittedBy: { type: String },
  submittedAt: { type: Date },
  approvedBy: { type: String },
  approvedAt: { type: Date },
  rejectedBy: { type: String },
  rejectedAt: { type: Date },
  rejectReason: { type: String }
}, { timestamps: true });

ncrSchema.pre('save', function (next) {
  const isHighSeverity = this.severity === '严重' || this.severity === '致命';

  if (this.isNew || this.isModified('severity')) {
    if (isHighSeverity) {
      if (this.approvalStatus === '无需审批') {
        this.approvalStatus = '待提交';
      }
    } else {
      this.approvalStatus = '无需审批';
    }
  }

  if (!this.isNew && isHighSeverity) {
    if (this.isModified('status') && this.status === '已关闭') {
      if (this.approvalStatus !== '已批准') {
        return next(new Error('严重/致命级别NCR须经质量经理审批通过后才能关闭'));
      }
    }

    if (this.isModified('approvalStatus')) {
      const prevApproval = this._previousApprovalStatus;

      if (this.approvalStatus === '待审批') {
        if (!prevApproval || (prevApproval !== '待提交' && prevApproval !== '已驳回')) {
          return next(new Error(`严重/致命级别NCR审批状态非法跳转：不能从「${prevApproval || '空'}」直接改为「待审批」，须通过提交处理方案专用接口`));
        }
        if (!this.submittedBy || !this.submittedAt) {
          return next(new Error('严重/致命级别NCR进入待审批状态必须包含提交人(submittedBy)和提交时间(submittedAt)，须通过提交处理方案专用接口'));
        }
        const lastHistory = this.approvalHistory && this.approvalHistory[this.approvalHistory.length - 1];
        if (!lastHistory || lastHistory.action !== '提交审批') {
          return next(new Error('严重/致命级别NCR进入待审批状态必须有「提交审批」的审批历史记录，须通过提交处理方案专用接口'));
        }
        if (!this.disposition || this.disposition === '待处理') {
          return next(new Error('严重/致命级别NCR进入待审批状态必须先确定处理方案'));
        }
        if (!this.rootCause || !String(this.rootCause).trim()) {
          return next(new Error('严重/致命级别NCR进入待审批状态必须填写原因分析'));
        }
      }

      if (this.approvalStatus === '已批准') {
        if (prevApproval !== '待审批') {
          return next(new Error(`严重/致命级别NCR审批状态非法跳转：不能从「${prevApproval || '空'}」直接改为「已批准」，须通过审批专用接口`));
        }
        if (!this.approvedBy || !this.approvedAt) {
          return next(new Error('严重/致命级别NCR进入已批准状态必须包含审批人(approvedBy)和审批时间(approvedAt)'));
        }
      }

      if (this.approvalStatus === '已驳回') {
        if (prevApproval !== '待审批') {
          return next(new Error(`严重/致命级别NCR审批状态非法跳转：不能从「${prevApproval || '空'}」直接改为「已驳回」，须通过驳回专用接口`));
        }
        if (!this.rejectedBy || !this.rejectedAt || !this.rejectReason) {
          return next(new Error('严重/致命级别NCR进入已驳回状态必须包含驳回人(rejectedBy)、驳回时间(rejectedAt)和驳回原因(rejectReason)'));
        }
        this.status = '待处理';
      }

      if (this.approvalStatus === '待提交' && prevApproval && prevApproval !== '已驳回') {
        if (prevApproval !== '待提交') {
          return next(new Error(`严重/致命级别NCR审批状态非法跳转：不能从「${prevApproval}」回退到「待提交」`));
        }
      }
    }

    if (this.isModified('status') && this.status === '已关闭') {
      this.closedAt = this.closedAt || new Date();
    }

    if (this.isModified('status') && !this.isModified('approvalStatus')) {
      if (this.status === '处理中' && this.approvalStatus !== '待审批' && this.approvalStatus !== '已批准') {
        return next(new Error('严重/致命级别NCR状态非法变更：「处理中」仅能在审批流程中通过专用接口设置'));
      }
    }
  }

  next();
});

ncrSchema.post('init', function (doc) {
  this._previousApprovalStatus = doc.approvalStatus;
  this._previousStatus = doc.status;
});

module.exports = mongoose.model('NCR', ncrSchema);
