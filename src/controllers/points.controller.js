import { pointsService } from '../services/points.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const pointsController = {
  leaderboard: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const { items, total } = await pointsService.getLeaderboard(
      { city: req.query.city },
      pagination
    );
    return sendSuccess(res, {
      data: items,
      meta: buildPaginationMeta({ ...pagination, total }),
      message: 'Leaderboard retrieved',
    });
  }),

  badges: asyncHandler(async (req, res) => {
    const pagination = parsePagination(req.query);
    const allBadges = await pointsService.listBadges();
    const paged = allBadges.slice(pagination.offset, pagination.offset + pagination.limit);
    return sendSuccess(res, {
      data: paged,
      meta: buildPaginationMeta({ ...pagination, total: allBadges.length }),
      message: 'Badges retrieved',
    });
  }),
};

