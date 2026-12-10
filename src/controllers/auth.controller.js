import { authService } from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account registered successfully',
      data: result,
    });
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    return sendSuccess(res, {
      message: 'Login successful',
      data: result,
    });
  }),

  refreshToken: asyncHandler(async (req, res) => {
    const tokens = await authService.refreshToken(req.body.refreshToken);
    return sendSuccess(res, {
      message: 'Tokens refreshed',
      data: tokens,
    });
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.body?.refreshToken);
    return sendSuccess(res, { message: 'Logged out successfully' });
  }),

  logoutAll: asyncHandler(async (req, res) => {
    await authService.logoutAll(req.user.id);
    return sendSuccess(res, { message: 'All sessions revoked' });
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    await authService.verifyEmail(req.body.token);
    return sendSuccess(res, { message: 'Email verified successfully' });
  }),

  resendVerification: asyncHandler(async (req, res) => {
    await authService.resendVerification(req.body.email);
    return sendSuccess(res, {
      message: 'If the account exists and is unverified, a verification email has been sent',
    });
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const data = await authService.forgotPassword(req.body.email);
    return sendSuccess(res, {
      message: 'If the account exists, password reset instructions have been sent',
      data,
    });
  }),

  resetPassword: asyncHandler(async (req, res) => {
    await authService.resetPassword(req.body);
    return sendSuccess(res, { message: 'Password reset successfully' });
  }),

  changePassword: asyncHandler(async (req, res) => {
    await authService.changePassword(req.user.id, req.body);
    return sendSuccess(res, { message: 'Password changed successfully' });
  }),
};

