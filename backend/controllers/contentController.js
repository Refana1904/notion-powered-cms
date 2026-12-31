function createContentController({ notionService }) {
  async function listContent(req, res, next) {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 120) : '';
      const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 80) : '';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

      const result = await notionService.getAuthorizedContent(req.user.role, {
        search,
        category,
        sort,
      });

      res.status(200).json({
        success: true,
        data: result,
        userRole: req.user.role,
      });
    } catch (error) {
      next(error);
    }
  }

  async function getContentById(req, res, next) {
    try {
      const content = await notionService.getAuthorizedContentById(req.params.id, req.user.role);

      res.status(200).json({
        success: true,
        data: content,
        userRole: req.user.role,
      });
    } catch (error) {
      next(error);
    }
  }

  return {
    listContent,
    getContentById,
  };
}

module.exports = { createContentController };
