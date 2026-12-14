import express from 'express';
import {
  getBlogPosts,
  getBlogPost,
  createBlogPost,
  updateBlogPost,
  deleteBlogPost,
} from '../controllers/blogController.js';
import { protect } from '../middleware/auth.js';
import { validate, blogPostSchema } from '../middleware/validate.js';

const router = express.Router();

const authorizeDrafts = (req, res, next) => {
  if (req.query.publishedOnly !== 'false') return next();
  res.set('Cache-Control', 'private, no-store');
  return protect(req, res, next);
};

router.route('/')
  .get(authorizeDrafts, getBlogPosts)
  .post(protect, validate(blogPostSchema), createBlogPost);

router.route('/:slugOrId')
  .get(authorizeDrafts, getBlogPost);

router.route('/:id')
  .put(protect, validate(blogPostSchema), updateBlogPost)
  .delete(protect, deleteBlogPost);

export default router;

