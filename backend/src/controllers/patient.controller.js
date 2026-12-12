import { createPatient, lookupPatient } from '../services/patient.service.js';

export async function lookupPatientHandler(req, res, next) {
  try {
    const data = await lookupPatient(req.query.q);
    res.json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function createPatientHandler(req, res, next) {
  try {
    const patient = await createPatient(req.body);
    res.status(201).json({
      success: true,
      data: patient,
      message: 'Đăng ký hồ sơ bệnh nhân mới thành công.',
    });
  } catch (err) {
    next(err);
  }
}
