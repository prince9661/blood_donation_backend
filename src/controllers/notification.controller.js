import { notificationService } from '../services/notification.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const notificationController = {
  list: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const unreadOnly = req.query.unreadOnly === 'true';
    const { items, total } = await notificationService.list(req.user.id, {
      unreadOnly,
      ...pagination,
    });
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Notifications retrieved',
    });
  }),

  markRead: asyncHandler(async (req, res) => {
    const updated = await notificationService.markRead(req.params.id, req.user.id);
    return sendSuccess(res, { data: updated, message: 'Notification marked as read' });
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.user.id);
    return sendSuccess(res, { data: result, message: 'All notifications marked as read' });
  }),

  delete: asyncHandler(async (req, res) => {
    await notificationService.delete(req.params.id, req.user.id);
    return sendSuccess(res, { message: 'Notification deleted' });
  }),
};

