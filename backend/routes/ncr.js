const express = require('express');
const router = express.Router();
const NCR = require('../models/NCR');

const QUALITY_MANAGERS = ['张质量', '李经理', '王质控', 'QualityManager'];

router.get('/', async (req, res) => {
  try {
    const { status, severity, defectType, approvalStatus, keyword } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (defectType) filter.defectType = defectType;
    if (approvalStatus) filter.approvalStatus = approvalStatus;
    if (keyword) {
      filter.$or = [
        { ncrNo: { $regex: keyword, $options: 'i' } },
        { productName: { $regex: keyword, $options: 'i' } },
        { problemDescription: { $regex: keyword, $options: 'i' } }
      ];
    }
    const list = await NCR.find(filter).populate('inspectionId', 'inspectionNo').sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const doc = await NCR.findById(req.params.id).populate('inspectionId');
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const doc = new NCR(req.body);
    await doc.save();
    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const doc = await NCR.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });

    const isHighSeverity = doc.severity === '严重' || doc.severity === '致命';

    const {
      status, approvalStatus, closedAt,
      approvedBy, approvedAt, rejectedBy, rejectedAt, rejectReason,
      submittedBy, submittedAt, approvalHistory,
      disposition, dispositionReason, rootCause, responsibleDept,
      ...safeFields
    } = req.body;

    Object.assign(doc, safeFields);

    if (!isHighSeverity) {
      if (status && status !== doc.status) {
        doc.status = status;
        if (status === '已关闭') doc.closedAt = new Date();
      }
      if (approvalStatus && approvalStatus !== doc.approvalStatus) {
        doc.approvalStatus = approvalStatus;
      }
      if (disposition !== undefined) doc.disposition = disposition;
      if (dispositionReason !== undefined) doc.dispositionReason = dispositionReason;
      if (rootCause !== undefined) doc.rootCause = rootCause;
      if (responsibleDept !== undefined) doc.responsibleDept = responsibleDept;
    } else {
      if (status === '已关闭') {
        return res.status(400).json({ success: false, message: '严重/致命级别NCR须经质量经理审批通过后才能关闭，请使用专用关闭接口' });
      }
      if (approvalStatus !== undefined && approvalStatus !== doc.approvalStatus) {
        return res.status(400).json({
          success: false,
          message: '严重/致命级别NCR禁止通过普通更新修改审批状态，请使用专用接口：提交处理方案用 /submit-approval，质量经理审批用 /approve 或 /reject'
        });
      }
      if (status !== undefined && status !== doc.status && status !== '待处理') {
        return res.status(400).json({
          success: false,
          message: '严重/致命级别NCR禁止通过普通更新修改状态，状态变更须通过审批流程专用接口'
        });
      }
      if (submittedBy !== undefined || submittedAt !== undefined || approvalHistory !== undefined
          || approvedBy !== undefined || approvedAt !== undefined
          || rejectedBy !== undefined || rejectedAt !== undefined || rejectReason !== undefined) {
        return res.status(400).json({
          success: false,
          message: '严重/致命级别NCR的审批相关字段禁止通过普通更新修改，请使用专用接口'
        });
      }
      if (disposition !== undefined) doc.disposition = disposition;
      if (dispositionReason !== undefined) doc.dispositionReason = dispositionReason;
      if (rootCause !== undefined) doc.rootCause = rootCause;
      if (responsibleDept !== undefined) doc.responsibleDept = responsibleDept;
    }

    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/:id/submit-approval', async (req, res) => {
  try {
    const { submittedBy, disposition, dispositionReason, rootCause, responsibleDept } = req.body;
    const doc = await NCR.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });
    if (doc.severity !== '严重' && doc.severity !== '致命') {
      return res.status(400).json({ success: false, message: '仅严重或致命级别需要审批' });
    }
    if (doc.approvalStatus !== '待提交' && doc.approvalStatus !== '已驳回') {
      return res.status(400).json({ success: false, message: `当前审批状态为「${doc.approvalStatus}」，无法提交审批` });
    }
    if (!disposition || disposition === '待处理') {
      return res.status(400).json({ success: false, message: '请先选择处理方案' });
    }
    if (!rootCause || !rootCause.trim()) {
      return res.status(400).json({ success: false, message: '请填写原因分析' });
    }
    if (!submittedBy || !submittedBy.trim()) {
      return res.status(400).json({ success: false, message: '提交人不能为空' });
    }
    doc.disposition = disposition;
    doc.dispositionReason = dispositionReason || '';
    doc.rootCause = rootCause;
    doc.responsibleDept = responsibleDept || '';
    doc.status = '处理中';
    doc.approvalStatus = '待审批';
    doc.submittedBy = submittedBy.trim();
    doc.submittedAt = new Date();
    doc.rejectReason = undefined;
    doc.rejectedBy = undefined;
    doc.rejectedAt = undefined;
    doc.approvalHistory.push({
      action: '提交审批',
      operator: submittedBy.trim(),
      operatedAt: new Date(),
      remark: dispositionReason || ''
    });
    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/:id/approve', async (req, res) => {
  try {
    const { approvedBy, remark } = req.body;
    const doc = await NCR.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });
    if (doc.approvalStatus !== '待审批') {
      return res.status(400).json({ success: false, message: `当前审批状态为「${doc.approvalStatus}」，不允许审批通过` });
    }
    if (!approvedBy || !approvedBy.trim()) {
      return res.status(400).json({ success: false, message: '审批人不能为空' });
    }
    if (!QUALITY_MANAGERS.includes(approvedBy.trim())) {
      return res.status(403).json({ success: false, message: `「${approvedBy.trim()}」不是质量经理，无权审批。可用质量经理：${QUALITY_MANAGERS.join('、')}` });
    }
    doc.approvalStatus = '已批准';
    doc.approvedBy = approvedBy.trim();
    doc.approvedAt = new Date();
    doc.approvalHistory.push({
      action: '审批通过',
      operator: approvedBy.trim(),
      operatedAt: new Date(),
      remark: remark || ''
    });
    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/:id/reject', async (req, res) => {
  try {
    const { rejectedBy, rejectReason } = req.body;
    const doc = await NCR.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });
    if (doc.approvalStatus !== '待审批') {
      return res.status(400).json({ success: false, message: `当前审批状态为「${doc.approvalStatus}」，不允许审批驳回` });
    }
    if (!rejectedBy || !rejectedBy.trim()) {
      return res.status(400).json({ success: false, message: '审批人不能为空' });
    }
    if (!QUALITY_MANAGERS.includes(rejectedBy.trim())) {
      return res.status(403).json({ success: false, message: `「${rejectedBy.trim()}」不是质量经理，无权审批。可用质量经理：${QUALITY_MANAGERS.join('、')}` });
    }
    if (!rejectReason || !rejectReason.trim()) {
      return res.status(400).json({ success: false, message: '请填写驳回原因' });
    }
    doc.approvalStatus = '已驳回';
    doc.rejectedBy = rejectedBy.trim();
    doc.rejectedAt = new Date();
    doc.rejectReason = rejectReason.trim();
    doc.status = '待处理';
    doc.approvalHistory.push({
      action: '审批驳回',
      operator: rejectedBy.trim(),
      operatedAt: new Date(),
      remark: rejectReason.trim()
    });
    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.post('/:id/close', async (req, res) => {
  try {
    const { closedBy } = req.body;
    const doc = await NCR.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: '记录不存在' });
    if (doc.severity === '严重' || doc.severity === '致命') {
      if (doc.approvalStatus !== '已批准') {
        return res.status(400).json({ success: false, message: '严重/致命级别NCR须经质量经理审批通过后才能关闭' });
      }
    }
    if (doc.disposition === '待处理') {
      return res.status(400).json({ success: false, message: '请先确定处理方案' });
    }
    doc.status = '已关闭';
    doc.closedAt = new Date();
    await doc.save();
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await NCR.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
