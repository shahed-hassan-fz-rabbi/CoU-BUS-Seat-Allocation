import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { createMongoStore } from './data/mongoStore.js';
import { verifyToken } from './utils/crypto.js';
import { AppError } from './utils/httpError.js';

async function tryImport(modulePath) {
  try {
    return await import(modulePath);
  } catch (err) {
    if (err?.code === 'ERR_MODULE_NOT_FOUND') return null;
    throw err;
  }
}

const m1Auth = await Promise.all([
  tryImport('../../Login-Authentication/backend/auth.controller.js'),
  tryImport('../../Login-Authentication/backend/auth.routes.js'),
  tryImport('../../Login-Authentication/backend/auth.service.js'),
]);

const m2Otp = await Promise.all([
  tryImport('../../Registration-OTP-Verification/backend/otp.controller.js'),
  tryImport('../../Registration-OTP-Verification/backend/otp.routes.js'),
  tryImport('../../Registration-OTP-Verification/backend/otp.service.js'),
  tryImport('../../Registration-OTP-Verification/backend/trackerOtp.adapter.js'),
]);

const m3User = await Promise.all([
  tryImport('../../User-Profile-Management/backend/user.controller.js'),
  tryImport('../../User-Profile-Management/backend/user.routes.js'),
  tryImport('../../User-Profile-Management/backend/user.service.js'),
]);

const m4Admin = await Promise.all([
  tryImport('../../Admin-Role-Management/backend/admin.controller.js'),
  tryImport('../../Admin-Role-Management/backend/admin.routes.js'),
  tryImport('../../Admin-Role-Management/backend/admin.service.js'),
]);

const m5Security = await Promise.all([
  tryImport('../../Security-Access-Integration/backend/authenticate.js'),
  tryImport('../../Security-Access-Integration/backend/authorizeRole.js'),
  tryImport('../../Security-Access-Integration/backend/security.controller.js'),
  tryImport('../../Security-Access-Integration/backend/security.routes.js'),
  tryImport('../../Security-Access-Integration/backend/session.service.js'),
]);

function createFallbackAuthenticate(store) {
  return async function fallbackAuthenticate(req, res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const payload = verifyToken(token);
    if (!payload?.userId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const user = await store.findUserById(payload.userId);
    if (!user || user.isSuspended) {
      return res.status(403).json({ success: false, message: 'Account unavailable.' });
    }
    req.user = { userId: String(user._id), role: user.role, email: user.email };
    return next();
  };
}

function fallbackAuthorizeRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return next();
  };
}

export function createApp({
  store = createMongoStore(),
  otpOptions = {},
} = {}) {
  const app = express();

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json());

  const activeModules = [];
  if (m1Auth.every(Boolean)) activeModules.push('Login-Authentication');
  if (m2Otp.every(Boolean)) activeModules.push('Registration-OTP-Verification');
  if (m3User.every(Boolean)) activeModules.push('User-Profile-Management');
  if (m4Admin.every(Boolean)) activeModules.push('Admin-Role-Management');
  if (m5Security.every(Boolean)) activeModules.push('Security-Access-Integration');

  app.get('/api/health', (_req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    res.json({
      success: true,
      message: 'CoU Bus Seat Allocation Group 1 API is healthy.',
      data: {
        database: mongoReady ? 'MongoDB Connected' : 'Disconnected',
        activeModules,
      },
    });
  });

  // Member 5: Session security & role authorization middleware (with safe base fallback)
  let authenticate = createFallbackAuthenticate(store);
  let authorizeRole = fallbackAuthorizeRole;
  let securityController = null;
  let registerSecurityRoutes = null;

  if (m5Security.every(Boolean)) {
    const [
      { createAuthenticateMiddleware },
      { authorizeRole: m5AuthorizeRole },
      { createSecurityController },
      { registerSecurityRoutes: m5RegisterRoutes },
      { createSessionService },
    ] = m5Security;
    const sessionService = createSessionService(store);
    authenticate = createAuthenticateMiddleware(sessionService);
    authorizeRole = m5AuthorizeRole;
    securityController = createSecurityController(sessionService);
    registerSecurityRoutes = m5RegisterRoutes;
  }

  // Member 1: Login & Tracker authentication
  if (m1Auth.every(Boolean)) {
    const [{ createAuthController }, { createAuthRoutes }, { createAuthService }] = m1Auth;
    const authService = createAuthService(store);
    app.use('/api/auth', createAuthRoutes(createAuthController(authService)));
  }

  // Member 2: User Registration, Email OTP & Welcome Notice
  if (m2Otp.every(Boolean)) {
    const [
      { createOtpController },
      { createOtpRoutes },
      { createOtpService },
      { createTrackerOtpAdapter },
    ] = m2Otp;
    const otpAdapter = otpOptions.mailer
      ? createTrackerOtpAdapter({ mailer: otpOptions.mailer })
      : undefined;
    const otpService = createOtpService(store, {
      ...otpOptions,
      ...(otpAdapter ? { adapter: otpAdapter } : {}),
    });
    const otpController = createOtpController(otpService);
    app.use('/api/auth', createOtpRoutes(otpController));
    app.patch('/api/users/me/welcome-notice', authenticate, (req, res, next) =>
      otpController.acknowledgeWelcomeNotice(req, res, next)
    );
  }

  // Member 3: User profile, booking history & trust status
  if (m3User.every(Boolean)) {
    const [{ createUserController }, { createUserRoutes }, { createUserService }] = m3User;
    const userService = createUserService(store);
    app.use('/api/users', createUserRoutes(createUserController(userService), authenticate));
  }

  // Member 4: Admin role management & Checker trip assignments
  if (m4Admin.every(Boolean)) {
    const [{ createAdminController }, { createAdminRoutes }, { createAdminService }] = m4Admin;
    const adminService = createAdminService(store);
    app.use(
      '/api/admin',
      createAdminRoutes(createAdminController(adminService), authenticate, authorizeRole)
    );
  }

  // Member 5: Logout, suspension & Checker-only boarding verification
  if (registerSecurityRoutes && securityController) {
    registerSecurityRoutes(app, securityController, authenticate, authorizeRole);
  }

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: 'Endpoint not found.',
      code: 'NOT_FOUND',
      data: null,
    });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
        code: err.code,
        errors: err.errors,
        data: err.data,
      });
    }
    console.error('[Server Error]', err.message);
    return res.status(500).json({
      success: false,
      message: 'An unexpected server error occurred.',
      code: 'INTERNAL_SERVER_ERROR',
      data: null,
    });
  });

  return app;
}

export default createApp;
