export function createAuthenticateMiddleware(sessionService) {
  return async function authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : null;

      if (!token) {
        return res.status(401).json({
          success: false,
          message: 'Authentication token is required.',
          code: 'UNAUTHORIZED',
          data: null,
        });
      }

      const result = await sessionService.verifySessionToken(token);
      if (!result.valid) {
        return res.status(result.status).json({
          success: false,
          message: result.message,
          code: result.code,
          data: null,
        });
      }

      req.user = {
        userId: String(result.user._id),
        studentId: result.user.studentId,
        email: result.user.email,
        role: result.user.role,
        tokenVersion: result.user.tokenVersion,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
