export function sendSuccess(res, { statusCode = 200, data = null, message = 'OK', meta } = {}) {
  const payload = {
    success: true,
    data,
    message,
  };

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}

