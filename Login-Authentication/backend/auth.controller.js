import { sendSuccess } from '../../server/src/utils/httpError.js';

export function createAuthController(authService) {
  return {
    async login(req, res, next) {
      try {
        const identifier =
          req.body?.identifier ?? req.body?.email ?? req.body?.username;
        const password = req.body?.password;
        const result = await authService.login({ identifier, password });
        return sendSuccess(res, {
          message: 'Login successful.',
          data: result,
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
