export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
  const message =
    err.statusCode
      ? err.message
      : err.name === 'ValidationError'
        ? 'Thông tin nhập vào chưa hợp lệ. Vui lòng kiểm tra lại.'
        : 'Hệ thống đang bận, vui lòng thử lại hoặc liên hệ nhân viên hỗ trợ.';

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== 'production' && statusCode >= 500
      ? { error: err.message }
      : {}),
  });
}
