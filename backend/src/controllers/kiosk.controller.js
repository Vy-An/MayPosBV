import { getSpecialtiesWithAvailability } from '../services/ticket.service.js';

export async function listSpecialties(req, res, next) {
  try {
    const result = await getSpecialtiesWithAvailability();
    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
