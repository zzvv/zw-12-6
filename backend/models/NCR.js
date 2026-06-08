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
  if (this.isNew || this.isModified('severity')) {
    if (this.severity === '严重' || this.severity === '致命') {
      if (this.approvalStatus === '无需审批') {
        this.approvalStatus = '待提交';
      }
    } else {
      this.approvalStatus = '无需审批';
    }
  }
  next();
});

module.exports = mongoose.model('NCR', ncrSchema);
