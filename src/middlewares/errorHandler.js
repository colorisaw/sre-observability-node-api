export function errorHandler(err, req, res, next) {
    let statusCode = err.statusCode || 500;
    let errorCode = err.code || 'INTERNAL_SERVER_ERROR';
    let message = err.message || 'Internal server error.';
  
    if (err.code === '22P02') {
      statusCode = 400;
      errorCode = 'INVALID_UUID';
      message = 'The provided identifier is not a valid UUID.';
    }
  
    const logPayload = {
      err,
      error_code: errorCode,
      http: {
        method: req.method,
        path: req.originalUrl || req.url,
        status_code: statusCode,
      },
    };
  
    if (statusCode >= 500) {
      req.log?.error(logPayload, 'Unhandled error during request processing');
    } else {
      req.log?.warn(logPayload, 'Request rejected by validation or resource error');
    }
  
    if (res.headersSent) {
      return next(err);
    }
  
    res.status(statusCode).json({
      error: {
        code: errorCode,
        message,
      },
      request_id: req.requestId,
    });
  }
  
  export default errorHandler;