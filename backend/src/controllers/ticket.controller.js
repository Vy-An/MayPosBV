import { getTicketByCode, issueTicket, issueTicketsBatch } from '../services/ticket.service.js';

export async function issueTicketHandler(req, res, next) {
  try {
    const { ticket, meta } = await issueTicket(req.body);
    res.status(201).json({
      success: true,
      data: ticket,
      meta,
      message: meta.wasRerouted
        ? meta.rerouteReason
        : 'Cấp số thứ tự phòng khám thành công.',
    });
  } catch (err) {
    next(err);
  }
}

export async function issueTicketsBatchHandler(req, res, next) {
  try {
    const { tickets, metas, failed } = await issueTicketsBatch(req.body);
    const reroutedCount = metas.filter((m) => m.wasRerouted).length;
    let message = `Đã cấp thành công ${tickets.length} phiếu khám cho ${tickets.length} chuyên khoa.`;
    if (reroutedCount > 0) {
      message += ` (${reroutedCount} phiếu được tự động chuyển phòng do phòng chính đầy.)`;
    }
    if (failed.length > 0) {
      message += ` Có ${failed.length} khoa không thể cấp số.`;
    }

    res.status(201).json({
      success: true,
      data: {
        tickets,
        failed,
      },
      message,
    });
  } catch (err) {
    next(err);
  }
}

export async function getTicketHandler(req, res, next) {
  try {
    const ticket = await getTicketByCode(req.params.ticketCode);
    res.json({
      success: true,
      data: ticket,
      meta: {
        wasRerouted: ticket.wasRerouted,
        rerouteLevel: ticket.rerouteLevel,
        requestedRoomName: ticket.requestedRoomName,
        rerouteReason: ticket.rerouteReason,
      },
    });
  } catch (err) {
    next(err);
  }
}
